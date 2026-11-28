// Cierre de sesión por inactividad.
//
// Supabase guarda la sesión en localStorage y la renueva sola, así que por defecto
// nunca vence. Acá guardamos también la hora de la última actividad del usuario
// (click, tecla, toque, scroll) y, si pasa más tiempo que el límite, avisamos para cerrar sesión.
// Al estar en localStorage, el límite se respeta aunque cierre la pestaña y vuelva más tarde,
// y la actividad en cualquier pestaña abierta cuenta para todas.

const CLAVE = 'vy_ultima_actividad'
const EVENTOS = ['click', 'keydown', 'touchstart', 'scroll', 'mousemove']

export function vigilarInactividad(limiteMs, alVencer) {
  let vencio = false
  let ultimoGuardado = 0

  // Primera vez (recién ingresó): arranca a contar desde ahora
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
    if (ahora - ultimoGuardado < 5000) return // como mucho una escritura cada 5 segundos
    ultimoGuardado = ahora
    localStorage.setItem(CLAVE, ahora)
  }

  // Al volver a la pestaña (o al celular) se controla enseguida,
  // porque los navegadores frenan los temporizadores de las pestañas en segundo plano
  function alVolver() {
    if (document.visibilityState === 'visible') controlar()
  }

  controlar() // por si volvió después de mucho tiempo con la sesión guardada
  if (vencio) return () => {}

  EVENTOS.forEach((e) => window.addEventListener(e, registrar, { passive: true }))
  document.addEventListener('visibilitychange', alVolver)
  const intervalo = setInterval(controlar, 10_000)

  // Limpieza (Svelte la llama al salir o al cambiar de usuario)
  return () => {
    EVENTOS.forEach((e) => window.removeEventListener(e, registrar))
    document.removeEventListener('visibilitychange', alVolver)
    clearInterval(intervalo)
  }
}

// Se llama al cerrar sesión: el próximo ingreso arranca a contar de cero
export function olvidarActividad() {
  localStorage.removeItem(CLAVE)
}
