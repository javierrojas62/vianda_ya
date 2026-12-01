<!-- tabla con los 5 clientes que más viandas pidieron -->
<script>
  import { pesos } from '../../utils.js'

  let { clientes } = $props()
</script>

<div class="card h-100">
  <div class="card-header py-3"><i class="bi bi-trophy me-2 text-primary"></i>Mejores clientes</div>
  <div class="table-responsive">
    <table class="table align-middle mb-0 numeros">
      <thead>
        <tr><th>#</th><th>Cliente</th><th class="text-end">Viandas</th><th class="text-end">Gastó</th></tr>
      </thead>
      <tbody>
        {#each clientes as c, i (c.nombre)}
          <tr>
            <td>
              <span class="puesto" class:oro={i === 0} class:plata={i === 1} class:bronce={i === 2}>{i + 1}</span>
            </td>
            <td class="fw-semibold">{c.nombre}</td>
            <td class="text-end">{c.viandas}</td>
            <td class="text-end text-nowrap">{pesos(c.gasto)}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
</div>

<style>
  .numeros td { font-variant-numeric: tabular-nums; }

  .puesto { display: inline-grid; place-items: center; width: 28px; height: 28px; border-radius: 50%; background: var(--vy-border); font-weight: 800; font-size: .85rem; }
  .oro, .plata, .bronce { color: #2b2420; }
  .oro { background: #ffd43b; }
  .plata { background: #dee2e6; }
  .bronce { background: #f0b27a; }
</style>
