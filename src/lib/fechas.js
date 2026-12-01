// fechas como texto AAAA-MM-DD, igual que la base; el Date va a las 12 UTC así ningún huso lo corre de día

function aDate(f, sumar = 0) {
  const [a, m, d] = f.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + sumar, 12))
}

export function sumarDias(f, n) {
  return aDate(f, n).toISOString().slice(0, 10)
}

// 0 = domingo, 6 = sábado
export function diaSemana(f) {
  return aDate(f).getUTCDay()
}

export function lunesDe(f) {
  const ds = diaSemana(f)
  return sumarDias(f, ds === 0 ? -6 : 1 - ds)
}

// "2026-11-24" -> "martes"
export function nombreDia(f) {
  return aDate(f).toLocaleDateString('es-AR', { weekday: 'long', timeZone: 'UTC' })
}

// "2026-11-24" -> { corto: "mar 24/11", largo: "martes 24/11" }
// si se pasa hoy y coincide, largo es 'hoy'
export function textoDia(f, hoy = null) {
  const [, m, d] = f.split('-').map(Number)
  const dia = nombreDia(f)
  return {
    corto: `${dia.slice(0, 3)} ${d}/${m}`,
    largo: f === hoy ? 'hoy' : `${dia} ${d}/${m}`
  }
}

// los próximos `cantidad` días de lunes a viernes, empezando por `desde` (incluido)
export function diasHabiles(desde, cantidad) {
  const lista = []
  for (let f = desde; lista.length < cantidad; f = sumarDias(f, 1)) {
    const ds = diaSemana(f)
    if (ds !== 0 && ds !== 6) lista.push(f)
  }
  return lista
}
