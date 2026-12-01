<!-- horario, días de entrega, precio y el botón de WhatsApp del local -->
<script>
  import { pesos, horaCorta } from '../../utils.js'

  let { horario, precio, whatsapp, perfil } = $props()
</script>

<div class="card">
  <div class="card-header py-3"><i class="bi bi-shop me-2 text-primary"></i>Info del local</div>
  <ul class="list-group list-group-flush small">
    {#if horario}
      <li class="list-group-item d-flex gap-2">
        <i class="bi bi-clock text-primary"></i>
        <span>
          Pedidos para hoy de <strong>{horaCorta(horario.desde)} a {horaCorta(horario.hasta)} hs</strong>.
          Para otros días, cuando quieras.
        </span>
      </li>
    {/if}
    <li class="list-group-item d-flex gap-2">
      <i class="bi bi-truck text-primary"></i>
      <span>Entregas de <strong>lunes a viernes</strong>.</span>
    </li>
    <li class="list-group-item d-flex gap-2">
      <i class="bi bi-tag text-primary"></i>
      <span>Vianda: <strong>{pesos(precio)}</strong></span>
    </li>
  </ul>
  {#if whatsapp}
    <div class="card-body pt-2">
      <a
        class="btn btn-success w-100"
        href="https://wa.me/{whatsapp}?text={encodeURIComponent(`Hola, soy ${perfil.nombre} ${perfil.apellido ?? ''}. Tengo una consulta sobre mi vianda.`)}"
        target="_blank"
        rel="noopener noreferrer"
      >
        <i class="bi bi-whatsapp me-2"></i>Escribinos por WhatsApp
      </a>
    </div>
  {/if}
</div>
