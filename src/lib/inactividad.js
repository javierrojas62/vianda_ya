// la sesión de Supabase nunca vence sola; la última actividad va en localStorage, que comparten todas las pestañas

const CLAVE = 'vy_ultima_actividad'
const EVENTOS = ['click', 'keydown', 'touchstart', 'scroll', 'mousemove']

export function vigilarInactividad(limiteMs, alVencer) {
  let vencio = false
  let ultimoGuardado = 0

  if (!localStorage.getItem(CLAVE)) localStorage.setItem(CLAVE, Date.now())

  function controlar() {
    if (vencio) return
    if (Date.now() - Number(localStorage.getItem(CLAVE)) > limiteMs) {
      vencio = true
      alVencer()
    }
  }

  function registrar() {
    const ahora = Date.now()
    if (ahora - ultimoGuardado < 5000) return // el scroll dispara muchísimo, no hace falta escribir cada vez
    ultimoGuardado = ahora
    localStorage.setItem(CLAVE, ahora)
  }

  // los navegadores frenan los timers en segundo plano, al volver se controla enseguida
  function alVolver() {
    if (document.visibilityState === 'visible') controlar()
  }

  controlar() // por si vuelve después de horas con la sesión guardada
  if (vencio) return () => {}

  EVENTOS.forEach((e) => window.addEventListener(e, registrar, { passive: true }))
  document.addEventListener('visibilitychange', alVolver)
  const intervalo = setInterval(controlar, 10_000)

  return () => {
    EVENTOS.forEach((e) => window.removeEventListener(e, registrar))
    document.removeEventListener('visibilitychange', alVolver)
    clearInterval(intervalo)
  }
}

export function olvidarActividad() {
  localStorage.removeItem(CLAVE)
}
