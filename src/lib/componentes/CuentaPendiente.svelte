  <!-- aviso para el cliente que todavía no fue aprobado, con el botón para pedir el alta por WhatsApp -->
<script>
  let { nombre, apellido, email, whatsapp } = $props()

  let texto = $derived(
    `Hola, soy ${nombre} ${apellido ?? ''}. Me registré en ViandaYa con el mail ${email} y quiero que me den de alta.`
  )
</script>

<div class="card mx-auto text-center p-4 p-md-5" style="max-width: 480px">
  <i class="bi bi-hourglass-split display-4 text-primary"></i>
  <h1 class="h4 fw-bold mt-3">Tu cuenta está en revisión</h1>
  <p class="text-secondary mb-0">
    Para empezar a pedir, el local tiene que darte de alta. Escribinos por WhatsApp y te habilitamos.
  </p>
  {#if whatsapp}
    <a
      class="btn btn-success w-100 mt-4"
      href="https://wa.me/{whatsapp}?text={encodeURIComponent(texto)}"
      target="_blank"
      rel="noopener noreferrer"
    >
      <i class="bi bi-whatsapp me-2"></i>Pedir el alta por WhatsApp
    </a>
  {/if}
</div>
