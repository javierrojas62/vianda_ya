<!-- cuántas viandas cocinar el próximo día hábil, con aviso si el stock cargado no alcanza -->
<script>
  import { fechaCorta } from '../../utils.js'

  let { prediccion, stock } = $props()
</script>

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
        {#if stock != null && stock < prediccion.promedio}
          <div class="small fw-semibold text-danger mt-2">
            <i class="bi bi-exclamation-triangle me-1"></i>
            El stock cargado ({stock}) es menor al sugerido ({prediccion.promedio}).
            Podés subirlo en la pestaña Menú.
          </div>
        {/if}
      {:else}
        <div class="text-secondary">Todavía no hay datos de ese día para estimar.</div>
      {/if}
    </div>
  </div>
</div>

<style>
  .prediccion { background: var(--bs-primary-bg-subtle); border-left: 5px solid var(--bs-primary); }
  .numero-clave { font-size: 3.25rem; font-weight: 800; line-height: 1.05; color: var(--bs-primary-text-emphasis); }

  @media (max-width: 575.98px) {
    .numero-clave { font-size: 2.75rem; }
  }
</style>
