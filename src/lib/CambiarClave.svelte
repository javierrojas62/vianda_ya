<script>
  import { supabase } from './supabase.js'

  // email: para verificar la contraseña actual | onVolver: cerrar esta pantalla
  // recuperacion: viene del link del mail "olvidé mi contraseña" → no se pide la actual
  let { email, onVolver, recuperacion = false } = $props()

  let actual = $state('')
  let nueva = $state('')
  let repetir = $state('')
  let mostrar = $state(false)

  let guardando = $state(false)

  // El botón se habilita recién cuando el formulario está completo y es válido
  let valido = $derived(
    (recuperacion || actual.length > 0) && nueva.length >= 8 && nueva === repetir
  )
  let error = $state('')
  let mensaje = $state('')

  async function guardar(e) {
    e.preventDefault()
    error = ''
    mensaje = ''

    if (nueva.length < 8) return (error = 'La nueva contraseña tiene que tener al menos 8 caracteres.')
    if (nueva !== repetir) return (error = 'Las contraseñas nuevas no coinciden.')
    if (!recuperacion && nueva === actual) return (error = 'La nueva contraseña tiene que ser distinta de la actual.')

    guardando = true

    // 1) Verificamos la contraseña actual volviendo a ingresar.
    //    Así, si alguien encuentra la sesión abierta, no puede cambiarla.
    //    (En la recuperación por mail no hace falta: el link ya prueba que es el dueño del mail)
    const verificacion = recuperacion
      ? { error: null }
      : await supabase.auth.signInWithPassword({ email, password: actual })
    if (verificacion.error) {
      error = 'La contraseña actual no es correcta.'
      guardando = false
      return
    }

    // 2) Guardamos la nueva
    const { error: err } = await supabase.auth.updateUser({ password: nueva })
    if (err) {
      error = err.code === 'same_password'
        ? 'La nueva contraseña tiene que ser distinta de la actual.'
        : err.code === 'weak_password'
          ? 'La contraseña es muy débil. Probá con una más larga o con números y símbolos.'
          : 'No se pudo cambiar la contraseña. Probá de nuevo.'
    } else {
      mensaje = recuperacion
        ? 'Listo, ya tenés tu contraseña nueva. Tocá "Continuar" para entrar.'
        : 'Listo, tu contraseña se cambió. La próxima vez ingresá con la nueva.'
      actual = nueva = repetir = ''
    }
    guardando = false
  }
</script>

<div class="row justify-content-center">
  <div class="col-md-7 col-lg-5">
    {#if !recuperacion}
      <button class="btn btn-link text-decoration-none px-0 mb-3" onclick={onVolver}>
        <i class="bi bi-arrow-left me-1"></i>Volver
      </button>
    {/if}

    <div class="card">
      <div class="card-body p-4">
        <h1 class="h4 fw-bold mb-1">
          <i class="bi bi-key me-2 text-primary"></i>{recuperacion ? 'Elegí tu contraseña nueva' : 'Cambiar contraseña'}
        </h1>
        <p class="text-secondary small mb-4">{email}</p>

        <form class="d-grid gap-3" onsubmit={guardar}>
          <!-- Oculto: les dice a los gestores de contraseñas a qué cuenta corresponde la nueva -->
          <input type="email" autocomplete="username" value={email} hidden readonly />
          {#if !recuperacion}
          <div class="form-floating">
            <input id="actual" type={mostrar ? 'text' : 'password'} class="form-control" placeholder="Contraseña actual"
              bind:value={actual} autocomplete="current-password" required />
            <label for="actual">Contraseña actual</label>
          </div>
          {/if}
          <div class="form-floating">
            <input id="nueva" type={mostrar ? 'text' : 'password'} class="form-control" placeholder="Nueva contraseña"
              bind:value={nueva} autocomplete="new-password" minlength="8" required />
            <label for="nueva">Nueva contraseña (mínimo 8 caracteres)</label>
          </div>
          <div class="form-floating">
            <input id="repetir" type={mostrar ? 'text' : 'password'} class="form-control" placeholder="Repetir nueva contraseña"
              bind:value={repetir} autocomplete="new-password" minlength="8" required
              class:is-invalid={repetir && nueva !== repetir} />
            <label for="repetir">Repetir nueva contraseña</label>
          </div>

          <div class="form-check">
            <input id="mostrar" class="form-check-input" type="checkbox" bind:checked={mostrar} />
            <label for="mostrar" class="form-check-label small">Mostrar contraseñas</label>
          </div>

          <button type="submit" class="btn btn-primary btn-lg" disabled={guardando || !valido}>
            {#if guardando}
              <span class="spinner-border spinner-border-sm me-2"></span>Guardando...
            {:else}
              Cambiar contraseña
            {/if}
          </button>
        </form>

        {#if error}
          <div class="alert alert-danger py-2 mt-3 mb-0"><i class="bi bi-exclamation-circle me-1"></i>{error}</div>
        {/if}
        {#if mensaje}
          <div class="alert alert-success py-2 mt-3 mb-0"><i class="bi bi-check2-circle me-1"></i>{mensaje}</div>
          {#if recuperacion}
            <button class="btn btn-outline-primary w-100 mt-3" onclick={onVolver}>Continuar</button>
          {/if}
        {/if}
      </div>
    </div>
  </div>
</div>
