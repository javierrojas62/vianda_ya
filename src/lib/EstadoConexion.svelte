<script>
  import { supabase } from './supabase.js'

  // null = todavía no sabemos, true = conectado, false = sin conexión
  let conectado = $state(null)

  async function chequear() {
    // Consulta mínima: no trae filas, solo pregunta si la base responde.
    // Aunque RLS no deje ver datos, si no hay error es que Supabase está vivo.
    const { error } = await supabase
      .from('ajustes')
      .select('*', { head: true, count: 'exact' })
      .limit(1)
    conectado = !error
  }

  $effect(() => {
    chequear()
    const intervalo = setInterval(chequear, 60_000) // cada 60 segundos
    return () => clearInterval(intervalo) // limpieza al desmontar
  })
</script>

<!-- En el celular solo se ve el punto; desde 576px (sm) también el texto -->
<span
  class="estado"
  title={conectado === null ? 'Comprobando Supabase…' : conectado ? 'Supabase OK' : 'Sin conexión con Supabase'}
  role="status"
>
  <span class="punto" class:ok={conectado === true} class:error={conectado === false}></span>
  <span class="texto d-none d-sm-inline">
    {conectado === null ? 'Conectando…' : conectado ? 'Conectado' : 'Sin conexión'}
  </span>
  <span class="visually-hidden d-sm-none">
    {conectado === null ? 'Conectando' : conectado ? 'Conectado' : 'Sin conexión'}
  </span>
</span>

<style>
  .estado {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--bs-secondary-color);
    cursor: default;
  }

  .punto {
    display: block;
    flex-shrink: 0;
    width: 9px;
    height: 9px;
    border-radius: 50%;
    background: #adb5bd; /* gris mientras comprueba */
  }

  .punto.ok {
    background: #198754;
    animation: titilar 2s ease-in-out infinite;
  }

  .punto.error {
    background: #dc3545;
  }

  @keyframes titilar {
    0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(25, 135, 84, 0.6); }
    50% { opacity: 0.4; box-shadow: 0 0 0 4px rgba(25, 135, 84, 0); }
  }
</style>
