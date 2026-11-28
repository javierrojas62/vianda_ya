<script>
  import { supabase } from './supabase.js'

  let clientes = $state([])
  let busqueda = $state('')
  let filtro = $state('todos') // 'todos' | 'pendientes' | 'aprobados'
  let error = $state('')
  let mensaje = $state('')

  // Edición: id del cliente que se está editando y una copia de sus datos
  let editandoId = $state(null)
  let form = $state({ nombre: '', apellido: '', telefono: '', direccion: '' })
  let guardando = $state(false)

  // Filtra por nombre o apellido y pone primero los que faltan aprobar
  let lista = $derived(
    clientes
      .filter((c) =>
        `${c.nombre} ${c.apellido}`.toLowerCase().includes(busqueda.toLowerCase())
      )
      .filter((c) => filtro === 'todos' || (filtro === 'pendientes' ? !c.aprobado : c.aprobado))
      .sort((a, b) => Number(a.aprobado) - Number(b.aprobado))
  )
  let sinAprobar = $derived(clientes.filter((c) => !c.aprobado).length)

  async function cargar() {
    const { data, error: err } = await supabase
      .from('perfiles')
      .select('*')
      .eq('rol', 'cliente')
      .order('apellido')
    if (err) error = 'No se pudieron cargar los clientes'
    else clientes = data
  }

  $effect(() => {
    cargar()
  })

  async function cambiarAprobacion(c) {
    // Bloquear es delicado (el cliente deja de poder pedir): se confirma con su nombre
    if (c.aprobado && !confirm(`¿Bloquear a ${c.nombre} ${c.apellido}? No va a poder hacer pedidos hasta que lo vuelvas a aprobar.`)) return
    const { error: err } = await supabase
      .from('perfiles')
      .update({ aprobado: !c.aprobado })
      .eq('id', c.id)
    if (err) error = 'No se pudo actualizar el cliente'
    else c.aprobado = !c.aprobado
  }

  function editar(c) {
    editandoId = c.id
    form = {
      nombre: c.nombre,
      apellido: c.apellido,
      telefono: c.telefono ?? '',
      direccion: c.direccion ?? ''
    }
    error = ''
    mensaje = ''
  }

  function cancelarEdicion() {
    editandoId = null
  }

  async function guardar(c) {
    if (!form.nombre.trim() || !form.apellido.trim()) {
      error = 'Nombre y apellido son obligatorios'
      return
    }
    guardando = true
    const datos = {
      nombre: form.nombre.trim(),
      apellido: form.apellido.trim(),
      telefono: form.telefono.trim(),
      direccion: form.direccion.trim()
    }
    const { error: err } = await supabase.from('perfiles').update(datos).eq('id', c.id)
    if (err) error = 'No se pudieron guardar los cambios'
    else {
      Object.assign(c, datos) // actualiza la fila en pantalla sin recargar
      editandoId = null
      mensaje = 'Cliente actualizado'
    }
    guardando = false
  }
</script>

