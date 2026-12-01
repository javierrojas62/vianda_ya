<!-- un indicador: etiqueta, valor, variación contra el período anterior y, si viene, la mini tendencia -->
<script>
  let { etiqueta, valor, variacion, contra, tendencia = null } = $props()
</script>

<div class="card h-100"><div class="card-body">
  <div class="small text-secondary">{etiqueta}</div>
  <div class="fs-4 fw-bold">{valor}</div>
  <!-- flecha + porcentaje, el color nunca va solo -->
  {#if variacion !== null}
    <div class="small fw-semibold" class:text-success={variacion >= 0} class:text-danger={variacion < 0}>
      <i class="bi" class:bi-arrow-up-right={variacion >= 0} class:bi-arrow-down-right={variacion < 0}></i>
      {variacion >= 0 ? '+' : '−'}{Math.abs(variacion)}%
      <span class="text-secondary fw-normal">vs. {contra}</span>
    </div>
  {/if}
  {#if tendencia}
    <svg class="tendencia mt-2" viewBox="-3 0 106 30" preserveAspectRatio="none" role="img"
      aria-label="Tendencia de ventas de las últimas 8 semanas">
      <polyline points={tendencia} fill="none" stroke="var(--vy-muted)" stroke-width="2"
        stroke-linejoin="round" stroke-linecap="round" vector-effect="non-scaling-stroke" />
    </svg>
  {/if}
</div></div>

<style>
  .tendencia { display: block; width: 100%; height: 30px; overflow: visible; }
</style>
