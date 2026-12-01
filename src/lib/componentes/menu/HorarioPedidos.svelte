<!-- formulario del horario en que los clientes pueden pedir para hoy -->
<script>
  let { horaDesde = $bindable(), horaHasta = $bindable(), horarioGuardado, onGuardar } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-clock me-2 text-primary"></i>Horario de pedidos</div>
  <div class="card-body">
    <form onsubmit={onGuardar} class="d-flex flex-wrap align-items-center gap-2">
      <span class="text-secondary">De</span>
      <input type="time" class="form-control w-auto" aria-label="Hora de apertura" bind:value={horaDesde} required />
      <span class="text-secondary">a</span>
      <input type="time" class="form-control w-auto" aria-label="Hora de cierre" bind:value={horaHasta} required />
      <button
        type="submit"
        class="btn btn-primary ms-auto"
        disabled={horaDesde === horarioGuardado.desde && horaHasta === horarioGuardado.hasta}
      >
        Guardar
      </button>
    </form>
    <p class="small text-secondary mt-2 mb-0">Fuera de este horario los clientes no pueden pedir, cambiar ni cancelar.</p>
  </div>
</div>
