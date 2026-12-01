<script>
  import { supabase } from './supabase.js'
  import { hoy, pesos, fechaCorta, urlImagen } from './utils.js'
  import { sumarDias, diaSemana, lunesDe, nombreDia, diasHabiles } from './fechas.js'
  import Prediccion from './componentes/estadisticas/Prediccion.svelte'
  import TarjetaKpi from './componentes/estadisticas/TarjetaKpi.svelte'
  import GraficoSemanas from './componentes/estadisticas/GraficoSemanas.svelte'
  import MejoresClientes from './componentes/estadisticas/MejoresClientes.svelte'
  import BarrasHorizontales from './componentes/estadisticas/BarrasHorizontales.svelte'

  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie']
  const fechaHoy = hoy()
  const lunesHoy = lunesDe(fechaHoy)
  const mesHoy = fechaHoy.slice(0, 7)
  const desde = sumarDias(fechaHoy, -119) // últimos 4 meses

  // $state.raw: listas grandes que se reemplazan enteras, no necesitan proxy
  let pedidos = $state.raw([]) // solo web, para mejores clientes y ticket promedio
  let mostrador = $state.raw([])
  // web + mostrador
  let ventas = $derived([...pedidos, ...mostrador])
  let menus = $state.raw({})
  let stocks = $state.raw({}) // { 'AAAA-MM-DD': stock } (solo los días con límite)
  let cargando = $state(true)
  let fotos = $state({}) // { 'Nombre del plato': url }
  let error = $state('')

  // Supabase corta en 1000 filas por consulta, hay que paginar
  async function traerPaginado(consulta) {
    const todos = []
    const tam = 1000
    for (let inicio = 0; ; inicio += tam) {
      const { data, error: err } = await consulta().range(inicio, inicio + tam - 1)
      if (err) throw err
      todos.push(...data)
      if (data.length < tam) break
    }
    return todos
  }

  async function cargar() {
    try {
      const [p, vm, m, pl] = await Promise.all([
        traerPaginado(() =>
          supabase
            .from('pedidos')
            .select('fecha, cantidad, precio_unitario, cliente_id, perfiles(nombre, apellido)')
            .gte('fecha', desde)
            .neq('estado', 'cancelado')
            .order('fecha')
        ),
        traerPaginado(() =>
          supabase
            .from('ventas_mostrador')
            .select('fecha, cantidad, precio_unitario')
            .gte('fecha', desde)
            .order('fecha')
            .order('id')
        ),
        supabase.from('menu_dia').select('fecha, descripcion, stock').gte('fecha', desde),
        supabase.from('platos').select('nombre, imagen')
      ])
      const f = {}
      for (const plato of pl.data ?? []) if (plato.imagen) f[plato.nombre] = urlImagen(supabase, plato.imagen)
      fotos = f
      pedidos = p.map((x) => ({ ...x, importe: x.cantidad * Number(x.precio_unitario) }))
      mostrador = vm.map((x) => ({ ...x, importe: x.cantidad * Number(x.precio_unitario) }))
      const mapa = {}
      const st = {}
      for (const fila of m.data ?? []) {
        mapa[fila.fecha] = fila.descripcion
        if (fila.stock != null) st[fila.fecha] = fila.stock
      }
      stocks = st
      menus = mapa
    } catch {
      error = 'No se pudieron cargar las estadísticas'
    }
    cargando = false
  }

  $effect(() => {
    cargar()
  })

  // doble requestAnimationFrame: el navegador tiene que pintar las barras en 0 antes de animar
  let animar = $state(false)
  $effect(() => {
    if (cargando || animar) return
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => (animar = true))
    })
    return () => cancelAnimationFrame(id)
  })

  const sumar = (lista, campo) => lista.reduce((s, p) => s + p[campo], 0)

  // null si no hay contra qué comparar
  function variacion(actual, antes) {
    return antes ? Math.round(((actual - antes) / antes) * 100) : null
  }

  // Redondea hacia arriba a un número "lindo" para el eje (1; 1,2; 1,5; 2; 2,5; 3… × 10ⁿ)
  function topeEje(n) {
    const p = 10 ** Math.floor(Math.log10(n))
    return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((v) => v >= n)
  }

  // ---------- Tarjetas ----------
  let kpis = $derived.by(() => {
    const semana = ventas.filter((p) => p.fecha >= lunesHoy)
    // los mismos días de la semana pasada, para comparar parejo
    const pasada = ventas.filter(
      (p) => p.fecha >= sumarDias(lunesHoy, -7) && p.fecha <= sumarDias(fechaHoy, -7)
    )
    const mes = ventas.filter((p) => p.fecha.startsWith(mesHoy))
    // el mes pasado hasta el mismo día
    const mesPasado = sumarDias(`${mesHoy}-01`, -1).slice(0, 7)
    const tope = `${mesPasado}-${fechaHoy.slice(8)}`
    const anterior = ventas.filter((p) => p.fecha.startsWith(mesPasado) && p.fecha <= tope)
    // el ticket sigue siendo solo web, el mostrador no tiene "pedido"
    const mesWeb = pedidos.filter((p) => p.fecha.startsWith(mesHoy))
    const anteriorWeb = pedidos.filter((p) => p.fecha.startsWith(mesPasado) && p.fecha <= tope)

    const ventasSemana = sumar(semana, 'importe')
    const ventasMes = sumar(mes, 'importe')
    const ventasAnterior = sumar(anterior, 'importe')
    const viandasMes = sumar(mes, 'cantidad')
    const ticket = mesWeb.length ? sumar(mesWeb, 'importe') / mesWeb.length : 0
    const ticketAnterior = anteriorWeb.length ? sumar(anteriorWeb, 'importe') / anteriorWeb.length : 0

    return {
      ventasSemana,
      varSemana: variacion(ventasSemana, sumar(pasada, 'importe')),
      ventasMes,
      varMes: variacion(ventasMes, ventasAnterior),
      viandasMes,
      varViandas: variacion(viandasMes, sumar(anterior, 'cantidad')),
      ticket,
      varTicket: variacion(ticket, ticketAnterior)
    }
  })

  // ---------- Ventas de las últimas 8 semanas ----------
  let semanas = $derived.by(() => {
    const lista = []
    for (let i = 7; i >= 0; i--) {
      const inicio = sumarDias(lunesHoy, -7 * i)
      const fin = sumarDias(inicio, 6)
      const total = sumar(ventas.filter((p) => p.fecha >= inicio && p.fecha <= fin), 'importe')
      lista.push({ etiqueta: fechaCorta(inicio).slice(0, 5), total, actual: i === 0 })
    }
    return lista
  })
  let maxSemana = $derived(Math.max(1, ...semanas.map((s) => s.total)))
  let tope = $derived(topeEje(maxSemana))
  let marcas = $derived([0, tope / 2, tope])
  // solo rotulamos la semana actual y la mejor, el resto va en el tooltip y la tabla
  let mejorSemana = $derived(semanas.findIndex((s) => s.total === maxSemana))

  let tendencia = $derived.by(() => {
    const max = maxSemana
    return semanas
      .map((s, i) => `${(i / 7) * 100},${26 - (s.total / max) * 22}`)
      .join(' ')
  })

  // ---------- Mejores clientes ----------
  let topClientes = $derived.by(() => {
    const mapa = new Map()
    for (const p of pedidos) {
      const c = mapa.get(p.cliente_id) ?? {
        nombre: `${p.perfiles.apellido}, ${p.perfiles.nombre}`,
        viandas: 0,
        gasto: 0,
        pedidos: 0
      }
      c.viandas += p.cantidad
      c.gasto += p.importe
      c.pedidos++
      mapa.set(p.cliente_id, c)
    }
    return [...mapa.values()].sort((a, b) => b.viandas - a.viandas).slice(0, 5)
  })

  // ---------- Platos más pedidos (web + mostrador) ----------
  let topPlatos = $derived.by(() => {
    const mapa = new Map()
    for (const p of ventas) {
      const plato = menus[p.fecha]
      if (plato) mapa.set(plato, (mapa.get(plato) ?? 0) + p.cantidad)
    }
    return [...mapa.entries()]
      .map(([nombre, viandas]) => ({ nombre, viandas }))
      .sort((a, b) => b.viandas - a.viandas)
      .slice(0, 5)
  })
  let maxPlato = $derived(Math.max(1, ...topPlatos.map((p) => p.viandas)))

  // ---------- Promedio de viandas por día de la semana ----------
  let porDia = $derived.by(() => {
    const totales = [0, 0, 0, 0, 0]
    const fechas = DIAS.map(() => new Set())
    for (const p of ventas) {
      const ds = diaSemana(p.fecha)
      if (ds >= 1 && ds <= 5) {
        totales[ds - 1] += p.cantidad
        fechas[ds - 1].add(p.fecha)
      }
    }
    return DIAS.map((nombre, i) => ({
      nombre,
      promedio: fechas[i].size ? Math.round(totales[i] / fechas[i].size) : 0
    }))
  })
  let maxDia = $derived(Math.max(1, ...porDia.map((d) => d.promedio)))

  // ---------- Predicción para el próximo día hábil ----------
  let prediccion = $derived.by(() => {
    const [fecha] = diasHabiles(sumarDias(fechaHoy, 1), 1)

    // los últimos 4 días iguales, o sea los últimos 4 martes si toca martes
    const anteriores = []
    let f = sumarDias(fecha, -7)
    while (anteriores.length < 4 && f >= desde) {
      const viandas = sumar(ventas.filter((p) => p.fecha === f), 'cantidad')
      if (viandas > 0) anteriores.push({ fecha: f, viandas })
      f = sumarDias(f, -7)
    }
    const promedio = anteriores.length
      ? Math.round(sumar(anteriores, 'viandas') / anteriores.length)
      : 0

    return { fecha, dia: nombreDia(fecha), anteriores, promedio }
  })
  let tarjetas = $derived([
    { etiqueta: 'Ventas esta semana', valor: pesos(kpis.ventasSemana), variacion: kpis.varSemana, contra: 'semana pasada (mismos días)', tendencia },
    { etiqueta: 'Ventas del mes', valor: pesos(kpis.ventasMes), variacion: kpis.varMes, contra: 'mes pasado (mismos días)' },
    { etiqueta: 'Viandas del mes', valor: kpis.viandasMes, variacion: kpis.varViandas, contra: 'mes pasado (mismos días)' },
    { etiqueta: 'Ticket promedio por pedido', valor: pesos(kpis.ticket), variacion: kpis.varTicket, contra: 'mes pasado (mismos días)' }
  ])
  let filasPlatos = $derived(
    topPlatos.map((p, i) => ({ nombre: p.nombre, valor: p.viandas, foto: fotos[p.nombre], destacado: i === 0 }))
  )
  let filasDias = $derived(
    porDia.map((d) => ({ nombre: d.nombre, valor: d.promedio, destacado: d.promedio === maxDia }))
  )
