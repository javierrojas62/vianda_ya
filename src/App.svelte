<script>
  import { supabase } from './lib/supabase.js'
  import Auth from './lib/Auth.svelte'
  import EstadoConexion from './lib/EstadoConexion.svelte'
  import Intro from './lib/Intro.svelte'
  import CuentaPendiente from './lib/componentes/CuentaPendiente.svelte'

  // carga diferida: ??= guarda la promesa y el archivo no se vuelve a pedir
  let pantallas = {}
  const cargarPantalla = {
    local: () => (pantallas.local ??= import('./lib/Local.svelte')),
    cliente: () => (pantallas.cliente ??= import('./lib/Cliente.svelte')),
    clave: () => (pantallas.clave ??= import('./lib/CambiarClave.svelte'))
  }
  import { vigilarInactividad, olvidarActividad } from './lib/inactividad.js'

  // tiempo sin actividad hasta cerrar la sesión
  const LIMITE_LOCAL = 8 * 60 * 60 * 1000
  const LIMITE_CLIENTE = 5 * 60 * 1000

  let session = $state(null)
  let perfil = $state(null)
  let cargando = $state(true)
  let avisoSesion = $state('')
  let vista = $state('inicio') // 'inicio' | 'clave' | 'recuperar'

  // el tema inicial ya lo pone index.html, acá solo se cambia
  let tema = $state(document.documentElement.getAttribute('data-bs-theme') ?? 'dark')

  function cambiarTema() {
    tema = tema === 'dark' ? 'light' : 'dark'
    document.documentElement.setAttribute('data-bs-theme', tema)
    localStorage.setItem('vy_tema', tema)
  }

  async function cargarPerfil(userId) {
    const { data } = await supabase
      .from('perfiles')
      .select('*')
      .eq('id', userId)
      .single()
    perfil = data
    cargando = false
  }

  // WhatsApp del local para el botón de "pedir el alta" (solo dígitos, como en Cliente.svelte)
  let whatsappLocal = $state('')
  $effect(() => {
    if (!perfil || perfil.aprobado) return
    supabase.from('ajustes').select('whatsapp').eq('id', 1).single()
      .then(({ data }) => (whatsappLocal = (data?.whatsapp ?? '').replace(/\D/g, '')))
  })

  $effect(() => {
    const { data } = supabase.auth.onAuthStateChange((evento, s) => {
      session = s
      if (evento === 'PASSWORD_RECOVERY') {
        olvidarActividad()
        vista = 'recuperar'
      }
      if (s) {
        // Supabase pide no consultar la base directo dentro de este callback, por eso el setTimeout
        setTimeout(() => cargarPerfil(s.user.id), 0)
      } else {
        perfil = null
        cargando = false
      }
    })
    return () => data.subscription.unsubscribe()
  })

  // link de recuperación con token_hash: con PKCE el ?code= solo anda en el navegador que lo pidió
  $effect(() => {
    const params = new URLSearchParams(location.search)
    const tokenHash = params.get('token_hash')
    if (!tokenHash || params.get('type') !== 'recovery') return
    history.replaceState(null, '', location.pathname)
    supabase.auth.verifyOtp({ token_hash: tokenHash, type: 'recovery' }).then(({ error }) => {
      if (error) avisoSesion = 'El link para cambiar la contraseña venció o ya se usó. Pedí uno nuevo.'
    })
  })

  $effect(() => {
    if (!session || !perfil) return
    const limite = perfil.rol === 'local' ? LIMITE_LOCAL : LIMITE_CLIENTE
    return vigilarInactividad(limite, () =>
      salir('Tu sesión se cerró por inactividad. Volvé a ingresar.')
    )
  })

  // #contrasena tiene su entrada en el historial: el Atrás del navegador vuelve a la app en vez de salir
  function abrirClave() {
    vista = 'clave'
    history.pushState({ vy: 'clave' }, '', '#contrasena')
  }
  function cerrarClave() {
    if (history.state?.vy === 'clave') history.back() // dispara popstate → vista inicio
    else vista = 'inicio'
  }
  $effect(() => {
    // si recargó en #contrasena lo limpiamos (sin tocar el #access_token de Supabase)
    if (location.hash === '#contrasena') history.replaceState(null, '', location.pathname)
    const alVolver = () => {
      if (vista === 'clave' && history.state?.vy !== 'clave') vista = 'inicio'
    }
    window.addEventListener('popstate', alVolver)
    return () => window.removeEventListener('popstate', alVolver)
  })

  async function salir(aviso = '') {
    avisoSesion = aviso
    vista = 'inicio'
    olvidarActividad()
    await supabase.auth.signOut()
  }
