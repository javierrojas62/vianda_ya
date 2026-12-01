<script>
  import { supabase } from './supabase.js'
  import { hoy, urlImagen, achicarImagen } from './utils.js'
  import { textoDia, diasHabiles } from './fechas.js'
  import MenuProximosDias from './componentes/menu/MenuProximosDias.svelte'
  import PrecioVianda from './componentes/menu/PrecioVianda.svelte'
  import HorarioPedidos from './componentes/menu/HorarioPedidos.svelte'
  import WhatsappLocal from './componentes/menu/WhatsappLocal.svelte'
  import ListaPlatos from './componentes/menu/ListaPlatos.svelte'

  const fechaHoy = hoy()
  const dias = diasHabiles(fechaHoy, 10).map((f) => ({ fecha: f, texto: textoDia(f).largo }))

  let precio = $state('')
  let precioGuardado = $state(0)
  let platos = $state([])
  let menus = $state({}) // { 'AAAA-MM-DD': 'Nombre del plato' }
  let stocks = $state({}) // { 'AAAA-MM-DD': 40 } (sin entrada = sin límite)
  let nuevoPlato = $state('')

  let editandoId = $state(null)
  let nombreEditado = $state('')
  let subiendoId = $state(null)

  // "HH:MM", lo que usa <input type="time">
  let horaDesde = $state('09:00')
  let horaHasta = $state('12:00')
  let horarioGuardado = $state({ desde: '09:00', hasta: '12:00' })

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
  async function contarPedidos(fecha) {
    const { count } = await supabase
      .from('pedidos')
      .select('id', { count: 'exact', head: true })
      .eq('fecha', fecha)
      .neq('estado', 'cancelado')
    return count ?? 0
  }

  async function elegir(fecha, descripcion) {
    // pueden pedir por adelantado: avisamos si ese día ya tiene pedidos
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
    const numero = whatsapp.replace(/\D/g, '')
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
  // vacío = sin límite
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
      cargar() // la base actualizó los menús, hay que traerlos de nuevo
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
      // nombre nuevo cada vez, si no el navegador muestra la foto vieja de la caché
      const ruta = `${plato.id}-${Date.now()}.webp`
      const subida = await supabase.storage.from('platos').upload(ruta, imagen, { contentType: 'image/webp' })
      if (subida.error) throw subida.error
      const { error: err } = await supabase.from('platos').update({ imagen: ruta }).eq('id', plato.id)
      if (err) throw err
      if (plato.imagen) await supabase.storage.from('platos').remove([plato.imagen])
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

  const urlFoto = (plato) => urlImagen(supabase, plato.imagen)
</script>

{#if error}
  <div class="alert alert-danger"><i class="bi bi-exclamation-circle me-2"></i>{error}</div>
{/if}
{#if mensaje}
  <div class="alert alert-success"><i class="bi bi-check2-circle me-2"></i>{mensaje}</div>
{/if}

<div class="row g-4">
  <div class="col-lg-7">
    <MenuProximosDias
      {dias}
      {menus}
      {stocks}
      {platosActivos}
      {diasSinMenu}
      {fechaHoy}
      onElegir={elegir}
      onGuardarStock={guardarStock}
    />
  </div>

  <div class="col-lg-5 d-flex flex-column gap-4">
    <PrecioVianda bind:precio {precioGuardado} onGuardar={guardarPrecio} />
    <HorarioPedidos bind:horaDesde bind:horaHasta {horarioGuardado} onGuardar={guardarHorario} />
    <WhatsappLocal bind:whatsapp {whatsappGuardado} onGuardar={guardarWhatsapp} />
    <ListaPlatos
      {platos}
      {subiendoId}
      {editandoId}
      {urlFoto}
      bind:nuevoPlato
      bind:nombreEditado
      onAgregar={agregarPlato}
      onEditar={editarPlato}
      onCancelarEdicion={() => (editandoId = null)}
      onGuardarNombre={guardarNombre}
      onBorrar={borrarPlato}
      onSubirFoto={subirFoto}
      onQuitarFoto={quitarFoto}
      onCambiarActivo={cambiarActivo}
    />
  </div>
</div>
