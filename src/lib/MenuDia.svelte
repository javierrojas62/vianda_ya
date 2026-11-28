<script>
  import { supabase } from './supabase.js'
  import { hoy, pesos, urlImagen, achicarImagen } from './utils.js'

  // Próximos 10 días hábiles (lunes a viernes) desde hoy
  function proximosDiasHabiles(cantidad) {
    const [a, m, d] = hoy().split('-').map(Number)
    const fecha = new Date(Date.UTC(a, m - 1, d, 12))
    const lista = []
    while (lista.length < cantidad) {
      const diaSemana = fecha.getUTCDay() // 0 = domingo, 6 = sábado
      if (diaSemana !== 0 && diaSemana !== 6) {
        lista.push({
          fecha: fecha.toISOString().slice(0, 10),
          texto: `${fecha.toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' })} ${fecha.getUTCDate()}/${fecha.getUTCMonth() + 1}`
        })
      }
      fecha.setUTCDate(fecha.getUTCDate() + 1)
    }
    return lista
  }

  const dias = proximosDiasHabiles(10)
  const fechaHoy = hoy()

  let precio = $state('')
  let precioGuardado = $state(0)
  let platos = $state([])
  let menus = $state({}) // { 'AAAA-MM-DD': 'Nombre del plato' }
  let stocks = $state({}) // { 'AAAA-MM-DD': 40 } (sin entrada = sin límite)
  let nuevoPlato = $state('')

  // Edición de platos
  let editandoId = $state(null)
  let nombreEditado = $state('')
  let subiendoId = $state(null)

  // Horario de pedidos ("HH:MM", el formato de <input type="time">)
  let horaDesde = $state('09:00')
  let horaHasta = $state('12:00')
  let horarioGuardado = $state({ desde: '09:00', hasta: '12:00' })

  // WhatsApp del local (lo ven los clientes en "Info del local")
  let whatsapp = $state('')
  let whatsappGuardado = $state('')

  let error = $state('')
  let mensaje = $state('')

  let platosActivos = $derived(platos.filter((p) => p.activo))
  let diasSinMenu = $derived(dias.filter((d) => !menus[d.fecha]).length)

  async function cargar() {
    const [a, p, m] = await Promise.all([
      supabase.from('ajustes').select('*').eq('id', 1).single(),
      supabase.from('platos').select('*').order('nombre'),
      supabase
        .from('menu_dia')
        .select('fecha, descripcion, stock')
        .gte('fecha', dias[0].fecha)
        .lte('fecha', dias.at(-1).fecha)
    ])
    if (a.data) {
      precio = a.data.precio_vianda
      precioGuardado = a.data.precio_vianda
      if (a.data.hora_desde) {
        horaDesde = a.data.hora_desde.slice(0, 5)
        horaHasta = a.data.hora_hasta.slice(0, 5)
        horarioGuardado = { desde: horaDesde, hasta: horaHasta }
      }
      whatsapp = whatsappGuardado = a.data.whatsapp ?? ''
    }
    platos = p.data ?? []
    const mapa = {}
    const mapaStock = {}
    for (const fila of m.data ?? []) {
      mapa[fila.fecha] = fila.descripcion
      if (fila.stock !== null) mapaStock[fila.fecha] = fila.stock
    }
    menus = mapa
    stocks = mapaStock
  }

  $effect(() => {
    cargar()
  })

  function avisar(texto, esError = false) {
    error = esError ? texto : ''
    mensaje = esError ? '' : texto
  }

  // ---------- Precio ----------
  async function guardarPrecio(e) {
    e.preventDefault()
    const { error: err } = await supabase
      .from('ajustes')
      .update({ precio_vianda: Number(precio), updated_at: new Date().toISOString() })
      .eq('id', 1)
    if (err) avisar('No se pudo actualizar el precio', true)
    else {
      precioGuardado = Number(precio)
      avisar('Precio actualizado. Los pedidos ya hechos mantienen su precio.')
    }
  }

  // ---------- Menú por día ----------
  // Cuántos pedidos (no cancelados) hay para una fecha
  async function contarPedidos(fecha) {
    const { count } = await supabase
      .from('pedidos')
      .select('id', { count: 'exact', head: true })
      .eq('fecha', fecha)
      .neq('estado', 'cancelado')
    return count ?? 0
  }

  async function elegir(fecha, descripcion) {
    // Los clientes pueden pedir por adelantado: avisar si ese día ya tiene pedidos
    const hayPedidos = menus[fecha] ? await contarPedidos(fecha) : 0
    if (hayPedidos > 0) {
      const accion = descripcion ? `cambiar "${menus[fecha]}" por "${descripcion}"` : 'sacar el menú'
      if (!confirm(`Ese día ya tiene ${hayPedidos} pedido${hayPedidos > 1 ? 's' : ''}. ¿Seguro que querés ${accion}? Avisales a esos clientes.`)) {
        menus = { ...menus } // vuelve el select a su valor anterior
        return
      }
    }
    if (!descripcion) {
      if (!hayPedidos && !confirm('¿Sacar el menú de ese día?')) {
        menus = { ...menus }
        return
      }
      const { error: err } = await supabase.from('menu_dia').delete().eq('fecha', fecha)
      if (err) avisar('No se pudo quitar el menú', true)
      else {
        delete menus[fecha]
        delete stocks[fecha]
      }
      return
    }
    const { error: err } = await supabase
      .from('menu_dia')
      .upsert({ fecha, descripcion }, { onConflict: 'fecha' })
    if (err) avisar('No se pudo guardar el menú', true)
    else {
      menus[fecha] = descripcion
      avisar('Menú guardado')
    }
  }

  // ---------- Horario de pedidos ----------
  async function guardarHorario(e) {
    e.preventDefault()
    if (horaDesde >= horaHasta) {
      avisar('La hora de cierre tiene que ser posterior a la de apertura', true)
      return
    }
    const { error: err } = await supabase
      .from('ajustes')
      .update({ hora_desde: horaDesde, hora_hasta: horaHasta })
      .eq('id', 1)
    if (err) avisar('No se pudo guardar el horario', true)
    else {
      horarioGuardado = { desde: horaDesde, hasta: horaHasta }
      avisar(`Horario actualizado: de ${horaDesde} a ${horaHasta} hs`)
    }
  }

  // ---------- WhatsApp ----------
  async function guardarWhatsapp(e) {
    e.preventDefault()
    const numero = whatsapp.replace(/\D/g, '') // solo dígitos
    if (numero && numero.length < 10) {
      avisar('El número parece incompleto. Usá el formato con código de país, ej: 5492644104912', true)
      return
    }
    const { error: err } = await supabase.from('ajustes').update({ whatsapp: numero || null }).eq('id', 1)
    if (err) avisar('No se pudo guardar el WhatsApp. ¿Corriste supabase/whatsapp.sql?', true)
    else {
      whatsapp = whatsappGuardado = numero
      avisar(numero ? 'WhatsApp guardado: los clientes ya ven el botón.' : 'WhatsApp quitado.')
    }
  }

  // ---------- Stock diario ----------
  // Vacío = sin límite
  async function guardarStock(fecha, valor) {
    const stock = valor === '' ? null : Math.max(0, Math.floor(Number(valor)))
    const { error: err } = await supabase.from('menu_dia').update({ stock }).eq('fecha', fecha)
    if (err) avisar('No se pudo guardar el stock', true)
    else {
      if (stock === null) delete stocks[fecha]
      else stocks[fecha] = stock
      avisar(stock === null ? 'Stock sin límite' : `Stock del día: ${stock} viandas`)
    }
  }

  // ---------- Catálogo de platos ----------
  async function agregarPlato(e) {
    e.preventDefault()
    const nombre = nuevoPlato.trim()
    if (!nombre) return
    const { data, error: err } = await supabase.from('platos').insert({ nombre }).select().single()
    if (err) avisar(err.code === '23505' ? 'Ese plato ya existe' : 'No se pudo agregar', true)
    else {
      platos = [...platos, data].sort((a, b) => a.nombre.localeCompare(b.nombre))
      nuevoPlato = ''
      avisar('Plato agregado')
    }
  }

  // ¿Está en el menú de hoy o de un día próximo?
  function enMenu(plato) {
    return Object.entries(menus).some(([f, d]) => d === plato.nombre && f >= fechaHoy)
  }

  function editarPlato(plato) {
    editandoId = plato.id
    nombreEditado = plato.nombre
  }

  async function guardarNombre(e, plato) {
    e.preventDefault()
    const nombre = nombreEditado.trim()
    if (!nombre || nombre === plato.nombre) {
      editandoId = null
      return
    }
    const { error: err } = await supabase.from('platos').update({ nombre }).eq('id', plato.id)
    if (err) avisar(err.code === '23505' ? 'Ya existe un plato con ese nombre' : 'No se pudo renombrar', true)
    else {
      editandoId = null
      avisar('Plato renombrado. Los menús de hoy en adelante se actualizaron.')
      cargar() // la base actualizó los menús: los volvemos a traer
    }
  }

  async function borrarPlato(plato) {
    if (enMenu(plato)) {
      avisar(`"${plato.nombre}" está en el menú de un día próximo. Cambiá ese menú antes de borrarlo.`, true)
      return
    }
    if (!confirm(`¿Borrar "${plato.nombre}"? Los menús y pedidos pasados no se modifican.`)) return
    const { error: err } = await supabase.from('platos').delete().eq('id', plato.id)
    if (err) {
      avisar(err.message?.includes('PLATO_EN_MENU')
        ? 'Ese plato está en el menú de un día próximo. Cambiá ese menú antes de borrarlo.'
        : 'No se pudo borrar el plato', true)
      return
    }
    if (plato.imagen) await supabase.storage.from('platos').remove([plato.imagen])
    platos = platos.filter((p) => p.id !== plato.id)
    avisar('Plato borrado')
  }

  async function subirFoto(plato, archivo) {
    if (!archivo) return
    subiendoId = plato.id
    try {
      const imagen = await achicarImagen(archivo)
      // nombre nuevo cada vez: evita que el navegador muestre la foto vieja guardada en caché
      const ruta = `${plato.id}-${Date.now()}.webp`
      const subida = await supabase.storage.from('platos').upload(ruta, imagen, { contentType: 'image/webp' })
      if (subida.error) throw subida.error
      const { error: err } = await supabase.from('platos').update({ imagen: ruta }).eq('id', plato.id)
      if (err) throw err
      if (plato.imagen) await supabase.storage.from('platos').remove([plato.imagen]) // borra la anterior
      plato.imagen = ruta
      avisar('Foto actualizada')
    } catch (err) {
      avisar(err.message?.includes('valid') ? err.message : 'No se pudo subir la foto', true)
    }
    subiendoId = null
  }

  async function quitarFoto(plato) {
    if (!confirm('¿Quitar la foto de este plato?')) return
    const { error: err } = await supabase.from('platos').update({ imagen: null }).eq('id', plato.id)
    if (err) return avisar('No se pudo quitar la foto', true)
    await supabase.storage.from('platos').remove([plato.imagen])
    plato.imagen = null
  }

  async function cambiarActivo(plato) {
    const { error: err } = await supabase
      .from('platos')
      .update({ activo: !plato.activo })
      .eq('id', plato.id)
    if (err) avisar('No se pudo actualizar el plato', true)
    else plato.activo = !plato.activo
  }
