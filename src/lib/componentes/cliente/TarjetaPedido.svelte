<!-- tarjeta del día elegido: foto, plato, precio, stock, horario y el formulario para pedir, cambiar o cancelar -->
<script>
  import { pesos, horaCorta } from '../../utils.js'

  let {
    menu, foto, dia, esHoy, horario, abierto, antesDeAbrir, hayOtrosDias,
    disponible, agotado, pedido, precioUnitario, cantidad, maximo, total,
    guardando, sinCambios, error, mensaje,
    onCantidad, onGuardar, onCancelar
  } = $props()
</script>

<div class="card overflow-hidden">
  {#if foto}
    <img class="foto" src={foto} alt={menu.descripcion} width="800" height="220" decoding="async" />
  {:else}
    <div class="plato d-flex align-items-center justify-content-center">
      <i class="bi bi-egg-fried"></i>
    </div>
  {/if}

  <div class="cuerpo-pedido card-body p-4">
    <div class="d-flex flex-wrap gap-2 mb-2">
      <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis">
        {esHoy ? 'Menú de hoy' : `Menú del ${dia.largo}`}
      </span>
      {#if horario && esHoy}
        <span class="badge rounded-pill" class:bg-success-subtle={abierto} class:text-success-emphasis={abierto}
          class:bg-secondary-subtle={!abierto} class:text-secondary-emphasis={!abierto}>
          <i class="bi bi-clock me-1"></i>Pedidos de {horaCorta(horario.desde)} a {horaCorta(horario.hasta)} hs
        </span>
      {/if}
    </div>
    <h2 class="fw-bold mb-1">{menu.descripcion}</h2>
    <p class="text-secondary mb-2">{pesos(precioUnitario)} por vianda</p>
    {#if disponible !== null}
      <span
        class="badge rounded-pill mb-3"
        class:bg-danger-subtle={disponible === 0}
        class:text-danger-emphasis={disponible === 0}
        class:bg-warning-subtle={disponible > 0 && disponible <= 5}
        class:text-warning-emphasis={disponible > 0 && disponible <= 5}
        class:bg-success-subtle={disponible > 5}
        class:text-success-emphasis={disponible > 5}
      >
        <i class="bi bi-box-seam me-1"></i>
        {disponible === 0 ? 'Sin viandas disponibles' : `Quedan ${disponible} vianda${disponible > 1 ? 's' : ''}`}
      </span>
    {/if}

    {#if pedido && pedido.estado !== 'pendiente'}
      <div class="alert alert-success mb-0">
        <i class="bi bi-check-circle-fill me-2"></i>
        Tu pedido de <strong>{pedido.cantidad} vianda{pedido.cantidad > 1 ? 's' : ''}</strong> ya fue {pedido.estado}.
      </div>
    {:else if !abierto}
      {#if pedido}
        <div class="alert alert-success mb-0">
          <i class="bi bi-check-circle-fill me-2"></i>
          Tu pedido de <strong>{pedido.cantidad} vianda{pedido.cantidad > 1 ? 's' : ''}</strong> está confirmado.
          Ya cerró el horario, así que no se puede modificar.
        </div>
      {:else}
        <div class="alert alert-secondary text-center mb-0">
          <i class="bi bi-clock-history d-block fs-2 mb-1"></i>
          {#if antesDeAbrir}
            <strong>Los pedidos de hoy abren a las {horaCorta(horario.desde)} hs.</strong>
          {:else}
            <strong>El horario de pedidos de hoy ya cerró.</strong>
            {#if hayOtrosDias}
              <br /><span class="small">Elegí otro día arriba para pedir por adelantado.</span>
            {/if}
          {/if}
        </div>
      {/if}
    {:else if agotado}
      <div class="alert alert-secondary text-center mb-0">
        <i class="bi bi-emoji-frown d-block fs-2 mb-1"></i>
        <strong>Se agotaron las viandas de {dia.largo}.</strong>
      </div>
    {:else}
      <div class="fila-cantidad d-flex align-items-center justify-content-between my-4">
        <span class="fw-semibold">Cantidad</span>
        <div class="btn-group" role="group">
          <button class="btn btn-outline-secondary" onclick={() => onCantidad(cantidad - 1)} disabled={cantidad <= 1} aria-label="Restar">
            <i class="bi bi-dash-lg"></i>
          </button>
          <span class="btn btn-outline-secondary text-body bg-surface fw-bold px-4 pe-none">{cantidad}</span>
          <button class="btn btn-outline-secondary" onclick={() => onCantidad(cantidad + 1)} disabled={cantidad >= maximo} aria-label="Sumar">
            <i class="bi bi-plus-lg"></i>
          </button>
        </div>
      </div>

      <div class="d-flex justify-content-between align-items-baseline border-top pt-3 mb-3">
        <span class="text-secondary">Total</span>
        <span class="fs-3 fw-bold">{pesos(total)}</span>
      </div>

      <button class="btn btn-primary btn-lg w-100" onclick={onGuardar} disabled={guardando || sinCambios}>
        {#if guardando}
          <span class="spinner-border spinner-border-sm me-2"></span>Guardando...
        {:else if pedido}
          <i class="bi bi-arrow-repeat me-2"></i>Actualizar pedido
        {:else}
          <i class="bi bi-bag-check me-2"></i>Pedir para {dia.largo}
        {/if}
      </button>

      {#if pedido}
        <button class="btn btn-link text-danger w-100 mt-2" onclick={onCancelar}>Cancelar pedido</button>
      {/if}
    {/if}

    {#if error}
      <div class="alert alert-danger py-2 mt-3 mb-0">{error}</div>
    {/if}
    {#if mensaje}
      <div class="alert alert-success py-2 mt-3 mb-0"><i class="bi bi-check2 me-1"></i>{mensaje}</div>
    {/if}
  </div>
</div>

<style>
  .foto {
    width: 100%;
    height: 220px;
    object-fit: cover;
  }

  .plato {
    height: 150px;
    background: var(--vy-plato);
    color: #e8590c;
    font-size: 4.5rem;
  }
</style>
