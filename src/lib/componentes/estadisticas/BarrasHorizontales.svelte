<!-- ranking en barras horizontales (con foto opcional), usado para platos más pedidos y promedio por día -->
<script>
  // filas: [{ nombre, valor, destacado, foto }]; sufijo va en el tooltip ("12 viandas")
  let { titulo, icono, nota, filas, max, sufijo, animar, conFoto = false, clase = '' } = $props()
</script>

<div class="card {clase}">
  <div class="card-header py-3"><i class="bi {icono} me-2 text-primary"></i>{titulo}</div>
  <div class="card-body">
    {#each filas as f, i (f.nombre)}
      <div class="horizontal" class:con-foto={conFoto} title="{f.nombre}: {f.valor} {sufijo}">
        {#if conFoto}
          {#if f.foto}
            <img class="mini" src={f.foto} alt="" width="36" height="36" loading="lazy" decoding="async" />
          {:else}
            <span class="mini sin-foto"><i class="bi {icono}"></i></span>
          {/if}
        {/if}
        <span class="nombre" title={conFoto ? f.nombre : undefined}>{f.nombre}</span>
        <div class="carril">
          <div
            class="relleno"
            class:destacado={f.destacado}
            style:width="{(f.valor / max) * 82}%"
            style:--escala={animar ? 1 : 0}
            style:transition-delay="{i * 90}ms"
          ></div>
          <span class="numero" class:visible={animar} style:transition-delay="{i * 90 + 500}ms">{f.valor}</span>
        </div>
      </div>
    {/each}
    <p class="small text-secondary mb-0 mt-3">{nota}</p>
  </div>
</div>

<style>
  .horizontal { display: grid; grid-template-columns: 140px 1fr; align-items: center; gap: .75rem; margin: .9rem 0; }
  .horizontal.con-foto { grid-template-columns: 36px 120px 1fr; }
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
    height: 22px;
    min-width: 2px;
    background: var(--vy-bar);
    border-radius: 0 4px 4px 0;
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

  @media (prefers-reduced-motion: reduce) {
    .relleno, .numero { transition: none !important; }
  }

  @media (max-width: 575.98px) {
    .horizontal { grid-template-columns: 96px 1fr; gap: .5rem; }
    .horizontal.con-foto { grid-template-columns: 32px 84px 1fr; }
    .mini { width: 32px; height: 32px; }
  }
</style>
