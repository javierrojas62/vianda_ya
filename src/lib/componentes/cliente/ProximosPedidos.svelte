<!-- lista de los pedidos del cliente de hoy en adelante; tocar uno lo abre en la tarjeta -->
<script>
  import { pesos } from '../../utils.js'
  import { textoDia } from '../../fechas.js'

  let { pedidos, seleccionada, hoy, onElegirDia } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-bag-check me-2 text-primary"></i>Próximos pedidos</div>
  {#if pedidos.length === 0}
    <div class="card-body text-secondary small">
      Todavía no pediste para los próximos días. Elegí un día y pedí tu vianda.
    </div>
  {:else}
    <div class="list-group list-group-flush">
      {#each pedidos as p (p.fecha)}
        <button
          type="button"
          class="list-group-item list-group-item-action d-flex align-items-center gap-2 py-2"
          class:active-dia={p.fecha === seleccionada}
          onclick={() => onElegirDia(p.fecha)}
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
  {/if}
</div>

<style>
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
  .min-w-0 { min-width: 0; }
</style>