</script>

{#if error}
  <div class="alert alert-danger"><i class="bi bi-exclamation-circle me-2"></i>{error}</div>
{/if}
{#if mensaje}
  <div class="alert alert-success"><i class="bi bi-check2-circle me-2"></i>{mensaje}</div>
{/if}

<div class="row g-4">
  <!-- Menú de los próximos días -->
  <div class="col-lg-7">
    <div class="card h-100">
      <div class="card-header py-3 d-flex justify-content-between align-items-center">
        <span><i class="bi bi-calendar-week me-2 text-primary"></i>Menú de los próximos días</span>
        {#if diasSinMenu > 0}
          <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis">{diasSinMenu} sin menú</span>
        {/if}
      </div>
      <ul class="list-group list-group-flush">
        {#each dias as d (d.fecha)}
          <li class="list-group-item d-flex flex-wrap align-items-center justify-content-between gap-2 py-3">
            <span class="text-capitalize" class:fw-bold={d.fecha === fechaHoy}>
              {d.texto}
              {#if d.fecha === fechaHoy}
                <span class="badge rounded-pill bg-primary ms-1">Hoy</span>
              {/if}
            </span>
            <div class="d-flex flex-wrap gap-2">
            <select
              class="form-select w-auto"
              aria-label="Menú del {d.texto}"
              class:border-warning={!menus[d.fecha]}
              value={menus[d.fecha] ?? ''}
              onchange={(e) => elegir(d.fecha, e.target.value)}
            >
              <option value="">— Sin menú —</option>
              {#if menus[d.fecha] && !platosActivos.some((p) => p.nombre === menus[d.fecha])}
                <option value={menus[d.fecha]}>{menus[d.fecha]}</option>
              {/if}
              {#each platosActivos as p (p.id)}
                <option value={p.nombre}>{p.nombre}</option>
              {/each}
            </select>
            {#if menus[d.fecha]}
              <div class="input-group stock" title="Viandas disponibles ese día. Vacío = sin límite">
                <span class="input-group-text"><i class="bi bi-box-seam"></i></span>
                <input
                  type="number"
                  class="form-control"
                  aria-label="Stock del {d.texto}"
                  min="0"
                  placeholder="Sin límite"
                  value={stocks[d.fecha] ?? ''}
                  onchange={(e) => guardarStock(d.fecha, e.target.value)}
                />
              </div>
            {/if}
            </div>
          </li>
        {/each}
      </ul>
    </div>
  </div>

  <div class="col-lg-5 d-flex flex-column gap-4">
    <!-- Precio -->
    <div class="card">
      <div class="card-header py-3"><i class="bi bi-tag me-2 text-primary"></i>Precio de la vianda</div>
      <div class="card-body">
        <form onsubmit={guardarPrecio}>
          <div class="input-group">
            <span class="input-group-text">$</span>
            <input type="number" class="form-control" aria-label="Precio de la vianda" min="0" step="50" bind:value={precio} required />
            <button type="submit" class="btn btn-primary" disabled={Number(precio) === Number(precioGuardado)}>
              Guardar
            </button>
          </div>
        </form>
        <p class="small text-secondary mt-2 mb-0">
          Precio actual: <strong>{pesos(precioGuardado)}</strong>. Los pedidos ya hechos conservan su precio.
        </p>
      </div>
    </div>

    <!-- Horario -->
    <div class="card">
      <div class="card-header py-3"><i class="bi bi-clock me-2 text-primary"></i>Horario de pedidos</div>
      <div class="card-body">
        <form onsubmit={guardarHorario} class="d-flex flex-wrap align-items-center gap-2">
          <span class="text-secondary">De</span>
          <input type="time" class="form-control w-auto" aria-label="Hora de apertura" bind:value={horaDesde} required />
          <span class="text-secondary">a</span>
          <input type="time" class="form-control w-auto" aria-label="Hora de cierre" bind:value={horaHasta} required />
          <button
            type="submit"
            class="btn btn-primary ms-auto"
            disabled={horaDesde === horarioGuardado.desde && horaHasta === horarioGuardado.hasta}
          >
            Guardar
          </button>
        </form>
        <p class="small text-secondary mt-2 mb-0">Fuera de este horario los clientes no pueden pedir, cambiar ni cancelar.</p>
      </div>
    </div>

    <!-- WhatsApp -->
    <div class="card">
      <div class="card-header py-3"><i class="bi bi-whatsapp me-2 text-success"></i>WhatsApp del local</div>
      <div class="card-body">
        <form onsubmit={guardarWhatsapp}>
          <div class="input-group">
            <span class="input-group-text">+</span>
            <input type="tel" class="form-control" aria-label="Número de WhatsApp" placeholder="5492644104912" bind:value={whatsapp} />
            <button type="submit" class="btn btn-primary" disabled={whatsapp === whatsappGuardado}>Guardar</button>
          </div>
        </form>
        <p class="small text-secondary mt-2 mb-0">
          Con código de país y sin espacios (54 · 9 · característica · número). Vacío = no se muestra el botón.
        </p>
      </div>
    </div>

    <!-- Platos -->
    <div class="card flex-grow-1">
      <div class="card-header py-3"><i class="bi bi-egg-fried me-2 text-primary"></i>Platos</div>
      <div class="card-body pb-0">
        <form onsubmit={agregarPlato}>
          <div class="input-group">
            <input class="form-control" aria-label="Nombre del plato nuevo" bind:value={nuevoPlato} placeholder="Ej: Ravioles con estofado" />
            <button type="submit" class="btn btn-outline-primary"><i class="bi bi-plus-lg"></i> Agregar</button>
          </div>
        </form>
      </div>
      <ul class="list-group list-group-flush mt-3">
        {#each platos as p (p.id)}
          <li class="list-group-item d-flex align-items-center gap-3">
            <!-- Foto: tocarla abre el selector de archivos (en el celular, también la cámara) -->
            <label class="miniatura" title={p.imagen ? 'Cambiar foto' : 'Agregar foto'}>
              {#if subiendoId === p.id}
                <span class="spinner-border spinner-border-sm text-primary"></span>
              {:else if p.imagen}
                <img src={urlImagen(supabase, p.imagen)} alt={p.nombre} width="44" height="44" loading="lazy" decoding="async" />
              {:else}
                <i class="bi bi-camera"></i>
              {/if}
              <input
                type="file"
                aria-label="Foto de {p.nombre}"
                accept="image/*"
                hidden
                disabled={subiendoId !== null}
                onchange={(e) => { subirFoto(p, e.target.files[0]); e.target.value = '' }}
              />
            </label>

            {#if editandoId === p.id}
              <form class="d-flex gap-2 flex-grow-1 min-w-0" onsubmit={(e) => guardarNombre(e, p)}>
                <!-- svelte-ignore a11y_autofocus -->
                <input class="form-control form-control-sm" aria-label="Nuevo nombre del plato" bind:value={nombreEditado} autofocus />
                <button type="submit" class="btn btn-sm btn-primary" title="Guardar"><i class="bi bi-check2"></i></button>
                <button type="button" class="btn btn-sm btn-outline-secondary" title="Cancelar" onclick={() => (editandoId = null)}>
                  <i class="bi bi-x"></i>
                </button>
              </form>
            {:else}
              <span class="flex-grow-1 min-w-0 text-truncate" class:text-decoration-line-through={!p.activo} class:text-secondary={!p.activo}>
                {p.nombre}
              </span>
              <div class="d-flex align-items-center gap-1 flex-shrink-0">
                {#if p.imagen}
                  <button class="btn btn-sm btn-link text-secondary boton-icono" title="Quitar foto" aria-label="Quitar la foto de {p.nombre}" onclick={() => quitarFoto(p)}>
                    <i class="bi bi-image-fill"></i>
                  </button>
                {/if}
                <button class="btn btn-sm btn-link text-secondary boton-icono" title="Renombrar" aria-label="Renombrar {p.nombre}" onclick={() => editarPlato(p)}>
                  <i class="bi bi-pencil"></i>
                </button>
                <!-- Borrar va separado de los demás para no tocarlo sin querer (y pide confirmación) -->
                <button class="btn btn-sm btn-link text-danger boton-icono ms-2" title="Borrar" aria-label="Borrar {p.nombre}" onclick={() => borrarPlato(p)}>
                  <i class="bi bi-trash"></i>
                </button>
                <div class="form-check form-switch mb-0 ms-1" title={p.activo ? 'Desactivar' : 'Activar'}>
                  <input class="form-check-input" type="checkbox" role="switch" aria-label="{p.nombre} activo" checked={p.activo} onchange={() => cambiarActivo(p)} />
                </div>
              </div>
            {/if}
          </li>
        {:else}
          <li class="list-group-item text-secondary">Todavía no cargaste platos.</li>
        {/each}
      </ul>
    </div>
  </div>
</div>

<style>
  .stock { width: 150px; }
  .min-w-0 { min-width: 0; }

  .miniatura {
    width: 44px;
    height: 44px;
    flex-shrink: 0;
    border-radius: 10px;
    overflow: hidden;
    display: grid;
    place-items: center;
    background: var(--bs-primary-bg-subtle);
    color: var(--bs-primary);
    cursor: pointer;
  }
  .miniatura img { width: 100%; height: 100%; object-fit: cover; }
  .miniatura:hover { outline: 2px solid var(--bs-primary); }
</style>
