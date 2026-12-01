<!-- formulario del número de WhatsApp que ven los clientes -->
<script>
  let { whatsapp = $bindable(), whatsappGuardado, onGuardar } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-whatsapp me-2 text-success"></i>WhatsApp del local</div>
  <div class="card-body">
    <form onsubmit={onGuardar}>
      <div class="input-group">
        <span class="input-group-text">+</span>
        <input type="tel" class="form-control" aria-label="Número de WhatsApp" placeholder="5492644104912" bind:value={whatsapp} />
        <button type="submit" class="btn btn-primary" disabled={whatsapp === whatsappGuardado}>Guardar</button>
      </div>
    </form>
    <p class="small text-secondary mt-2 mb-0">
      Con código de país y sin espacios (54 · 9 · característica · número). Vacío = no se muestra el botón.
    </p>
  </div>
</div>
