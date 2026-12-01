<!-- columnas de ventas por semana, con eje, tooltip, leyenda y la tabla de "Ver los datos" -->
<script>
  import { pesos } from '../../utils.js'

  let { semanas, tope, marcas, mejorSemana, animar } = $props()

  let semanaActiva = $state(null)

  // 143000 -> "$143 mil", 1028000 -> "$1,03 M"
  function corto(n) {
    if (n >= 1_000_000) return `$${(n / 1_000_000).toLocaleString('es-AR', { maximumFractionDigits: 2 })} M`
    if (n >= 1000) return `$${Math.round(n / 1000)} mil`
    return `$${Math.round(n)}`
  }
</script>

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

<style>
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
    /* scale y no height, que no mueve el layout */
    transform: translateX(-50%) scaleY(var(--escala, 1));
    transform-origin: bottom;
    width: min(24px, 70%);
    min-height: 2px;
    background: var(--vy-bar);
    border-radius: 4px 4px 0 0;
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

  @media (prefers-reduced-motion: reduce) {
    .barra, .monto { transition: none !important; }
  }

  /* en celular achicamos el texto, si no no entran las 8 semanas */
  @media (max-width: 575.98px) {
    .grafico { grid-template-columns: 44px 1fr; grid-template-rows: 170px auto; column-gap: .35rem; }
    .eje span { font-size: .62rem; }
    .monto { font-size: .62rem; }
    .etiquetas span { font-size: .6rem; }
  }
</style>
