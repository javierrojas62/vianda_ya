<script>
  import { supabase } from './supabase.js'
  import { hoy as fechaDeHoy, pesos, horaActual, horaCorta, urlImagen } from './utils.js'

  let { perfil } = $props()

  // Fecha de hoy en Argentina, formato AAAA-MM-DD (el mismo que guarda la base)
  const hoy = fechaDeHoy()
  const fechaLarga = new Date().toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Argentina/San_Juan'
  })
  const fechaTexto = fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)

  // "2026-11-25" -> { corto: "mié 25", largo: "miércoles 25/11" }
  function textoDia(f) {
    const [a, m, d] = f.split('-').map(Number)
    const fecha = new Date(Date.UTC(a, m - 1, d, 12))
    const dia = fecha.toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' })
    return {
      corto: `${dia.slice(0, 3)} ${d}/${m}`,
      largo: f === hoy ? 'hoy' : `${dia} ${d}/${m}`
    }
  }

  // ---------- Datos ----------
  let menus = $state([]) // menús de hoy en adelante: [{ fecha, descripcion, ... }]
  let pedidos = $state({}) // pedidos del cliente por fecha: { 'AAAA-MM-DD': pedido }
  let fotos = $state({}) // fotos por nombre de plato: { 'Milanesa con puré': url }
  let precioActual = $state(0)
  let whatsapp = $state('') // número del local (solo dígitos), si lo cargó

  // ---------- "Tu mes": pedidos del mes actual (incluye los ya pedidos para días que vienen) ----------
  const inicioMes = `${hoy.slice(0, 7)}-01`
  const nombreMes = new Date().toLocaleDateString('es-AR', { month: 'long', timeZone: 'America/Argentina/San_Juan' })
  let delMes = $state([])
  let resumenMes = $derived({
    viandas: delMes.reduce((s, p) => s + p.cantidad, 0),
    gastado: delMes.reduce((s, p) => s + p.cantidad * Number(p.precio_unitario), 0),
    dias: delMes.length
  })

  // ---------- "Mis pedidos": los de hoy en adelante, en orden ----------
  let misPedidos = $derived(
    Object.values(pedidos)
      .filter((p) => p.estado !== 'cancelado')
      .sort((a, b) => a.fecha.localeCompare(b.fecha))
      .map((p) => ({
        ...p,
        plato: menus.find((m) => m.fecha === p.fecha)?.descripcion ?? '—',
        importe: p.cantidad * Number(p.precio_unitario)
      }))
  )
  let totalPendiente = $derived({
    viandas: misPedidos.reduce((s, p) => s + p.cantidad, 0),
    importe: misPedidos.reduce((s, p) => s + p.importe, 0)
  })

  let seleccionada = $state(null) // fecha elegida en los chips
  let cantidad = $state(1)

  let cargando = $state(true)
  let guardando = $state(false)
  let error = $state('')
  let mensaje = $state('')

  // Lo que corresponde al día elegido
  let menu = $derived(menus.find((m) => m.fecha === seleccionada) ?? null)
  let pedido = $derived(pedidos[seleccionada] ?? null)
  let esHoy = $derived(seleccionada === hoy)
  let dia = $derived(seleccionada ? textoDia(seleccionada) : null)

  // ---------- Horario: solo limita los pedidos de HOY ----------
  let horario = $state(null) // null si la base no tiene el horario: sin restricción
  let ahora = $state(horaActual())
  let abierto = $derived(!esHoy || !horario || (ahora >= horario.desde && ahora < horario.hasta))
  let antesDeAbrir = $derived(esHoy && horario && ahora < horario.desde)

  // ---------- Stock del día elegido ----------
  let disponible = $state(null) // null = sin límite
  // Lo máximo que puede pedir: lo que queda + lo que ya tiene reservado en su pedido
  let maximo = $derived(disponible === null ? Infinity : disponible + (pedido?.cantidad ?? 0))
  let agotado = $derived(!pedido && maximo < 1)

  // Si ya pidió, se respeta el precio con el que pidió; si no, el precio actual
  let precioUnitario = $derived(pedido ? Number(pedido.precio_unitario) : precioActual)
  let total = $derived(menu ? precioUnitario * cantidad : 0)
  let sinCambios = $derived(pedido !== null && pedido.cantidad === cantidad)

  async function cargarStock() {
    if (!seleccionada) return
    const fecha = seleccionada
    const { data, error: err } = await supabase.rpc('stock_disponible', { p_fecha: fecha })
    if (!err && fecha === seleccionada) disponible = data // por si cambió de día mientras cargaba
  }

  async function cargar() {
    const [m, p, a] = await Promise.all([
      supabase.from('menu_dia').select('*').gte('fecha', hoy).order('fecha').limit(15),
      supabase.from('pedidos').select('*').gte('fecha', hoy).eq('cliente_id', perfil.id),
      supabase.from('ajustes').select('*').eq('id', 1).single()
    ])
    menus = m.data ?? []
    const mapa = {}
    for (const ped of p.data ?? []) mapa[ped.fecha] = ped
    pedidos = mapa
    precioActual = Number(a.data?.precio_vianda ?? 0)
    if (a.data?.hora_desde) horario = { desde: a.data.hora_desde, hasta: a.data.hora_hasta }
    whatsapp = (a.data?.whatsapp ?? '').replace(/\D/g, '')
    cargarMes()

    // Fotos de todos los platos del menú, en una sola consulta
    const nombres = [...new Set(menus.map((x) => x.descripcion))]
    if (nombres.length) {
      const { data: platos } = await supabase.from('platos').select('nombre, imagen').in('nombre', nombres)
      const f = {}
      for (const pl of platos ?? []) f[pl.nombre] = urlImagen(supabase, pl.imagen)
      fotos = f
    }

    // arranca en el último día que miró (si sigue disponible) o en el primero con menú
    const guardado = sessionStorage.getItem('vy_dia')
    if (menus.length) await elegirDia(menus.some((m) => m.fecha === guardado) ? guardado : menus[0].fecha)
    cargando = false
  }

  async function cargarMes() {
    const [a, m] = hoy.slice(0, 7).split('-').map(Number)
    const inicioSiguiente = new Date(Date.UTC(a, m, 1)).toISOString().slice(0, 10)
    const { data } = await supabase
      .from('pedidos')
      .select('fecha, cantidad, precio_unitario')
      .eq('cliente_id', perfil.id)
      .gte('fecha', inicioMes)
      .lt('fecha', inicioSiguiente)
      .neq('estado', 'cancelado')
    delMes = data ?? []
  }

  async function elegirDia(fecha) {
    seleccionada = fecha
    sessionStorage.setItem('vy_dia', fecha)
    cantidad = pedidos[fecha]?.cantidad ?? 1
    disponible = null
    error = ''
    mensaje = ''
    await cargarStock()
  }

  $effect(() => {
    cargar()
    // Otros clientes también piden: refrescamos lo que queda cada 30 segundos
    const intervalo = setInterval(() => {
      cargarStock()
      ahora = horaActual() // para abrir o cerrar los pedidos de hoy sin recargar la página
    }, 30_000)
    return () => clearInterval(intervalo)
  })

  async function guardar() {
    error = ''
    mensaje = ''
    guardando = true
    const fecha = seleccionada

    const consulta = pedido
      ? supabase.from('pedidos').update({ cantidad }).eq('id', pedido.id)
      : supabase.from('pedidos').insert({ cliente_id: perfil.id, fecha, cantidad })

    const { data, error: err } = await consulta.select().single()

    if (err) {
      error = err.message?.includes('SIN_STOCK')
        ? 'No quedan suficientes viandas para esa cantidad.'
        : err.message?.includes('FUERA_DE_HORARIO')
          ? 'El horario de pedidos ya cerró.'
          : 'No se pudo guardar el pedido. Probá de nuevo.'
      ahora = horaActual()
    } else {
      mensaje = pedido ? 'Pedido actualizado' : '¡Listo! Tu pedido quedó registrado.'
      pedidos[fecha] = data
      cargarMes()
    }
    await cargarStock()
    if (cantidad > maximo) cantidad = Math.max(1, maximo)
    guardando = false
  }

  async function cancelar() {
    const cuantas = `${pedido.cantidad} vianda${pedido.cantidad > 1 ? 's' : ''}`
    if (!confirm(`¿Cancelar tu pedido de ${cuantas} ${esHoy ? 'de hoy' : `del ${dia.largo}`}?`)) return
    error = ''
    mensaje = ''
    const fecha = seleccionada
    const { error: err } = await supabase.from('pedidos').delete().eq('id', pedido.id)
    if (err) {
      error = err.message?.includes('FUERA_DE_HORARIO')
        ? 'El horario de pedidos ya cerró: no se puede cancelar.'
        : 'No se pudo cancelar el pedido.'
      ahora = horaActual()
    } else {
      delete pedidos[fecha]
      cantidad = 1
      mensaje = 'Pedido cancelado'
      cargarStock()
      cargarMes()
    }
  }
