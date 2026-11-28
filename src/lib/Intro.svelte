<script>
  import { fade } from 'svelte/transition'

  // Pantalla de bienvenida con el logo animado.
  // - Efecto principal: "Liquid Glass Logo" de ReactDrops (WebGL2). Una gota de vidrio
  //   se forma, refracta el logo y termina mostrando "ViandaYa". Usamos solo su motor
  //   (TypeScript puro), sin React. Se descarga solo cuando la intro se muestra
  //   (una vez por sesión): el resto de las veces no pesa nada.
  // - Si el navegador no soporta WebGL2, se muestra una animación CSS más simple.
  // Se ve una vez por sesión del navegador; tocar la pantalla la saltea.
  // Si el usuario pidió "reducir movimiento" en su sistema, no se muestra.
  const yaSeVio = sessionStorage.getItem('vy_intro') === '1'
  const sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)').matches

  let visible = $state(!yaSeVio && !sinMovimiento)

  // ¿El equipo puede con el efecto de vidrio? Si el navegador dibuja sin placa de video
  // (por software), el efecto se calcula en el procesador y traba el celular varios segundos.
  // En ese caso, o con ahorro de datos o poca memoria, usamos la animación CSS liviana.
  function equipoAptoParaVidrio() {
    if (navigator.connection?.saveData) return false
    if ((navigator.deviceMemory ?? 8) < 4) return false
    try {
      const gl = document.createElement('canvas').getContext('webgl2')
      if (!gl) return false
      const info = gl.getExtension('WEBGL_debug_renderer_info')
      const placa = info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : ''
      gl.getExtension('WEBGL_lose_context')?.loseContext() // libera este contexto de prueba
      return !/swiftshader|llvmpipe|softpipe|software|basic render/i.test(placa)
    } catch {
      return false
    }
  }
  let modo = $state('vidrio') // 'vidrio' | 'css'
  let listo = $state(false) // el canvas se muestra recién cuando el efecto cargó
  let canvas = $state(null)

  // Colores según el tema actual (oscuro por defecto)
  const oscuro = document.documentElement.getAttribute('data-bs-theme') !== 'light'
  const colores = oscuro
    ? { background: '#17120f', textColor: '#ece4dc', theme: 'dark' }
    : { background: '#fdf8f3', textColor: '#2b2420', theme: 'light' }

  $effect(() => {
    if (!visible) return
    sessionStorage.setItem('vy_intro', '1')

    let motor = null
    let t = null
    let cancelado = false
    const cerrarEn = (ms) => (t = setTimeout(() => (visible = false), ms))
    const usarCss = () => {
      modo = 'css'
      cerrarEn(2000) // la animación CSS dura ~2 s
    }

    if (!equipoAptoParaVidrio()) {
      usarCss() // ni siquiera se descarga el motor
      return () => clearTimeout(t)
    }

    import('./liquid-glass/liquid-glass-logo-renderer.ts')
      .then((lg) => {
        if (cancelado) return
        try {
          motor = canvas && lg.createLiquidGlassLogoRenderer(
            canvas,
            lg.normalizeLiquidGlassLogo({
            ...lg.liquidGlassLogoDefaults,
            ...colores,
            logo: '/logo-silueta.svg',
            logoColor: '#ffffff', // la cazuela en blanco...
            tileColor: '#e8590c', // ...sobre el cuadrado naranja de la marca
            ending: 'wordmark', // termina mostrando logo + nombre
            mark: 'logo',
            text: 'ViandaYa',
            fontFamily: "'Nunito', system-ui, sans-serif",
            fontWeight: 800,
            fontStretch: 'normal',
            fontSize: 72,
            loop: false,
            // en celulares, menos resolución: casi no se nota y es mucho más liviano
            maxDpr: window.innerWidth < 768 ? 1.5 : 2
          }),
          () => (listo = true)
          )
        } catch {
          motor = null
        }
        if (motor) cerrarEn(lg.liquidGlassLogoDuration * 1000 + 600) // 3,3 s del efecto + pausa para leer el nombre
        else usarCss() // sin WebGL2
      })
      .catch(() => !cancelado && usarCss()) // no se pudo descargar el efecto

    return () => {
      cancelado = true
      clearTimeout(t)
      motor?.dispose() // libera la memoria de WebGL
    }
  })
</script>

{#if visible}
  <!-- Tocar la pantalla la saltea -->
  <div
    class="intro"
    style:background={colores.background}
    out:fade={{ duration: 500 }}
    onclick={() => (visible = false)}
    role="presentation"
  >
    {#if modo === 'vidrio'}
      <canvas bind:this={canvas} class="vidrio" class:listo aria-label="ViandaYa"></canvas>
    {:else}
      <!-- Respaldo sin WebGL2 -->
      <svg class="logo" viewBox="0 0 512 512" aria-hidden="true">
        <rect class="fondo" width="512" height="512" rx="112" fill="#e8590c" />
        <g transform="translate(64 56) scale(0.375)">
          <g fill="none" stroke="#ffffff" stroke-width="64" stroke-linecap="round">
            <path class="vapor v1" d="M372 372 C312 312 432 262 372 192" pathLength="1" />
            <path class="vapor v2" d="M512 372 C446 300 578 246 512 150" pathLength="1" />
            <path class="vapor v3" d="M652 372 C592 312 712 262 652 192" pathLength="1" />
          </g>
          <g class="cazuela" fill="#ffffff">
            <rect x="112" y="440" width="800" height="92" rx="46" />
            <path d="M168 560 H856 C856 742 706 858 512 858 C318 858 168 742 168 560 Z" />
            <rect x="352" y="846" width="320" height="62" rx="31" />
          </g>
        </g>
      </svg>
      <div class="marca" style:color={colores.textColor}>Vianda<span>Ya</span></div>
    {/if}
  </div>
{/if}

<style>
  .intro {
    position: fixed;
    inset: 0;
    z-index: 3000;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1.25rem;
    cursor: pointer;
  }

  /* ---------- Efecto de vidrio ---------- */
  .vidrio {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    opacity: 0;
    transition: opacity 0.3s;
  }
  .vidrio.listo { opacity: 1; }

  /* ---------- Respaldo CSS ---------- */
  .logo {
    width: 128px;
    height: 128px;
    filter: drop-shadow(0 10px 24px rgba(232, 89, 12, 0.35));
  }
  .fondo {
    transform-origin: center;
    animation: aparecer 0.55s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  .cazuela {
    animation: caer 0.5s 0.25s cubic-bezier(0.34, 1.56, 0.64, 1) both;
  }
  .vapor {
    stroke-dasharray: 1;
    stroke-dashoffset: 1;
    animation:
      dibujar 0.6s ease-out forwards,
      flotar 1.6s ease-in-out infinite alternate;
  }
  .v1 { animation-delay: 0.7s, 1.3s; }
  .v2 { animation-delay: 0.85s, 1.45s; }
  .v3 { animation-delay: 1s, 1.6s; }

  .marca {
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    animation: subir 0.5s 0.9s ease-out both;
  }
  .marca span { color: #e8590c; }

  @keyframes aparecer {
    from { transform: scale(0.3); opacity: 0; }
    to { transform: scale(1); opacity: 1; }
  }
  @keyframes caer {
    from { transform: translateY(-60px); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }
  @keyframes dibujar {
    to { stroke-dashoffset: 0; }
  }
  @keyframes flotar {
    from { transform: translateY(0); }
    to { transform: translateY(-10px); }
  }
  @keyframes subir {
    from { transform: translateY(12px); opacity: 0; }
    to { transform: translateY(0); opacity: 1; }
  }
</style>