</script>

{#snippet cargandoPantalla()}
  <div class="text-center py-5"><div class="spinner-border text-primary" role="status"></div></div>
{/snippet}

<a class="visually-hidden-focusable position-absolute top-0 start-0 m-2 btn btn-primary btn-sm z-3" href="#contenido">
  Saltar al contenido
</a>

<nav class="navbar bg-surface shadow-sm sticky-top">
  <div class="container">
    <span class="navbar-brand fw-bold d-flex align-items-center gap-2 mb-0">
      <img class="logo-icon" src="/logo.svg" alt="" width="38" height="38" />
      ViandaYa
      <EstadoConexion />
    </span>

    <div class="d-flex align-items-center gap-2 gap-sm-3">
      <button
        class="btn btn-sm btn-outline-secondary border-0 fs-5 lh-1"
        onclick={cambiarTema}
        title={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
        aria-label={tema === 'dark' ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
      >
        <i class="bi" class:bi-sun-fill={tema === 'dark'} class:bi-moon-stars-fill={tema !== 'dark'}></i>
      </button>

    {#if session}
        <span class="d-none d-sm-inline text-secondary">
          <i class="bi bi-person-circle me-1"></i>{perfil?.nombre || session.user.email}
        </span>
        {#if perfil?.rol === 'local'}
          <span class="badge rounded-pill bg-primary-subtle text-primary-emphasis">Local</span>
        {/if}
        <button
          class="btn btn-sm btn-outline-secondary border-0 fs-5 lh-1"
          class:active={vista === 'clave'}
          onclick={() => (vista === 'clave' ? cerrarClave() : abrirClave())}
          title="Cambiar contraseña"
          aria-label="Cambiar contraseña"
        >
          <i class="bi bi-key"></i>
        </button>
        <button class="btn btn-outline-secondary btn-sm" onclick={() => salir()}>
          <i class="bi bi-box-arrow-right me-1"></i>Salir
        </button>
    {/if}
    </div>
  </div>
</nav>

<main class="container py-4 py-md-5" id="contenido" tabindex="-1">
  {#if cargando}
    <div class="text-center py-5">
      <div class="spinner-border text-primary" role="status"></div>
    </div>
  {:else if !session}
    {#if avisoSesion}
      <div class="alert alert-warning mx-auto d-flex align-items-center gap-2" style="max-width: 480px">
        <i class="bi bi-clock-history"></i>{avisoSesion}
      </div>
    {/if}
    <Auth />
  {:else if vista === 'clave' || vista === 'recuperar'}
    {#await cargarPantalla.clave()}
      {@render cargandoPantalla()}
    {:then { default: CambiarClave }}
      <CambiarClave
        email={session.user.email}
        recuperacion={vista === 'recuperar'}
        onVolver={() => (vista === 'clave' ? cerrarClave() : (vista = 'inicio'))}
      />
    {/await}
  {:else if perfil?.rol === 'local'}
    {#await cargarPantalla.local()}
      {@render cargandoPantalla()}
    {:then { default: Local }}
      <Local />
    {/await}
  {:else if !perfil?.aprobado}
    <CuentaPendiente
      nombre={perfil?.nombre ?? ''}
      apellido={perfil?.apellido}
      email={session.user.email}
      whatsapp={whatsappLocal}
    />
  {:else}
    {#await cargarPantalla.cliente()}
      {@render cargandoPantalla()}
    {:then { default: Cliente }}
      <Cliente {perfil} />
    {/await}
  {/if}
</main>

<Intro />
