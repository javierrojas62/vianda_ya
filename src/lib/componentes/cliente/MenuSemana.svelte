<!-- los platos de los próximos días con su foto; tocar uno lo abre en la tarjeta -->
<script>
  import { textoDia } from '../../fechas.js'

  let { menus, fotos, pedidos, seleccionada, hoy, onElegirDia } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-journal-text me-2 text-primary"></i>Menú de la semana</div>
  <div class="list-group list-group-flush">
    {#each menus as m (m.fecha)}
      <button
        type="button"
        class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2"
        class:active-dia={m.fecha === seleccionada}
        onclick={() => onElegirDia(m.fecha)}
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

<style>
  .active-dia {
    background: var(--bs-primary-bg-subtle);
    box-shadow: inset 3px 0 0 var(--bs-primary);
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
</style>