</script>

{#if cargando}
  <div class="text-center py-5"><div class="spinner-border text-primary"></div></div>
{:else if error}
  <div class="alert alert-danger">{error}</div>
{:else if ventas.length === 0}
  <div class="card text-center p-5">
    <i class="bi bi-bar-chart display-4 text-secondary"></i>
    <p class="text-secondary mt-3 mb-0">Todavía no hay pedidos para analizar. Cargá los datos de prueba para ver el panel.</p>
  </div>
{:else}
  <Prediccion {prediccion} stock={stocks[prediccion.fecha]} />

  <div class="row g-3 mb-4">
    {#each tarjetas as t (t.etiqueta)}
      <div class="col-sm-6 col-xl-3"><TarjetaKpi {...t} /></div>
    {/each}
  </div>

  <GraficoSemanas {semanas} {tope} {marcas} {mejorSemana} {animar} />

  <div class="row g-4 mb-4">
    <div class="col-lg-7"><MejoresClientes clientes={topClientes} /></div>
    <div class="col-lg-5">
      <BarrasHorizontales
        titulo="Platos más pedidos"
        icono="bi-egg-fried"
        nota="Viandas vendidas de cada plato."
        filas={filasPlatos}
        max={maxPlato}
        sufijo="viandas"
        {animar}
        conFoto
        clase="h-100"
      />
    </div>
  </div>

  <BarrasHorizontales
    titulo="Promedio de viandas por día"
    icono="bi-calendar3"
    nota="En naranja, el día que más se vende."
    filas={filasDias}
    max={maxDia}
    sufijo="viandas en promedio"
    {animar}
    clase="mb-3"
  />

  <p class="small text-secondary">
    Datos de los últimos 4 meses, sin contar pedidos cancelados. Las ventas, las viandas, los platos, los promedios
    y la predicción incluyen las ventas de mostrador; el ticket promedio y los mejores clientes son solo de pedidos web.
  </p>
{/if}