{#if error}
  <div class="alert alert-danger"><i class="bi bi-exclamation-circle me-2"></i>{error}</div>
{/if}
{#if mensaje}
  <div class="alert alert-success"><i class="bi bi-check2-circle me-2"></i>{mensaje}</div>
{/if}

<div class="card">
  <div class="card-header py-3 d-flex flex-wrap gap-3 align-items-center justify-content-between">
    <div class="d-flex align-items-center gap-2">
      <span>{clientes.length} clientes</span>
      {#if sinAprobar > 0}
        <span class="badge rounded-pill bg-warning-subtle text-warning-emphasis">{sinAprobar} esperando aprobación</span>
      {/if}
    </div>
    <div class="d-flex flex-wrap gap-2 align-items-center">
      <div class="btn-group btn-group-sm" role="group" aria-label="Filtrar por estado">
        {#each [['todos', 'Todos'], ['pendientes', `Pendientes (${sinAprobar})`], ['aprobados', 'Aprobados']] as [valor, texto] (valor)}
          <button
            type="button"
            class="btn"
            class:btn-primary={filtro === valor}
            class:btn-outline-secondary={filtro !== valor}
            aria-pressed={filtro === valor}
            onclick={() => (filtro = valor)}
          >{texto}</button>
        {/each}
      </div>
      <div class="input-group buscador">
        <span class="input-group-text bg-surface"><i class="bi bi-search"></i></span>
        <input class="form-control border-start-0" aria-label="Buscar cliente" placeholder="Buscar por nombre o apellido" bind:value={busqueda} />
      </div>
    </div>
  </div>

  <div class="table-responsive">
    <table class="table table-hover align-middle mb-0 tabla-movil">
      <thead>
        <tr>
          <th>Cliente</th>
          <th>Teléfono</th>
          <th>Dirección</th>
          <th>Estado</th>
          <th class="text-end">Acciones</th>
        </tr>
      </thead>
      <tbody>
        {#each lista as c (c.id)}
          {#if editandoId === c.id}
            <tr class="fila-editando">
              <td class="celda-nombre">
                <input class="form-control form-control-sm mb-1" bind:value={form.apellido} placeholder="Apellido" />
                <input class="form-control form-control-sm" bind:value={form.nombre} placeholder="Nombre" />
              </td>
              <td data-label="Teléfono"><input type="tel" class="form-control form-control-sm" bind:value={form.telefono} placeholder="Teléfono" /></td>
              <td data-label="Dirección"><input class="form-control form-control-sm" bind:value={form.direccion} placeholder="Dirección" /></td>
              <td data-label="Estado">
                <span class="badge rounded-pill" class:bg-success-subtle={c.aprobado} class:text-success-emphasis={c.aprobado}
                  class:bg-warning-subtle={!c.aprobado} class:text-warning-emphasis={!c.aprobado}>
                  {c.aprobado ? 'Aprobado' : 'Pendiente'}
                </span>
              </td>
              <td class="text-end text-nowrap celda-acciones">
                <button class="btn btn-sm btn-primary" onclick={() => guardar(c)} disabled={guardando}>
                  {#if guardando}<span class="spinner-border spinner-border-sm"></span>{:else}<i class="bi bi-check2 me-1"></i>Guardar{/if}
                </button>
                <button class="btn btn-sm btn-outline-secondary" onclick={cancelarEdicion}>Cancelar</button>
              </td>
            </tr>
          {:else}
            <tr>
              <td class="fw-semibold celda-titulo">{c.apellido}, {c.nombre}</td>
              <td data-label="Teléfono"><a class="text-decoration-none" href="tel:{c.telefono}">{c.telefono}</a></td>
              <td data-label="Dirección">{c.direccion}</td>
              <td data-label="Estado">
                <span class="badge rounded-pill" class:bg-success-subtle={c.aprobado} class:text-success-emphasis={c.aprobado}
                  class:bg-warning-subtle={!c.aprobado} class:text-warning-emphasis={!c.aprobado}>
                  {c.aprobado ? 'Aprobado' : 'Pendiente'}
                </span>
              </td>
              <td class="text-end text-nowrap celda-acciones">
                <button class="btn btn-sm btn-outline-secondary" onclick={() => editar(c)} title="Editar" aria-label="Editar a {c.nombre} {c.apellido}">
                  <i class="bi bi-pencil"></i>
                </button>
                {#if c.aprobado}
                  <button class="btn btn-sm btn-outline-danger" onclick={() => cambiarAprobacion(c)}>
                    <i class="bi bi-slash-circle me-1"></i>Bloquear
                  </button>
                {:else}
                  <button class="btn btn-sm btn-success" onclick={() => cambiarAprobacion(c)}>
                    <i class="bi bi-check2 me-1"></i>Aprobar
                  </button>
                {/if}
              </td>
            </tr>
          {/if}
        {:else}
          <tr><td colspan="5" class="text-center text-secondary py-4">No hay clientes que coincidan.</td></tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .buscador { max-width: 320px; }
  /* Fila en edición: naranja suave de la marca (se adapta al modo claro/oscuro) */
  .fila-editando > td {
    --bs-table-bg: var(--bs-primary-bg-subtle);
    --bs-table-bg-state: var(--bs-primary-bg-subtle); /* que el hover no la cambie */
  }
  .fila-editando > td:first-child { box-shadow: inset 4px 0 0 var(--bs-primary); }
  @media (max-width: 575.98px) { .buscador { max-width: none; } }
  /* Al editar en el celular, apellido y nombre van uno al lado del otro */
  @media (max-width: 767.98px) { .celda-nombre { display: flex !important; gap: .5rem; } .celda-nombre input { margin: 0 !important; } }
  td input { min-width: 130px; }
</style>
