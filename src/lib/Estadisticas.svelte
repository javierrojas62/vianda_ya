<script>
  import { supabase } from './supabase.js'
  import { hoy, pesos, fechaCorta, urlImagen } from './utils.js'

  // ---------- Fechas (trabajamos con texto AAAA-MM-DD, igual que la base) ----------
  function sumarDias(f, n) {
    const [a, m, d] = f.split('-').map(Number)
    return new Date(Date.UTC(a, m - 1, d + n, 12)).toISOString().slice(0, 10)
  }
  function diaSemana(f) {
    const [a, m, d] = f.split('-').map(Number)
    return new Date(Date.UTC(a, m - 1, d, 12)).getUTCDay() // 0 = domingo
  }
  function lunesDe(f) {
    const ds = diaSemana(f)
    return sumarDias(f, ds === 0 ? -6 : 1 - ds)
  }
  function nombreDia(f) {
    const [a, m, d] = f.split('-').map(Number)
    return new Date(Date.UTC(a, m - 1, d, 12)).toLocaleDateString('es-AR', {
      weekday: 'long', timeZone: 'UTC'
    })
  }
  // Formato compacto para el gráfico: 0 -> "$0", 143000 -> "$143 mil", 1028000 -> "$1,03 M"
  function corto(n) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 2 })} M`
    if (n >= 1000) return `$${Math.round(n / 1000)} mil`
    return `$${Math.round(n)}`
  }

  const DIAS = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie']
  const fechaHoy = hoy()
  const lunesHoy = lunesDe(fechaHoy)
  const mesHoy = fechaHoy.slice(0, 7)
  const desde = sumarDias(fechaHoy, -119) // últimos 4 meses

  // $state.raw: la lista es grande y solo se reemplaza entera, no hace falta proxy profundo
  let pedidos = $state.raw([]) // solo pedidos web (mejores clientes y ticket promedio)
  let mostrador = $state.raw([]) // ventas de mostrador (sin cliente)
  // Todo lo vendido, web + mostrador: ventas, viandas, gráfico, platos, promedios y predicción
  let ventas = $derived([...pedidos, ...mostrador])
  let menus = $state.raw({})
  let stocks = $state.raw({}) // { 'AAAA-MM-DD': stock } (solo los días con límite)
  let cargando = $state(true)
  let fotos = $state({}) // { 'Nombre del plato': url }
  let error = $state('')

  // Supabase devuelve como máximo 1000 filas por consulta: pedimos de a páginas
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

  // Animación de entrada: las barras arrancan en 0 y crecen hasta su valor.
  // Se espera a que el navegador pinte las barras en 0 (dos cuadros) y recién ahí se activa.
  let animar = $state(false)
  $effect(() => {
    if (cargando || animar) return
    let id = requestAnimationFrame(() => {
      id = requestAnimationFrame(() => (animar = true))
    })
    return () => cancelAnimationFrame(id)
  })

  const sumar = (lista, campo) => lista.reduce((s, p) => s + p[campo], 0)

  // Variación porcentual; null si no hay contra qué comparar
  function variacion(actual, antes) {
    return antes ? Math.round(((actual - antes) / antes) * 100) : null
  }

  // Redondea hacia arriba a un número "lindo" para el eje (1; 1,2; 1,5; 2; 2,5; 3… × 10ⁿ)
  function topeEje(n) {
    const p = 10 ** Math.floor(Math.log10(n))
    return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].map((m) => m * p).find((v) => v >= n)
  }

  // ---------- Tarjetas (valor + comparación con el período anterior) ----------
  let kpis = $derived.by(() => {
    const semana = ventas.filter((p) => p.fecha >= lunesHoy)
    // los mismos días de la semana pasada, para comparar parejo
    const pasada = ventas.filter(
      (p) => p.fecha >= sumarDias(lunesHoy, -7) && p.fecha <= sumarDias(fechaHoy, -7)
    )
    const mes = ventas.filter((p) => p.fecha.startsWith(mesHoy))
    // el mes pasado hasta el mismo día (ej: del 1 al 23), para comparar parejo
    const mesPasado = sumarDias(`${mesHoy}-01`, -1).slice(0, 7)
    const tope = `${mesPasado}-${fechaHoy.slice(8)}`
    const anterior = ventas.filter((p) => p.fecha.startsWith(mesPasado) && p.fecha <= tope)
    // El ticket promedio sigue siendo por pedido web (el mostrador no tiene "pedido")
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
  let marcas = $derived([0, tope / 2, tope]) // líneas guía del eje
  // Solo se rotulan la semana actual y la mejor; el resto, al pasar el mouse o en la tabla
  let mejorSemana = $derived(semanas.findIndex((s) => s.total === maxSemana))
  let semanaActiva = $state(null) // índice de la columna con el mouse o el foco encima

  // Mini línea de tendencia (8 semanas) para la tarjeta de ventas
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

  // ---------- Platos más pedidos (web + mostrador: viandas vendidas de cada plato) ----------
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

  // ---------- Predicción: cuántas viandas cocinar el próximo día hábil ----------
  let prediccion = $derived.by(() => {
    let fecha = sumarDias(fechaHoy, 1)
    while ([0, 6].includes(diaSemana(fecha))) fecha = sumarDias(fecha, 1)

    // los últimos 4 días iguales (ej: los últimos 4 martes)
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
</script>

<!-- Variación vs. período anterior: flecha + porcentaje (el color nunca va solo) -->
{#snippet cambio(valor, contra)}
  {#if valor !== null}
    <div class="small fw-semibold" class:text-success={valor >= 0} class:text-danger={valor < 0}>
      <i class="bi" class:bi-arrow-up-right={valor >= 0} class:bi-arrow-down-right={valor < 0}></i>
      {valor >= 0 ? '+' : '−'}{Math.abs(valor)}%
      <span class="text-secondary fw-normal">vs. {contra}</span>
    </div>
  {/if}
{/snippet}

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
  <!-- Predicción: el número clave de la pantalla -->
  <div class="card prediccion mb-4">
    <div class="card-body d-flex flex-wrap align-items-center gap-3 gap-md-4 p-4">
      <div class="icono-kpi bg-primary text-white"><i class="bi bi-lightbulb"></i></div>
      <div class="flex-grow-1">
        <div class="small text-primary-emphasis fw-semibold">
          Para el {prediccion.dia} {fechaCorta(prediccion.fecha).slice(0, 5)}
        </div>
        {#if prediccion.anteriores.length}
          <div class="d-flex align-items-baseline flex-wrap column-gap-2">
            <span class="numero-clave">{prediccion.promedio}</span>
            <span class="fs-5">viandas para cocinar</span>
          </div>
          <div class="small text-secondary">
            Promedio de los últimos {prediccion.anteriores.length} {prediccion.dia}:
            {prediccion.anteriores.map((a) => a.viandas).join(', ')}
          </div>
          {#if stocks[prediccion.fecha] != null && stocks[prediccion.fecha] < prediccion.promedio}
            <div class="small fw-semibold text-danger mt-2">
              <i class="bi bi-exclamation-triangle me-1"></i>
              El stock cargado ({stocks[prediccion.fecha]}) es menor al sugerido ({prediccion.promedio}).
              Podés subirlo en la pestaña Menú.
            </div>
          {/if}
        {:else}
          <div class="text-secondary">Todavía no hay datos de ese día para estimar.</div>
        {/if}
      </div>
    </div>
  </div>

  <!-- Tarjetas: etiqueta · valor · variación (· tendencia) -->
  <div class="row g-3 mb-4">
    <div class="col-sm-6 col-xl-3">
      <div class="card h-100"><div class="card-body">
        <div class="small text-secondary">Ventas esta semana</div>
        <div class="fs-4 fw-bold">{pesos(kpis.ventasSemana)}</div>
        {@render cambio(kpis.varSemana, 'semana pasada (mismos días)')}
        <svg class="tendencia mt-2" viewBox="-3 0 106 30" preserveAspectRatio="none" role="img"
          aria-label="Tendencia de ventas de las últimas 8 semanas">
          <polyline points={tendencia} fill="none" stroke="var(--vy-muted)" stroke-width="2"
            stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
        </svg>
      </div></div>
    </div>
    <div class="col-sm-6 col-xl-3">
      <div class="card h-100"><div class="card-body">
        <div class="small text-secondary">Ventas del mes</div>
        <div class="fs-4 fw-bold">{pesos(kpis.ventasMes)}</div>
        {@render cambio(kpis.varMes, 'mes pasado (mismos días)')}
      </div></div>
    </div>
    <div class="col-sm-6 col-xl-3">
      <div class="card h-100"><div class="card-body">
        <div class="small text-secondary">Viandas del mes</div>
        <div class="fs-4 fw-bold">{kpis.viandasMes}</div>
        {@render cambio(kpis.varViandas, 'mes pasado (mismos días)')}
      </div></div>
    </div>
    <div class="col-sm-6 col-xl-3">
      <div class="card h-100"><div class="card-body">
        <div class="small text-secondary">Ticket promedio por pedido</div>
        <div class="fs-4 fw-bold">{pesos(kpis.ticket)}</div>
        {@render cambio(kpis.varTicket, 'mes pasado (mismos días)')}
      </div></div>
    </div>
  </div>

  <!-- Ventas semanales: columnas con eje, rótulos selectivos y tooltip -->
  <div class="card mb-4">
    <div class="card-header py-3"><i class="bi bi-graph-up me-2 text-primary"></i>Ventas de las últimas 8 semanas</div>
    <div class="card-body">
      <div class="grafico">
        <div class="eje" aria-hidden="true">
          {#each marcas as m (m)}
            <span style:bottom="{(m / tope) * 100}%">{corto(m)}</span>
          {/each}
        </div>
        <div class="zona">
          {#each marcas as m (m)}
            <div class="guia" style:bottom="{(m / tope) * 100}%"></div>
          {/each}
          {#each semanas as s, i (s.etiqueta)}
            <button
              type="button"
              class="columna"
              class:activa={semanaActiva === i}
              onpointerenter={() => (semanaActiva = i)}
              onpointerleave={() => (semanaActiva = null)}
              onfocus={() => (semanaActiva = i)}
              onblur={() => (semanaActiva = null)}
            >
              <span class="visually-hidden">Semana del {s.etiqueta}: {pesos(s.total)}{s.actual ? ' (en curso)' : ''}</span>
              {#if s.actual || i === mejorSemana}
                <span
                  aria-hidden="true"
                  class="monto"
                  class:visible={animar}
                  style:bottom="calc({(s.total / tope) * 100}% + 4px)"
                  style:transition-delay="{i * 70 + 450}ms"
                >{corto(s.total)}</span>
              {/if}
              <span
                class="barra"
                class:actual={s.actual}
                style:height="{(s.total / tope) * 100}%"
                style:--escala={animar ? 1 : 0}
                style:transition-delay="{i * 70}ms"
              ></span>
            </button>
          {/each}
          {#if semanaActiva !== null}
            {@const s = semanas[semanaActiva]}
            <div
              class="tooltip-grafico"
              class:izquierda={semanaActiva >= 6}
              class:derecha={semanaActiva <= 1}
              style:left="{((semanaActiva + 0.5) / semanas.length) * 100}%"
              style:bottom="calc({(s.total / tope) * 100}% + 26px)"
              role="tooltip"
            >
              <strong>{pesos(s.total)}</strong>
              <span>Semana del {s.etiqueta}{s.actual ? ' · en curso' : ''}</span>
            </div>
          {/if}
        </div>
        <div></div>
        <div class="etiquetas" aria-hidden="true">
          {#each semanas as s (s.etiqueta)}
            <span class:fw-bold={s.actual}>{s.etiqueta}</span>
          {/each}
        </div>
      </div>

      <div class="d-flex flex-wrap justify-content-between align-items-center gap-2 mt-3">
        <span class="small text-secondary">
          <span class="muestra actual"></span>Semana actual (en curso)
          <span class="muestra ms-3"></span>Semanas anteriores
        </span>
        <details class="small">
          <summary class="text-secondary">Ver los datos</summary>
          <table class="table table-sm mt-2 mb-0 numeros">
            <thead><tr><th>Semana del</th><th class="text-end">Ventas</th></tr></thead>
            <tbody>
              {#each semanas as s (s.etiqueta)}
                <tr><td>{s.etiqueta}{s.actual ? ' (en curso)' : ''}</td><td class="text-end">{pesos(s.total)}</td></tr>
              {/each}
            </tbody>
          </table>
        </details>
      </div>
    </div>
  </div>

  <div class="row g-4 mb-4">
    <!-- Mejores clientes -->
    <div class="col-lg-7">
      <div class="card h-100">
        <div class="card-header py-3"><i class="bi bi-trophy me-2 text-primary"></i>Mejores clientes</div>
        <div class="table-responsive">
          <table class="table align-middle mb-0 numeros">
            <thead>
              <tr><th>#</th><th>Cliente</th><th class="text-end">Viandas</th><th class="text-end">Gastó</th></tr>
            </thead>
            <tbody>
              {#each topClientes as c, i (c.nombre)}
                <tr>
                  <td>
                    <span class="puesto" class:oro={i === 0} class:plata={i === 1} class:bronce={i === 2}>{i + 1}</span>
                  </td>
                  <td class="fw-semibold">{c.nombre}</td>
                  <td class="text-end">{c.viandas}</td>
                  <td class="text-end text-nowrap">{pesos(c.gasto)}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      </div>
    </div>

    <!-- Platos más pedidos: barras ordenadas, valor en la punta -->
    <div class="col-lg-5">
      <div class="card h-100">
        <div class="card-header py-3"><i class="bi bi-egg-fried me-2 text-primary"></i>Platos más pedidos</div>
        <div class="card-body">
          {#each topPlatos as p, i (p.nombre)}
            <div class="horizontal con-foto" title="{p.nombre}: {p.viandas} viandas">
              {#if fotos[p.nombre]}
                <img class="mini" src={fotos[p.nombre]} alt="" width="36" height="36" loading="lazy" decoding="async" />
              {:else}
                <span class="mini sin-foto"><i class="bi bi-egg-fried"></i></span>
              {/if}
              <span class="nombre" title={p.nombre}>{p.nombre}</span>
              <div class="carril">
                <div
                  class="relleno"
                  class:destacado={i === 0}
                  style:width="{(p.viandas / maxPlato) * 82}%"
                  style:--escala={animar ? 1 : 0}
                  style:transition-delay="{i * 90}ms"
                ></div>
                <span class="numero" class:visible={animar} style:transition-delay="{i * 90 + 500}ms">{p.viandas}</span>
              </div>
            </div>
          {/each}
          <p class="small text-secondary mb-0 mt-3">Viandas vendidas de cada plato.</p>
        </div>
      </div>
    </div>
  </div>

  <!-- Por día de la semana: se destaca el día más fuerte -->
  <div class="card mb-3">
    <div class="card-header py-3"><i class="bi bi-calendar3 me-2 text-primary"></i>Promedio de viandas por día</div>
    <div class="card-body">
      {#each porDia as d, i (d.nombre)}
        <div class="horizontal" title="{d.nombre}: {d.promedio} viandas en promedio">
          <span class="nombre">{d.nombre}</span>
          <div class="carril">
            <div
              class="relleno"
              class:destacado={d.promedio === maxDia}
              style:width="{(d.promedio / maxDia) * 82}%"
              style:--escala={animar ? 1 : 0}
              style:transition-delay="{i * 90}ms"
            ></div>
            <span class="numero" class:visible={animar} style:transition-delay="{i * 90 + 500}ms">{d.promedio}</span>
          </div>
        </div>
      {/each}
      <p class="small text-secondary mb-0 mt-3">En naranja, el día que más se vende.</p>
    </div>
  </div>

  <p class="small text-secondary">
    Datos de los últimos 4 meses, sin contar pedidos cancelados. Las ventas, las viandas, los platos, los promedios
    y la predicción incluyen las ventas de mostrador; el ticket promedio y los mejores clientes son solo de pedidos web.
  </p>
{/if}

<style>
  .prediccion { background: var(--bs-primary-bg-subtle); border-left: 5px solid var(--bs-primary); }
  /* Número clave: grande, misma tipografía que el resto */
  .numero-clave { font-size: 3.25rem; font-weight: 800; line-height: 1.05; color: var(--bs-primary-text-emphasis); }

  /* Mini tendencia en la tarjeta */
  .tendencia { display: block; width: 100%; height: 30px; overflow: visible; }

  /* ---------- Gráfico de columnas ---------- */
  .grafico {
    display: grid;
    grid-template-columns: 52px 1fr; /* eje | zona */
    grid-template-rows: 200px auto;  /* zona | etiquetas */
    column-gap: .5rem;
  }
  .eje { position: relative; }
  .eje span {
    position: absolute;
    right: 0;
    transform: translateY(50%);
    font-size: .72rem;
    color: var(--vy-muted);
    font-variant-numeric: tabular-nums;
    white-space: nowrap;
  }
  .zona { position: relative; display: flex; align-items: stretch; }
  /* Líneas guía: finas, sólidas y apenas visibles */
  .guia { position: absolute; left: 0; right: 0; height: 1px; background: var(--vy-border); }

  .columna {
    position: relative;
    flex: 1;
    min-width: 0;
    border: 0;
    padding: 0;
    background: transparent;
    cursor: default;
    border-radius: 6px;
  }
  .columna:focus-visible { outline: 2px solid var(--bs-primary); outline-offset: 2px; }
  .barra {
    position: absolute;
    bottom: 0;
    left: 50%;
    /* crece con transform (escala), no cambiando el alto: así no mueve el diseño */
    transform: translateX(-50%) scaleY(var(--escala, 1));
    transform-origin: bottom;
    width: min(24px, 70%);
    min-height: 2px;
    background: var(--vy-bar);
    border-radius: 4px 4px 0 0; /* punta redondeada, base recta */
    transition: transform .8s cubic-bezier(.22, 1, .36, 1), filter .15s;
  }
  .barra.actual { background: var(--bs-primary); }
  .columna.activa .barra { filter: brightness(1.15); }
  .monto {
    position: absolute;
    left: 50%;
    transform: translateX(-50%);
    font-size: .75rem;
    font-weight: 700;
    white-space: nowrap;
    color: var(--bs-body-color);
    opacity: 0;
    transition: opacity .4s ease;
  }
  .monto.visible { opacity: 1; }
  .etiquetas { display: flex; padding-top: .4rem; }
  .etiquetas span {
    flex: 1;
    min-width: 0;
    text-align: center;
    font-size: .74rem;
    color: var(--vy-muted);
  }

  /* Tooltip: el valor manda, la etiqueta acompaña */
  .tooltip-grafico {
    position: absolute;
    z-index: 2;
    transform: translateX(-50%);
    display: grid;
    padding: .35rem .6rem;
    border-radius: 8px;
    background: var(--vy-surface);
    border: 1px solid var(--vy-border);
    box-shadow: 0 4px 14px rgba(0, 0, 0, .18);
    white-space: nowrap;
    pointer-events: none;
    font-size: .75rem;
    color: var(--bs-secondary-color);
  }
  .tooltip-grafico strong { font-size: .9rem; color: var(--bs-body-color); }
  .tooltip-grafico.derecha { transform: translateX(-20%); }
  .tooltip-grafico.izquierda { transform: translateX(-80%); }

  /* Muestras de color de la leyenda */
  .muestra {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 2px;
    margin-right: .35rem;
    vertical-align: -1px;
    background: var(--vy-bar);
  }
  .muestra.actual { background: var(--bs-primary); }

  details summary { cursor: pointer; }
  .numeros td { font-variant-numeric: tabular-nums; }

  /* ---------- Barras horizontales (rankings) ---------- */
  .horizontal { display: grid; grid-template-columns: 140px 1fr; align-items: center; gap: .75rem; margin: .9rem 0; }
  .horizontal.con-foto { grid-template-columns: 36px 120px 1fr; }
  /* Miniatura del plato */
  .mini {
    width: 36px;
    height: 36px;
    border-radius: 8px;
    object-fit: cover;
  }
  .sin-foto {
    display: grid;
    place-items: center;
    background: var(--bs-primary-bg-subtle);
    color: var(--bs-primary);
  }
  .nombre { font-size: .92rem; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .carril { display: flex; align-items: center; gap: .5rem; }
  .relleno {
    height: 22px; /* barra con cuerpo (máximo recomendado: 24px) */
    min-width: 2px;
    background: var(--vy-bar);
    border-radius: 0 4px 4px 0; /* base recta, punta redondeada */
    transform: scaleX(var(--escala, 1));
    transform-origin: left;
    transition: transform .8s cubic-bezier(.22, 1, .36, 1);
  }
  .relleno.destacado { background: var(--bs-primary); }
  .numero {
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    opacity: 0;
    transition: opacity .4s ease;
  }
  .numero.visible { opacity: 1; }

  /* Si el usuario pidió "reducir movimiento", todo aparece directo, sin animar */
  @media (prefers-reduced-motion: reduce) {
    .barra, .relleno, .monto, .numero { transition: none !important; }
  }

  /* Celulares: textos más chicos para que entren las 8 semanas */
  @media (max-width: 575.98px) {
    .grafico { grid-template-columns: 44px 1fr; grid-template-rows: 170px auto; column-gap: .35rem; }
    .eje span { font-size: .62rem; }
    .monto { font-size: .62rem; }
    .etiquetas span { font-size: .6rem; }
    .horizontal { grid-template-columns: 96px 1fr; gap: .5rem; }
    .horizontal.con-foto { grid-template-columns: 32px 84px 1fr; }
    .mini { width: 32px; height: 32px; }
    .numero-clave { font-size: 2.75rem; }
  }

  .puesto { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--vy-border); font-weight: 800; font-size: .85rem; }
  .oro, .plata, .bronce { color: #2b2420; }
  .oro { background: #ffd43b; }
  .plata { background: #dee2e6; }
  .bronce { background: #f0b27a; }
</style>
