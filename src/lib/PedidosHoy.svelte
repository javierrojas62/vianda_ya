<script>
  import { supabase } from './supabase.js'
  import { hoy, pesos, hora, urlImagen } from './utils.js'

  const fechaHoy = hoy()
  let fecha = $state(fechaHoy) // día que se está mirando (hoy o uno siguiente con menú)
  let dias = $state([]) // hoy + días siguientes con menú cargado
  let esHoy = $derived(fecha === fechaHoy)

  // "2026-11-24" -> { corto: "mar 24", largo: "martes 24/11" }
  function textoDia(f) {
    const [a, m, d] = f.split('-').map(Number)
    const dia = new Date(Date.UTC(a, m - 1, d, 12)).toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' })
    return { corto: `${dia.slice(0, 3)} ${d}/${m}`, largo: `${dia} ${d}/${m}` }
  }

  let pedidos = $state([])
  let ventas = $state([]) // ventas de mostrador del día (sin cliente registrado)
  let menu = $state(null)
  let foto = $state(null) // URL de la foto del plato de hoy
  let fotoDe = '' // nombre del plato de esa foto
  let cargando = $state(true)
  let error = $state('')

  // Totales: se recalculan solos cuando cambia la lista
  let activos = $derived(pedidos.filter((p) => p.estado !== 'cancelado'))
  let viandasMostrador = $derived(ventas.reduce((s, v) => s + v.cantidad, 0))
  // Viandas del día: pedidos web + mostrador
  let totalViandas = $derived(activos.reduce((s, p) => s + p.cantidad, 0) + viandasMostrador)
  let pendientes = $derived(
    activos.filter((p) => p.estado === 'pendiente').reduce((s, p) => s + p.cantidad, 0)
  )
  // Lo de mostrador cuenta como entregado (sale en el momento): Viandas = Por entregar + Entregadas
  let entregadas = $derived(totalViandas - pendientes)
  // null = el local no puso límite para hoy (descuenta web + mostrador)
  let quedan = $derived(menu?.stock == null ? null : Math.max(0, menu.stock - totalViandas))
  // Cada venta suma con el precio que tenía cuando se hizo
  let importeMostrador = $derived(ventas.reduce((s, v) => s + v.cantidad * Number(v.precio_unitario), 0))
  let recaudacion = $derived(
    activos.reduce((s, p) => s + p.cantidad * Number(p.precio_unitario), 0) + importeMostrador
  )

  // ---------- Venta de mostrador (solo hoy) ----------
  let cantidadMostrador = $state(1)
  let registrando = $state(false)
  let errorMostrador = $state('')
  let maximoMostrador = $derived(quedan === null ? Infinity : quedan)

  // Días siguientes con menú (con cuántas viandas lleva pedidas cada uno)
  async function cargarDias() {
    const [m, p] = await Promise.all([
      supabase.from('menu_dia').select('fecha').gt('fecha', fechaHoy).order('fecha').limit(10),
      supabase.from('pedidos').select('fecha, cantidad').gt('fecha', fechaHoy).neq('estado', 'cancelado')
    ])
    const viandas = {}
    for (const x of p.data ?? []) viandas[x.fecha] = (viandas[x.fecha] ?? 0) + x.cantidad
    const fechas = [...new Set([fechaHoy, ...(m.data ?? []).map((x) => x.fecha)])] // sin repetidos
    dias = fechas.map((f) => ({ fecha: f, viandas: viandas[f] ?? 0 }))
  }

  function elegirDia(f) {
    if (f === fecha) return
    fecha = f
    error = ''
    errorMostrador = ''
    cargar()
  }

  async function cargar() {
    const f = fecha
    const [p, m, v] = await Promise.all([
      supabase
        .from('pedidos')
        .select('id, cantidad, precio_unitario, estado, created_at, perfiles(nombre, apellido, telefono, direccion)')
        .eq('fecha', f)
        .order('created_at'),
      supabase.from('menu_dia').select('*').eq('fecha', f).maybeSingle(),
      supabase
        .from('ventas_mostrador')
        .select('id, cantidad, precio_unitario, created_at')
        .eq('fecha', f)
        .order('created_at')
    ])
    if (f !== fecha) return // cambió de día mientras cargaba: esta respuesta ya no sirve
    if (p.error) error = 'No se pudieron cargar los pedidos'
    else pedidos = p.data
    ventas = v.data ?? [] // si la tabla todavía no existe, el panel sigue andando sin mostrador
    menu = m.data
    if (!menu) {
      foto = null
      fotoDe = ''
    }
    // La foto solo se busca si cambió el plato (cargar() corre en cada pedido nuevo)
    if (menu && menu.descripcion !== fotoDe) {
      fotoDe = menu.descripcion
      const { data: plato } = await supabase.from('platos').select('imagen').eq('nombre', menu.descripcion).maybeSingle()
      foto = urlImagen(supabase, plato?.imagen)
    }
    cargando = false
  }

  $effect(() => {
    cargar()
    cargarDias()

    // Tiempo real: cada vez que un cliente pide, cambia o cancela, se recarga la lista
    const canal = supabase
      .channel('pedidos-hoy')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'pedidos' }, () => {
        cargar()
        cargarDias() // actualiza el contador de cada día
      })
      // Ventas de mostrador (también las que registra otra compu del local)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'ventas_mostrador' }, () => cargar())
      .subscribe()

    return () => supabase.removeChannel(canal) // limpieza al cambiar de pestaña
  })

  async function cambiarEstado(pedido, estado) {
    const { error: err } = await supabase.from('pedidos').update({ estado }).eq('id', pedido.id)
    if (err) error = 'No se pudo actualizar el pedido'
    else pedido.estado = estado
  }

  async function registrarVenta() {
    errorMostrador = ''
    registrando = true
    // La fecha (hoy en Argentina) y el precio los completa la base
    const { error: err } = await supabase.from('ventas_mostrador').insert({ cantidad: cantidadMostrador })
    if (err) {
      errorMostrador = err.message?.includes('SIN_STOCK')
        ? 'No quedan suficientes viandas para esa cantidad. Bajá la cantidad y probá de nuevo.'
        : 'No se pudo registrar la venta. Probá de nuevo.'
    } else {
      cantidadMostrador = 1
    }
    await cargar() // totales y stock al día (también llega por tiempo real)
    if (cantidadMostrador > maximoMostrador) cantidadMostrador = Math.max(1, maximoMostrador)
    registrando = false
  }

  async function deshacerVenta(v) {
    const cuantas = `${v.cantidad} vianda${v.cantidad > 1 ? 's' : ''}`
    if (!confirm(`¿Deshacer la venta de mostrador de ${cuantas} de las ${hora(v.created_at)}?`)) return
    errorMostrador = ''
    const { error: err } = await supabase.from('ventas_mostrador').delete().eq('id', v.id)
    if (err) errorMostrador = 'No se pudo deshacer la venta.'
    else ventas = ventas.filter((x) => x.id !== v.id)
  }
