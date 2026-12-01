import { createClient } from '@supabase/supabase-js'

export const sb = createClient(
  import.meta.env.VITE_SUPABASE_URL as string,
  import.meta.env.VITE_SUPABASE_KEY as string,
)

/** Clave de OpenRouteService (gratis). Vacía = km estimados y búsqueda por coordenadas. */
export const ORS_KEY = (import.meta.env.VITE_ORS_KEY as string | undefined) || ''

/** Devuelve data o lanza el error de Supabase con un mensaje legible. */
export function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message)
  return res.data as T
}