</script>

<!--
  Distribución responsiva (ver estilos .cliente):
  - Celular/tablet: una columna → pedido, mis pedidos, tu mes, menú de la semana, info.
  - Compu (≥ 992px): pedido a la izquierda; a la derecha, mis pedidos, tu mes, menú e info.
  - Pantalla grande (≥ 1200px): 3 columnas → mis pedidos | pedido | menú de la semana.
-->
<div class="cliente">
  <section class="area-pedido">
    <p class="text-secondary mb-1">{fechaTexto}</p>
    <h1 class="h3 fw-bold mb-4">Hola, {perfil.nombre}</h1>

    {#if cargando}
      <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
    {:else if menus.length === 0}
      <div class="card text-center p-5">
        <i class="bi bi-calendar-x display-4 text-secondary"></i>
        <h2 class="h5 fw-bold mt-3">Todavía no hay menú cargado</h2>
        <p class="text-secondary mb-0">Volvé en un rato, el local lo está cargando.</p>
      </div>
    {:else}
      <!-- Días con menú -->
      <div class="dias d-flex d-lg-none gap-2 overflow-auto pb-2 mb-3">
        {#each menus as m (m.fecha)}
          <button
            class="btn btn-sm rounded-pill text-nowrap text-capitalize"
            class:btn-primary={m.fecha === seleccionada}
            class:btn-outline-secondary={m.fecha !== seleccionada}
            class:bg-surface={m.fecha !== seleccionada}
            aria-pressed={m.fecha === seleccionada}
            onclick={() => elegirDia(m.fecha)}
          >
            {m.fecha === hoy ? 'Hoy' : textoDia(m.fecha).corto}
            {#if pedidos[m.fecha]}
              <i class="bi bi-check-circle-fill ms-1" class:text-success={m.fecha !== seleccionada}></i>
            {/if}
          </button>
        {/each}
      </div>

      <div class="card overflow-hidden">
        {#if fotos[menu.descripcion]}
          <img class="foto" src={fotos[menu.descripcion]} alt={menu.descripcion} width="800" height="220" decoding="async" />
        {:else}
          <div class="plato d-flex align-items-center justify-content-center">
            <i class="bi bi-egg-fried"></i>
          </div>
        {/if}

        <div class="card-body p-4">
          <div class="d-flex flex-wrap gap-2 mb-2">
            <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis">
              {esHoy ? 'Menú de hoy' : `Menú del ${dia.largo}`}
            </span>
            {#if horario && esHoy}
              <span class="badge rounded-pill" class:bg-success-subtle={abierto} class:text-success-emphasis={abierto}
                class:bg-secondary-subtle={!abierto} class:text-secondary-emphasis={!abierto}>
                <i class="bi bi-clock me-1"></i>Pedidos de {horaCorta(horario.desde)} a {horaCorta(horario.hasta)} hs
              </span>
            {/if}
          </div>
          <h2 class="fw-bold mb-1">{menu.descripcion}</h2>
          <p class="text-secondary mb-2">{pesos(precioUnitario)} por vianda</p>
          {#if disponible !== null}
            <span
              class="badge rounded-pill mb-3"
              class:bg-danger-subtle={disponible === 0}
              class:text-danger-emphasis={disponible === 0}
              class:bg-warning-subtle={disponible > 0 && disponible <= 5}
              class:text-warning-emphasis={disponible > 0 && disponible <= 5}
              class:bg-success-subtle={disponible > 5}
              class:text-success-emphasis={disponible > 5}
            >
              <i class="bi bi-box-seam me-1"></i>
              {disponible === 0 ? 'Sin viandas disponibles' : `Quedan ${disponible} vianda${disponible > 1 ? 's' : ''}`}
            </span>
          {/if}

          {#if pedido && pedido.estado !== 'pendiente'}
            <div class="alert alert-success mb-0">
              <i class="bi bi-check-circle-fill me-2"></i>
              Tu pedido de <strong>{pedido.cantidad} vianda{pedido.cantidad > 1 ? 's' : ''}</strong> ya fue {pedido.estado}.
            </div>
          {:else if !abierto}
            {#if pedido}
              <div class="alert alert-success mb-0">
                <i class="bi bi-check-circle-fill me-2"></i>
                Tu pedido de <strong>{pedido.cantidad} vianda{pedido.cantidad > 1 ? 's' : ''}</strong> está confirmado.
                Ya cerró el horario, así que no se puede modificar.
              </div>
            {:else}
              <div class="alert alert-secondary text-center mb-0">
                <i class="bi bi-clock-history d-block fs-2 mb-1"></i>
                {#if antesDeAbrir}
                  <strong>Los pedidos de hoy abren a las {horaCorta(horario.desde)} hs.</strong>
                {:else}
                  <strong>El horario de pedidos de hoy ya cerró.</strong>
                  {#if menus.length > 1}
                    <br /><span class="small">Elegí otro día arriba para pedir por adelantado.</span>
                  {/if}
                {/if}
              </div>
            {/if}
          {:else if agotado}
            <div class="alert alert-secondary text-center mb-0">
              <i class="bi bi-emoji-frown d-block fs-2 mb-1"></i>
              <strong>Se agotaron las viandas de {dia.largo}.</strong>
            </div>
          {:else}
            {#if pedido}
              <div class="alert alert-info py-2 small">
                <i class="bi bi-info-circle me-1"></i>
                Ya pediste {pedido.cantidad}.
                {#if horario}
                  Podés cambiarlo hasta las {horaCorta(horario.hasta)} hs {esHoy ? 'de hoy' : `del ${dia.largo}`}.
                {:else}
                  Podés cambiar la cantidad hasta que salga tu pedido.
                {/if}
              </div>
            {/if}

            <div class="d-flex align-items-center justify-content-between my-4">
              <span class="fw-semibold">Cantidad</span>
              <div class="btn-group" role="group">
                <button class="btn btn-outline-secondary" onclick={() => cantidad--} disabled={cantidad <= 1} aria-label="Restar">
                  <i class="bi bi-dash-lg"></i>
                </button>
                <span class="btn btn-outline-secondary text-body bg-surface fw-bold px-4 pe-none">{cantidad}</span>
                <button class="btn btn-outline-secondary" onclick={() => cantidad++} disabled={cantidad >= maximo} aria-label="Sumar">
                  <i class="bi bi-plus-lg"></i>
                </button>
              </div>
            </div>

            <div class="d-flex justify-content-between align-items-baseline border-top pt-3 mb-3">
              <span class="text-secondary">Total</span>
              <span class="fs-3 fw-bold">{pesos(total)}</span>
            </div>

            <button class="btn btn-primary btn-lg w-100" onclick={guardar} disabled={guardando || sinCambios}>
              {#if guardando}
                <span class="spinner-border spinner-border-sm me-2"></span>Guardando...
              {:else if pedido}
                <i class="bi bi-arrow-repeat me-2"></i>Actualizar pedido
              {:else}
                <i class="bi bi-bag-check me-2"></i>Pedir para {dia.largo}
              {/if}
            </button>

            {#if pedido}
              <button class="btn btn-link text-danger w-100 mt-2" onclick={cancelar}>Cancelar pedido</button>
            {/if}
          {/if}

          {#if error}
            <div class="alert alert-danger py-2 mt-3 mb-0">{error}</div>
          {/if}
          {#if mensaje}
            <div class="alert alert-success py-2 mt-3 mb-0"><i class="bi bi-check2 me-1"></i>{mensaje}</div>
          {/if}
        </div>
      </div>
    {/if}
  </section>

  {#if !cargando}
    <!-- ===== Columna izquierda: Mis pedidos + Tu mes ===== -->
    <div class="area-izq d-grid gap-4 align-content-start">
      <div class="card">
        <div class="card-header py-3"><i class="bi bi-bag-check me-2 text-primary"></i>Próximos pedidos</div>
        {#if misPedidos.length === 0}
          <div class="card-body text-secondary small">
            Todavía no pediste para los próximos días. Elegí un día y pedí tu vianda.
          </div>
        {:else}
          <div class="list-group list-group-flush">
            {#each misPedidos as p (p.fecha)}
              <button
                type="button"
                class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2"
                class:active-dia={p.fecha === seleccionada}
                onclick={() => elegirDia(p.fecha)}
              >
                <span class="dia-chip text-capitalize">{p.fecha === hoy ? 'Hoy' : textoDia(p.fecha).corto}</span>
                <span class="flex-grow-1 min-w-0">
                  <span class="d-block text-truncate small fw-semibold">{p.plato}</span>
                  <span class="d-block small text-secondary">
                    {p.cantidad} vianda{p.cantidad > 1 ? 's' : ''} · {pesos(p.importe)}
                  </span>
                </span>
                {#if p.estado === 'entregado'}
                  <i class="bi bi-check-circle-fill text-success" title="Entregado"></i>
                {:else}
                  <i class="bi bi-chevron-right text-secondary small"></i>
                {/if}
              </button>
            {/each}
          </div>
          {#if misPedidos.length > 1}
            <div class="card-footer d-flex justify-content-between small fw-semibold">
              <span>Total: {totalPendiente.viandas} viandas</span>
              <span>{pesos(totalPendiente.importe)}</span>
            </div>
          {/if}
        {/if}
      </div>

      <div class="card">
        <div class="card-header py-3"><i class="bi bi-calendar-heart me-2 text-primary"></i>Tu {nombreMes}</div>
        <div class="card-body">
          {#if resumenMes.viandas === 0}
            <p class="small text-secondary mb-0">Este mes todavía no pediste viandas.</p>
          {:else}
            <div class="d-flex gap-3">
              <div class="flex-fill">
                <div class="small text-secondary">Viandas</div>
                <div class="fs-3 fw-bold lh-1">{resumenMes.viandas}</div>
              </div>
              <div class="flex-fill">
                <div class="small text-secondary">Total</div>
                <div class="fs-5 fw-bold">{pesos(resumenMes.gastado)}</div>
              </div>
            </div>
            <p class="small text-secondary mb-0 mt-2">
              En {resumenMes.dias} día{resumenMes.dias > 1 ? 's' : ''}, contando los que ya pediste para este mes.
            </p>
          {/if}
        </div>
      </div>
    </div>

    <!-- ===== Columna derecha: Menú de la semana + Info del local ===== -->
    <div class="area-der d-grid gap-4 align-content-start">
      {#if menus.length}
        <div class="card">
          <div class="card-header py-3"><i class="bi bi-journal-text me-2 text-primary"></i>Menú de la semana</div>
          <div class="list-group list-group-flush">
            {#each menus as m (m.fecha)}
              <button
                type="button"
                class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2"
                class:active-dia={m.fecha === seleccionada}
                onclick={() => elegirDia(m.fecha)}
              >
                {#if fotos[m.descripcion]}
                  <img class="mini" src={fotos[m.descripcion]} alt="" width="40" height="40" loading="lazy" decoding="async" />
                {:else}
                  <span class="mini sin-foto"><i class="bi bi-egg-fried"></i></span>
                {/if}
                <span class="flex-grow-1 min-w-0">
                  <span class="d-block small text-secondary text-capitalize">
                    {m.fecha === hoy ? 'Hoy' : textoDia(m.fecha).largo}
                  </span>
                  <span class="d-block text-truncate small fw-semibold">{m.descripcion}</span>
                </span>
                {#if pedidos[m.fecha]}
                  <i class="bi bi-check-circle-fill text-success" title="Ya pediste"></i>
                {/if}
              </button>
            {/each}
          </div>
        </div>
      {/if}

      <div class="card">
        <div class="card-header py-3"><i class="bi bi-shop me-2 text-primary"></i>Info del local</div>
        <ul class="list-group list-group-flush small">
          {#if horario}
            <li class="list-group-item d-flex gap-2">
              <i class="bi bi-clock text-primary"></i>
              <span>
                Pedidos para hoy de <strong>{horaCorta(horario.desde)} a {horaCorta(horario.hasta)} hs</strong>.
                Para otros días, cuando quieras.
              </span>
            </li>
          {/if}
          <li class="list-group-item d-flex gap-2">
            <i class="bi bi-truck text-primary"></i>
            <span>Entregas de <strong>lunes a viernes</strong>.</span>
          </li>
          <li class="list-group-item d-flex gap-2">
            <i class="bi bi-tag text-primary"></i>
            <span>Vianda: <strong>{pesos(precioActual)}</strong></span>
          </li>
        </ul>
        {#if whatsapp}
          <div class="card-body pt-2">
            <a
              class="btn btn-success w-100"
              href="https://wa.me/{whatsapp}?text={encodeURIComponent(`Hola, soy ${perfil.nombre} ${perfil.apellido ?? ''}. Tengo una consulta sobre mi vianda.`)}"
              target="_blank"
              rel="noopener noreferrer"
            >
              <i class="bi bi-whatsapp me-2"></i>Escribinos por WhatsApp
            </a>
          </div>
        {/if}
      </div>
    </div>
  {/if}
</div>

<style>
  /* ---------- Distribución responsiva ---------- */
  .cliente {
    display: grid;
    gap: 1.5rem;
    grid-template-columns: minmax(0, 1fr);
    grid-template-areas: 'pedido' 'izq' 'der'; /* en el celular, primero sus pedidos */
    max-width: 640px; /* celular y tablet: una columna centrada */
    margin: 0 auto;
  }
  .area-pedido { grid-area: pedido; min-width: 0; }
  .area-izq { grid-area: izq; min-width: 0; }
  .area-der { grid-area: der; min-width: 0; }

  /* Compu: pedido a la izquierda, el resto en una columna a la derecha */
  @media (min-width: 992px) {
    .cliente {
      max-width: none;
      grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr);
      grid-template-rows: auto 1fr;
      grid-template-areas:
        'pedido izq'
        'pedido der';
      align-items: start;
    }
    /* la columna lateral arranca a la altura de la tarjeta, no del saludo;
       arriba de todo van sus pedidos, que es lo que más le importa */
    .area-izq { margin-top: 5.25rem; }
  }

  /* Pantalla grande: tres columnas */
  @media (min-width: 1200px) {
    .cliente {
      grid-template-columns: minmax(0, 1fr) minmax(0, 1.6fr) minmax(0, 1fr);
      grid-template-rows: auto;
      grid-template-areas: 'izq pedido der';
    }
    /* las columnas laterales arrancan a la altura de la tarjeta, no del saludo */
    .area-izq, .area-der { margin-top: 5.25rem; }
  }

  /* Día elegido en las listas laterales */
  .active-dia {
    background: var(--bs-primary-bg-subtle);
    box-shadow: inset 3px 0 0 var(--bs-primary);
  }
  .dia-chip {
    flex-shrink: 0;
    min-width: 3.4rem;
    padding: .15rem .45rem;
    border-radius: 99px;
    text-align: center;
    font-size: .75rem;
    font-weight: 700;
    background: var(--bs-secondary-bg);
  }
  .mini {
    width: 40px;
    height: 40px;
    flex-shrink: 0;
    border-radius: 8px;
    object-fit: cover;
  }
  .sin-foto {
    display: grid;
    place-items: center;
    background: var(--bs-primary-bg-subtle);
    color: var(--bs-primary);
  }
  .min-w-0 { min-width: 0; }

  .dias { scrollbar-width: thin; }

  .foto {
    width: 100%;
    height: 220px;
    object-fit: cover;
  }

  .plato {
    height: 150px;
    background: var(--vy-plato);
    color: #e8590c;
    font-size: 4.5rem;
  }
</style>
