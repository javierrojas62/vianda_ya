import { createBrowserClient } from '@supabase/ssr'

const seguro = location.protocol === 'https:' ? '; Secure' : ''

// token que quedó de cuando la sesión iba en localStorage
Object.keys(localStorage)
  .filter((k) => /^sb-.+-auth-token/.test(k))
  .forEach((k) => localStorage.removeItem(k))

// vienen de .env.local; Vite solo expone las que empiezan con VITE_
export const supabase = createBrowserClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY,
  {
    cookies: {
      getAll() {
        if (!document.cookie) return []
        return document.cookie.split('; ').map((par) => {
          const i = par.indexOf('=')
          return { name: decodeURIComponent(par.slice(0, i)), value: decodeURIComponent(par.slice(i + 1)) }
        })
      },
      // la librería ya trocea la sesión en varias cookies (.0, .1...) si pasa los 4 KB
      setAll(cookies) {
        for (const { name, value, options } of cookies) {
          // sin max-age ni expires: cookie de sesión, se va al cerrar el navegador.
          // maxAge 0 es como la librería pide borrar una cookie (signOut, trozos viejos)
          const borrar = options?.maxAge === 0 ? '; Max-Age=0' : ''
          document.cookie = `${encodeURIComponent(name)}=${encodeURIComponent(value)}; Path=/; SameSite=Lax${seguro}${borrar}`
        }
      }
    }
  }
)
