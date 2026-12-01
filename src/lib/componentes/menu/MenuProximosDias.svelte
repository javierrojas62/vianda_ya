<!-- los próximos 10 días hábiles con el plato elegido y el stock de cada uno -->
<script>
  let { dias, menus, stocks, platosActivos, diasSinMenu, fechaHoy, onElegir, onGuardarStock } = $props()
</script>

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
          onchange={(e) => onElegir(d.fecha, e.target.value)}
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
              onchange={(e) => onGuardarStock(d.fecha, e.target.value)}
            />
          </div>
        {/if}
        </div>
      </li>
    {/each}
  </ul>
</div>

<style>
  .stock { width: 150px; }
</style>