</script>

{#if dias.length > 1}
  <!-- Hoy + días siguientes con menú; el número es cuántas viandas van pedidas -->
  <div class="d-flex gap-2 overflow-auto pb-2 mb-3">
    {#each dias as d (d.fecha)}
      <button
        class="btn btn-sm rounded-pill text-nowrap text-capitalize"
        class:btn-primary={d.fecha === fecha}
        class:btn-outline-secondary={d.fecha !== fecha}
        class:bg-surface={d.fecha !== fecha}
        aria-pressed={d.fecha === fecha}
        aria-label="{d.fecha === fechaHoy ? 'Hoy' : textoDia(d.fecha).largo}{d.fecha !== fechaHoy ? `, ${d.viandas} viandas pedidas` : ''}"
        onclick={() => elegirDia(d.fecha)}
      >
        {d.fecha === fechaHoy ? 'Hoy' : textoDia(d.fecha).corto}
        {#if d.fecha !== fechaHoy}
          <span class="badge rounded-pill ms-1" class:text-bg-light={d.fecha === fecha} class:bg-body-secondary={d.fecha !== fecha}
            class:text-body={d.fecha !== fecha} title="Viandas pedidas"><i class="bi bi-basket2 me-1"></i>{d.viandas}</span>
        {/if}
      </button>
    {/each}
  </div>
{/if}

{#if cargando}
  <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
{:else}
  {#if !menu}
    <div class="alert alert-warning d-flex align-items-center gap-2">
      <i class="bi bi-exclamation-triangle-fill"></i>
      Todavía no cargaste el menú de hoy. Los clientes no van a poder pedir.
    </div>
  {:else}
    <div class="card mb-4">
      <div class="card-body d-flex align-items-center gap-3">
        {#if foto}
          <img class="foto-plato" src={foto} alt={menu.descripcion} width="72" height="72" decoding="async" />
        {:else}
          <div class="icono-kpi bg-primary-subtle text-primary"><i class="bi bi-egg-fried"></i></div>
        {/if}
        <div>
          <div class="small text-secondary">{esHoy ? 'Menú de hoy' : `Menú del ${textoDia(fecha).largo}`}</div>
          <div class="fw-bold fs-5">{menu.descripcion}</div>
          {#if quedan !== null}
            <div class="small fw-semibold" class:text-danger={quedan === 0} class:text-secondary={quedan > 0}>
              {#if quedan === 0}
                <i class="bi bi-x-circle me-1"></i>Agotado ({menu.stock} vendidas)
              {:else}
                <i class="bi bi-box-seam me-1"></i>Quedan {quedan} de {menu.stock}
              {/if}
            </div>
          {/if}
        </div>
        {#if esHoy}
          <span class="ms-auto badge rounded-pill bg-success-subtle text-success-emphasis">
            <i class="bi bi-broadcast me-1"></i>En vivo
          </span>
        {:else}
          <span class="ms-auto badge rounded-pill bg-info-subtle text-info-emphasis">
            <i class="bi bi-calendar-event me-1"></i>Pedidos anticipados
          </span>
        {/if}
      </div>
    </div>
  {/if}

  <div class="row g-3 mb-4">
    <div class="col-6 col-lg-3">
      <div class="card h-100"><div class="card-body d-flex gap-3 align-items-center">
        <div class="icono-kpi bg-primary-subtle text-primary"><i class="bi bi-basket2"></i></div>
        <div class="min-w-0">
          <div class="small text-secondary">Viandas</div><div class="fs-4 fw-bold">{totalViandas}</div>
          {#if viandasMostrador}<div class="small text-secondary">incluye {viandasMostrador} de mostrador</div>{/if}
        </div>
      </div></div>
    </div>
    <div class="col-6 col-lg-3">
      <div class="card h-100"><div class="card-body d-flex gap-3 align-items-center">
        <div class="icono-kpi bg-warning-subtle text-warning-emphasis"><i class="bi bi-clock-history"></i></div>
        <div class="min-w-0"><div class="small text-secondary">Por entregar</div><div class="fs-4 fw-bold">{pendientes}</div></div>
      </div></div>
    </div>
    <div class="col-6 col-lg-3">
      <div class="card h-100"><div class="card-body d-flex gap-3 align-items-center">
        <div class="icono-kpi bg-success-subtle text-success"><i class="bi bi-check2-circle"></i></div>
        <div class="min-w-0"><div class="small text-secondary">Entregadas</div><div class="fs-4 fw-bold">{entregadas}</div></div>
      </div></div>
    </div>
    <div class="col-6 col-lg-3">
      <div class="card h-100"><div class="card-body d-flex gap-3 align-items-center">
        <div class="icono-kpi bg-info-subtle text-info-emphasis"><i class="bi bi-cash-stack"></i></div>
        <div class="min-w-0"><div class="small text-secondary">{esHoy ? 'Total del día' : 'Total previsto'}</div><div class="fw-bold monto-kpi">{pesos(recaudacion)}</div>
          {#if importeMostrador}<div class="small text-secondary">incluye {pesos(importeMostrador)} de mostrador</div>{/if}
        </div>
      </div></div>
    </div>
  </div>

  {#if error}<div class="alert alert-danger">{error}</div>{/if}

  {#if esHoy && menu}
    <!-- Venta de mostrador: viandas que salen sin cliente registrado -->
    <div class="card mb-4">
      <div class="card-header py-3"><i class="bi bi-shop me-2 text-primary"></i>Venta de mostrador</div>
      <div class="card-body d-flex flex-wrap align-items-center gap-3">
        {#if quedan === 0}
          <span class="text-secondary"><i class="bi bi-x-circle me-1"></i>No quedan viandas para vender hoy.</span>
        {:else}
          <div class="btn-group" role="group" aria-label="Cantidad">
            <button class="btn btn-outline-secondary" onclick={() => cantidadMostrador--} disabled={cantidadMostrador <= 1} aria-label="Restar">
              <i class="bi bi-dash-lg"></i>
            </button>
            <span class="btn btn-outline-secondary text-body bg-surface fw-bold px-4 pe-none">{cantidadMostrador}</span>
            <button class="btn btn-outline-secondary" onclick={() => cantidadMostrador++} disabled={cantidadMostrador >= maximoMostrador} aria-label="Sumar">
              <i class="bi bi-plus-lg"></i>
            </button>
          </div>
          <button class="btn btn-primary" onclick={registrarVenta} disabled={registrando || cantidadMostrador > maximoMostrador}>
            {#if registrando}
              <span class="spinner-border spinner-border-sm me-2"></span>Registrando...
            {:else}
              <i class="bi bi-cash-coin me-2"></i>Registrar venta
            {/if}
          </button>
        {/if}
      </div>
      {#if errorMostrador}<div class="alert alert-danger py-2 mx-3 mb-3">{errorMostrador}</div>{/if}
      {#if ventas.length}
        <ul class="list-group list-group-flush">
          {#each ventas as v (v.id)}
            <li class="list-group-item d-flex align-items-center gap-3">
              <span class="text-secondary">{hora(v.created_at)}</span>
              <span class="fw-semibold">{v.cantidad} vianda{v.cantidad > 1 ? 's' : ''}</span>
              <span class="ms-auto text-nowrap">{pesos(v.cantidad * Number(v.precio_unitario))}</span>
              <button class="btn btn-sm btn-outline-secondary" onclick={() => deshacerVenta(v)}>
                <i class="bi bi-arrow-counterclockwise me-1"></i>Deshacer
              </button>
            </li>
          {/each}
        </ul>
      {/if}
    </div>
  {/if}

  <div class="card">
    <div class="card-header py-3">Pedidos <span class="badge rounded-pill bg-body-secondary text-body ms-1">{pedidos.length}</span></div>
    {#if pedidos.length === 0}
      <div class="card-body text-center text-secondary py-5">
        <i class="bi bi-inbox display-6 d-block mb-2"></i>
        {esHoy ? 'Todavía no hay pedidos hoy.' : 'Todavía no hay pedidos para ese día.'}
      </div>
    {:else}
      <div class="table-responsive">
        <table class="table table-hover align-middle mb-0 tabla-movil">
          <thead>
            <tr>
              <th>Hora</th>
              <th>Cliente</th>
              <th>Dirección</th>
              <th>Teléfono</th>
              <th class="text-center">Cant.</th>
              <th>Estado</th>
              <th><span class="visually-hidden">Acciones</span></th>
            </tr>
          </thead>
          <tbody>
            {#each pedidos as p (p.id)}
              <tr class:entregado={p.estado === 'entregado'}>
                <td class="text-secondary" data-label="Hora">{hora(p.created_at)}</td>
                <td class="fw-semibold celda-titulo">{p.perfiles.apellido}, {p.perfiles.nombre}</td>
                <td data-label="Dirección">{p.perfiles.direccion}</td>
                <td data-label="Teléfono"><a class="text-decoration-none" href="tel:{p.perfiles.telefono}"><i class="bi bi-telephone me-1"></i>{p.perfiles.telefono}</a></td>
                <td class="text-center fw-bold" data-label="Cantidad">{p.cantidad}</td>
                <td data-label="Estado">
                  {#if p.estado === 'pendiente'}
                    <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis">Pendiente</span>
                  {:else if p.estado === 'entregado'}
                    <span class="badge rounded-pill bg-success-subtle text-success-emphasis">Entregado</span>
                  {:else}
                    <span class="badge rounded-pill bg-secondary-subtle text-secondary-emphasis">{p.estado}</span>
                  {/if}
                </td>
                <td class="text-end celda-acciones">
                  {#if !esHoy}
                    <!-- Los pedidos anticipados se entregan el día que corresponde -->
                  {:else if p.estado === 'pendiente'}
                    <button class="btn btn-sm btn-success" onclick={() => cambiarEstado(p, 'entregado')}>
                      <i class="bi bi-check2 me-1"></i>Entregado
                    </button>
                  {:else if p.estado === 'entregado'}
                    <button class="btn btn-sm btn-outline-secondary" onclick={() => cambiarEstado(p, 'pendiente')}>
                      <i class="bi bi-arrow-counterclockwise me-1"></i>Deshacer
                    </button>
                  {/if}
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  </div>
{/if}

<style>
  .min-w-0 { min-width: 0; }
  /* El total se achica en pantallas angostas en vez de salirse de la tarjeta */
  .monto-kpi { font-size: clamp(1rem, 4.2vw, 1.25rem); white-space: nowrap; }

  /* Pedido entregado: se atenúa con el gris secundario (que cumple el contraste),
     no con transparencia, que dejaba el texto ilegible */
  .entregado > td,
  .entregado a { color: var(--bs-secondary-color) !important; }
  .entregado .celda-titulo { font-weight: 400 !important; }

  /* Foto del plato del día: cuadrada, recortada sin deformar */
  .foto-plato {
    width: 72px;
    height: 72px;
    flex-shrink: 0;
    object-fit: cover;
    border-radius: 12px;
  }
</style>
