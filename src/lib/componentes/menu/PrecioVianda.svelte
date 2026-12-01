<!-- formulario del precio de la vianda -->
<script>
  import { pesos } from '../../utils.js'

  let { precio = $bindable(), precioGuardado, onGuardar } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-tag me-2 text-primary"></i>Precio de la vianda</div>
  <div class="card-body">
    <form onsubmit={onGuardar}>
      <div class="input-group">
        <span class="input-group-text">$</span>
        <input type="number" class="form-control" aria-label="Precio de la vianda" min="0" step="50" bind:value={precio} required />
        <button type="submit" class="btn btn-primary" disabled={Number(precio) === Number(precioGuardado)}>
          Guardar
        </button>
      </div>
    </form>
    <p class="small text-secondary mt-2 mb-0">
      Precio actual: <strong>{pesos(precioGuardado)}</strong>. Los pedidos ya hechos conservan su precio.
    </p>
  </div>
</div>
