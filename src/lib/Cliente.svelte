<script>
  import { supabase } from './supabase.js'
  import { hoy as fechaDeHoy, horaActual, urlImagen } from './utils.js'
  import { textoDia } from './fechas.js'
  import ChipsDias from './componentes/cliente/ChipsDias.svelte'
  import TarjetaPedido from './componentes/cliente/TarjetaPedido.svelte'
  import ProximosPedidos from './componentes/cliente/ProximosPedidos.svelte'
  import MenuSemana from './componentes/cliente/MenuSemana.svelte'
  import InfoLocal from './componentes/cliente/InfoLocal.svelte'

  let { perfil } = $props()

  const hoy = fechaDeHoy()
  const fechaLarga = new Date().toLocaleDateString('es-AR', {
    weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Argentina/San_Juan'
  })
  const fechaTexto = fechaLarga.charAt(0).toUpperCase() + fechaLarga.slice(1)

  // ---------- Datos ----------
  let menus = $state([]) // menús de hoy en adelante: [{ fecha, descripcion, ... }]
  let pedidos = $state({}) // pedidos del cliente por fecha: { 'AAAA-MM-DD': pedido }
  let fotos = $state({}) // fotos por nombre de plato: { 'Milanesa con puré': url }
  let precioActual = $state(0)
  let whatsapp = $state('') // solo dígitos

  // ---------- Mis pedidos ----------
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

  let seleccionada = $state(null)
  let cantidad = $state(1)

  let cargando = $state(true)
  let guardando = $state(false)
  let error = $state('')
  let mensaje = $state('')

  let menu = $derived(menus.find((m) => m.fecha === seleccionada) ?? null)
  let pedido = $derived(pedidos[seleccionada] ?? null)
  let esHoy = $derived(seleccionada === hoy)
  let dia = $derived(seleccionada ? textoDia(seleccionada, hoy) : null)

  // el horario solo corta los pedidos de hoy; los de otros días son anticipados
  let horario = $state(null) // null = sin horario cargado
  let ahora = $state(horaActual())
  let abierto = $derived(!esHoy || !horario || (ahora >= horario.desde && ahora < horario.hasta))
  let antesDeAbrir = $derived(esHoy && horario && ahora < horario.desde)

  // ---------- Stock del día elegido ----------
  let disponible = $state(null) // null = sin límite
  // lo que queda + lo que ya tiene reservado en su pedido
  let maximo = $derived(disponible === null ? Infinity : disponible + (pedido?.cantidad ?? 0))
  let agotado = $derived(!pedido && maximo < 1)

  // si ya pidió, vale el precio de ese momento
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

    const nombres = [...new Set(menus.map((x) => x.descripcion))]
    if (nombres.length) {
      const { data: platos } = await supabase.from('platos').select('nombre, imagen').in('nombre', nombres)
      const f = {}
      for (const pl of platos ?? []) f[pl.nombre] = urlImagen(supabase, pl.imagen)
      fotos = f
    }

    const guardado = sessionStorage.getItem('vy_dia')
    if (menus.length) await elegirDia(menus.some((m) => m.fecha === guardado) ? guardado : menus[0].fecha)
    cargando = false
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
    // otros clientes también piden, refrescamos el stock cada 30 s
    const intervalo = setInterval(() => {
      cargarStock()
      ahora = horaActual() // abre o cierra los pedidos de hoy sin recargar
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
    }
  }
</script>

<div class="cliente">
  <section class="area-pedido">
    <p class="text-secondary mb-1">{fechaTexto}</p>
    <h1 class="saludo h3 fw-bold mb-4">Hola, {perfil.nombre}</h1>

    {#if cargando}
      <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
    {:else if menus.length === 0}
      <div class="card text-center p-5">
        <i class="bi bi-calendar-x display-4 text-secondary"></i>
        <h2 class="h5 fw-bold mt-3">Todavía no hay menú cargado</h2>
        <p class="text-secondary mb-0">Volvé en un rato, el local lo está cargando.</p>
      </div>
    {:else}
      <ChipsDias {menus} {pedidos} {seleccionada} {hoy} onElegirDia={elegirDia} />
      <TarjetaPedido
        {menu}
        foto={fotos[menu.descripcion]}
        {dia}
        {esHoy}
        {horario}
        {abierto}
        {antesDeAbrir}
        hayOtrosDias={menus.length > 1}
        {disponible}
        {agotado}
        {pedido}
        {precioUnitario}
        {cantidad}
        {maximo}
        {total}
        {guardando}
        {sinCambios}
        {error}
        {mensaje}
        onCantidad={(n) => (cantidad = n)}
        onGuardar={guardar}
        onCancelar={cancelar}
      />
    {/if}
  </section>

  {#if !cargando}
    <!-- columna derecha: próximos pedidos -->
    <div class="area-izq d-grid gap-4 align-content-start">
      <ProximosPedidos pedidos={misPedidos} {seleccionada} {hoy} onElegirDia={elegirDia} />
    </div>

    <!-- columna derecha: menú de la semana e info del local -->
    <div class="area-der d-grid gap-4 align-content-start">
      {#if menus.length}
        <MenuSemana {menus} {fotos} {pedidos} {seleccionada} {hoy} onElegirDia={elegirDia} />
      {/if}
      <InfoLocal {horario} precio={precioActual} {whatsapp} {perfil} />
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
    max-width: 640px;
    margin: 0 auto;
  }
  .area-pedido { grid-area: pedido; min-width: 0; }
  .area-izq { grid-area: izq; min-width: 0; }
  .area-der { grid-area: der; min-width: 0; }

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
    /* arranca a la altura de la tarjeta, no del saludo */
    .area-izq { margin-top: 5.25rem; }
  }

  /* ---------- Pantallas bajas ---------- */
  /* mismo corte que en app.css; !important porque si no ganan p-4, gap-4 y compañía */
  /* :global porque esas piezas ahora están en los componentes hijos */
  @media (min-width: 992px) and (max-height: 820px) {
    .cliente { gap: 1rem 1.5rem; }
    /* la columna lateral arranca a la altura del saludo */
    .area-izq { margin-top: 0; }
    .area-izq,
    .area-der { gap: 1rem !important; }

    .saludo { margin-bottom: .75rem !important; }
    .cliente :global(.foto) { height: 150px; }
    .cliente :global(.cuerpo-pedido) { padding: 1rem 1.25rem !important; }
    .cliente :global(.fila-cantidad) {
      margin-top: .75rem !important;
      margin-bottom: .75rem !important;
    }

    .cliente :global(.card-header) {
      padding-top: .6rem !important;
      padding-bottom: .6rem !important;
    }
    .cliente :global(.list-group-item) {
      padding-top: .4rem !important;
      padding-bottom: .4rem !important;
    }
  }
</style>
