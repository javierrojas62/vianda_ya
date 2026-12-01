<!-- catálogo de platos: agregar, foto, renombrar, borrar y activar/desactivar -->
<script>
  let {
    platos, subiendoId, editandoId, urlFoto,
    nuevoPlato = $bindable(), nombreEditado = $bindable(),
    onAgregar, onEditar, onCancelarEdicion, onGuardarNombre, onBorrar, onSubirFoto, onQuitarFoto, onCambiarActivo
  } = $props()
</script>

<div class="card flex-grow-1">
  <div class="card-header py-3"><i class="bi bi-egg-fried me-2 text-primary"></i>Platos</div>
  <div class="card-body pb-0">
    <form onsubmit={onAgregar}>
      <div class="input-group">
        <input class="form-control" aria-label="Nombre del plato nuevo" bind:value={nuevoPlato} placeholder="Ej: Ravioles con estofado" />
        <button type="submit" class="btn btn-outline-primary"><i class="bi bi-plus-lg"></i> Agregar</button>
      </div>
    </form>
  </div>
  <ul class="list-group list-group-flush mt-3">
    {#each platos as p (p.id)}
      <li class="list-group-item d-flex align-items-center gap-3">
        <label class="miniatura" title={p.imagen ? 'Cambiar foto' : 'Agregar foto'}>
          {#if subiendoId === p.id}
            <span class="spinner-border spinner-border-sm text-primary"></span>
          {:else if p.imagen}
            <img src={urlFoto(p)} alt={p.nombre} width="44" height="44" loading="lazy" decoding="async" />
          {:else}
            <i class="bi bi-camera"></i>
          {/if}
          <input
            type="file"
            aria-label="Foto de {p.nombre}"
            accept="image/*"
            hidden
            disabled={subiendoId !== null}
            onchange={(e) => { onSubirFoto(p, e.target.files[0]); e.target.value = '' }}
          />
        </label>

        {#if editandoId === p.id}
          <form class="d-flex gap-2 flex-grow-1 min-w-0" onsubmit={(e) => onGuardarNombre(e, p)}>
            <!-- svelte-ignore a11y_autofocus -->
            <input class="form-control form-control-sm" aria-label="Nuevo nombre del plato" bind:value={nombreEditado} autofocus />
            <button type="submit" class="btn btn-sm btn-primary" title="Guardar"><i class="bi bi-check2"></i></button>
            <button type="button" class="btn btn-sm btn-outline-secondary" title="Cancelar" onclick={onCancelarEdicion}>
              <i class="bi bi-x"></i>
            </button>
          </form>
        {:else}
          <span class="flex-grow-1 min-w-0 text-truncate" class:text-decoration-line-through={!p.activo} class:text-secondary={!p.activo}>
            {p.nombre}
          </span>
          <div class="d-flex align-items-center gap-1 flex-shrink-0">
            {#if p.imagen}
              <button class="btn btn-sm btn-link text-secondary boton-icono" title="Quitar foto" aria-label="Quitar la foto de {p.nombre}" onclick={() => onQuitarFoto(p)}>
                <i class="bi bi-image-fill"></i>
              </button>
            {/if}
            <button class="btn btn-sm btn-link text-secondary boton-icono" title="Renombrar" aria-label="Renombrar {p.nombre}" onclick={() => onEditar(p)}>
              <i class="bi bi-pencil"></i>
            </button>
            <!-- borrar va aparte, que no se toque sin querer -->
            <button class="btn btn-sm btn-link text-danger boton-icono ms-2" title="Borrar" aria-label="Borrar {p.nombre}" onclick={() => onBorrar(p)}>
              <i class="bi bi-trash"></i>
            </button>
            <div class="form-check form-switch mb-0 ms-1" title={p.activo ? 'Desactivar' : 'Activar'}>
              <input class="form-check-input" type="checkbox" role="switch" aria-label="{p.nombre} activo" checked={p.activo} onchange={() => onCambiarActivo(p)} />
            </div>
          </div>
        {/if}
      </li>
    {:else}
      <li class="list-group-item text-secondary">Todavía no cargaste platos.</li>
    {/each}
  </ul>
</div>

<style>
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
