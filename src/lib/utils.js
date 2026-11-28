// Fecha de hoy en Argentina, formato AAAA-MM-DD (el mismo que usa la base)
export function hoy() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Argentina/San_Juan' })
}

// 5500 -> "$ 5.500,00"
export function pesos(n) {
  return Number(n).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' })
}

// "2026-11-10" -> "10/11/2026"
export function fechaCorta(f) {
  const [a, m, d] = f.split('-')
  return `${d}/${m}/${a}`
}

// timestamp -> "11:53"
export function hora(ts) {
  return new Date(ts).toLocaleTimeString('es-AR', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'America/Argentina/San_Juan'
  })
}

// Hora actual en Argentina -> "10:35:12" (se compara como texto con las horas de la base)
export function horaActual() {
  return new Date().toLocaleTimeString('en-GB', {
    hour12: false,
    timeZone: 'America/Argentina/San_Juan'
  })
}

// "09:00:00" -> "9"  |  "12:30:00" -> "12:30"
export function horaCorta(h) {
  const [hh, mm] = (h ?? '').split(':')
  return mm === '00' ? String(Number(hh)) : `${Number(hh)}:${mm}`
}

// URL pública de una foto guardada en el bucket "platos" (null si no tiene)
export function urlImagen(supabase, ruta) {
  if (!ruta) return null
  return supabase.storage.from('platos').getPublicUrl(ruta).data.publicUrl
}

// Achica una foto en el navegador antes de subirla: máx. 800px y formato WebP.
// Una foto de celular de 4 MB queda en unos 100-200 KB.
export function achicarImagen(archivo, max = 800) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => {
      const escala = Math.min(1, max / Math.max(img.width, img.height))
      const canvas = document.createElement('canvas')
      canvas.width = Math.round(img.width * escala)
      canvas.height = Math.round(img.height * escala)
      canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height)
      URL.revokeObjectURL(img.src)
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo procesar la imagen'))), 'image/webp', 0.8)
    }
    img.onerror = () => reject(new Error('El archivo no es una imagen válida'))
    img.src = URL.createObjectURL(archivo)
  })
}
