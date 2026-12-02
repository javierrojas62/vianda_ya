<script>
  import { supabase } from './supabase.js'
  import { olvidarActividad } from './inactividad.js'

  let modo = $state('login') // 'login', 'registro' o 'recuperar'

  let email = $state('')
  let password = $state('')
  let nombre = $state('')
  let apellido = $state('')
  let telefono = $state('')
  let direccion = $state('')

  let enviando = $state(false)
  let error = $state('')
  let mensaje = $state('')

  async function enviar(e) {
    e.preventDefault()
    error = ''
    mensaje = ''
    enviando = true

    if (modo === 'recuperar') {
      const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: window.location.origin
      })
      // mismo mensaje exista o no la cuenta, no hay que revelar qué mails están registrados
      if (err?.status === 429) error = 'Pediste demasiados mails seguidos. Esperá unos minutos y probá de nuevo.'
      else if (err) error = 'No se pudo enviar el mail. Probá de nuevo en un rato.'
      else mensaje = 'Si ese mail tiene una cuenta, te llegará un link para elegir una contraseña nueva. Revisá también el correo no deseado.'
    } else if (modo === 'login') {
      const { error: err } = await supabase.auth.signInWithPassword({ email, password })
      if (err) error = 'Mail o contraseña incorrectos'
      // la cookie de sesión muere al cerrar el navegador, pero la última actividad sigue en localStorage
      else olvidarActividad()
    } else {
      const { data, error: err } = await supabase.auth.signUp({
        email,
        password,
        // estos datos los toma el trigger para crear el perfil
        options: { data: { nombre, apellido, telefono, direccion } }
      })
      if (err) error = err.message
      else if (!data.session)
        mensaje = 'Te enviamos un mail para confirmar la cuenta.\nCuando lo confirmes e ingreses, vas a poder pedir el alta por WhatsApp desde la app.'
    }

    enviando = false
  }

  function cambiarA(nuevoModo) {
    modo = nuevoModo
    error = ''
    mensaje = ''
  }
</script>

<div class="row justify-content-center">
  <div class="col-lg-10 col-xl-9">
    <div class="card overflow-hidden">
      <div class="row g-0">
        <!-- lado de presentación, en celular no se ve -->
        <div class="col-md-5 d-none d-md-flex flex-column justify-content-center p-5 text-white hero">
          <i class="bi bi-basket2-fill display-3 mb-3"></i>
          <h2 class="fw-bold">Tu vianda de todos los días</h2>
          <p class="opacity-75 mb-4">Mirá el menú del día y pedí en dos clics. Sin llamadas ni mensajes.</p>
          <ul class="list-unstyled d-grid gap-2 mb-0">
            <li><i class="bi bi-check-circle-fill me-2"></i>Menú nuevo cada día</li>
            <li><i class="bi bi-check-circle-fill me-2"></i>Cambiá la cantidad cuando quieras</li>
            <li><i class="bi bi-check-circle-fill me-2"></i>Tu pedido queda guardado al instante</li>
          </ul>
        </div>

        <!-- formulario -->
        <div class="col-md-7 p-4 p-md-5">
          <ul class="nav nav-pills nav-fill mb-4 bg-body-tertiary rounded-pill p-1">
            <li class="nav-item">
              <button class="nav-link rounded-pill" class:active={modo === 'login'} onclick={() => cambiarA('login')}>
                Ingresar
              </button>
            </li>
            <li class="nav-item">
              <button class="nav-link rounded-pill" class:active={modo === 'registro'} onclick={() => cambiarA('registro')}>
                Crear cuenta
              </button>
            </li>
          </ul>

          <form class="d-grid gap-3" onsubmit={enviar}>
            {#if modo === 'registro'}
              <div class="row g-3">
                <div class="col-sm-6">
                  <div class="form-floating">
                    <input id="nombre" class="form-control" placeholder="Nombre" bind:value={nombre} required />
                    <label for="nombre">Nombre</label>
                  </div>
                </div>
                <div class="col-sm-6">
                  <div class="form-floating">
                    <input id="apellido" class="form-control" placeholder="Apellido" bind:value={apellido} required />
                    <label for="apellido">Apellido</label>
                  </div>
                </div>
              </div>
              <div class="form-floating">
                <input id="telefono" type="tel" class="form-control" placeholder="Teléfono" bind:value={telefono} required />
                <label for="telefono">Teléfono</label>
              </div>
              <div class="form-floating">
                <input id="direccion" class="form-control" placeholder="Dirección" bind:value={direccion} required />
                <label for="direccion">Dirección de entrega</label>
              </div>
            {/if}

            <div class="form-floating">
              <input id="email" type="email" class="form-control" placeholder="Mail" bind:value={email} required />
              <label for="email">Mail</label>
            </div>
            {#if modo === 'recuperar'}
              <p class="text-secondary small mb-0 order-first">
                <button type="button" class="btn btn-link p-0 text-decoration-none mb-2 d-block" onclick={() => cambiarA('login')}>
                  <i class="bi bi-arrow-left me-1"></i>Volver
                </button>
                Escribí el mail de tu cuenta y te mandamos un link para elegir una contraseña nueva.
              </p>
            {:else}
              <div class="form-floating">
                <input id="password" type="password" class="form-control" placeholder="Contraseña" bind:value={password} minlength={modo === 'registro' ? 8 : undefined} required />
                <label for="password">Contraseña {modo === 'registro' ? '(mínimo 8 caracteres)' : ''}</label>
              </div>
            {/if}
            {#if modo === 'login'}
              <button type="button" class="btn btn-link btn-sm p-0 text-decoration-none justify-self-end" onclick={() => cambiarA('recuperar')}>
                ¿Olvidaste tu contraseña?
              </button>
            {/if}

            {#if error}
              <div class="alert alert-danger py-2 mb-0"><i class="bi bi-exclamation-circle me-2"></i>{error}</div>
            {/if}
            {#if mensaje}
              <!-- pre-line: el \n del mensaje del registro pasa a ser un salto de línea -->
              <div class="alert alert-success py-2 mb-0" style="white-space: pre-line"><i class="bi bi-envelope-check me-2"></i>{mensaje}</div>
            {/if}

            <button type="submit" class="btn btn-primary btn-lg" disabled={enviando}>
              {#if enviando}
                <span class="spinner-border spinner-border-sm me-2"></span>Un momento...
              {:else}
                {modo === 'login' ? 'Ingresar' : modo === 'registro' ? 'Crear mi cuenta' : 'Enviarme el link'}
              {/if}
            </button>
          </form>
        </div>
      </div>
    </div>
  </div>
</div>

<style>
  .justify-self-end { justify-self: end; }
  .hero {
    background: linear-gradient(150deg, #f76707 0%, #c2410c 100%);
  }
</style>
