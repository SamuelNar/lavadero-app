import { ORS_KEY } from './supabase'
import { mejorOrden } from './calc'
import type { LatLng, Lugar } from './types'

// api.openrouteservice.org se dio de baja en nov-2026; ahora todo vive en api.heigit.org
const ORS = 'https://api.heigit.org/openrouteservice'
const PELIAS = 'https://api.heigit.org/pelias/v1'
const ll2 = (p: LatLng) => [p[1], p[0]] // ORS usa [lng, lat]

async function pedir(url: string, init?: RequestInit) {
  const r = await fetch(url, init)
  const j = await r.json().catch(() => null)
  if (!r.ok) {
    const m = j?.error?.message || j?.error || `Error ${r.status}`
    if (r.status === 429) throw new Error('Se llegó al límite gratis de hoy de OpenRouteService. Mañana vuelve a andar.')
    if (r.status === 403 || r.status === 401) throw new Error('La clave de OpenRouteService no es válida.')
    throw new Error(typeof m === 'string' ? m : JSON.stringify(m))
  }
  return j
}
const post = (path: string, body: unknown) =>
  pedir(ORS + path, { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: ORS_KEY }, body: JSON.stringify(body) })

interface Feature { geometry: { coordinates: [number, number] }; properties: { label?: string; name?: string } }
const aLugar = (f: Feature): Lugar => ({
  nombre: f.properties.name || f.properties.label || 'Sin nombre',
  direccion: f.properties.label || f.properties.name || '',
  lat: f.geometry.coordinates[1],
  lng: f.geometry.coordinates[0],
})

/** Sugerencias de direcciones en Argentina, priorizando cerca de un punto. */
export async function autocompletar(texto: string, cerca?: { lat: number; lng: number }, signal?: AbortSignal): Promise<Lugar[]> {
  const q = new URLSearchParams({ api_key: ORS_KEY, text: texto, 'boundary.country': 'AR', size: '6' })
  if (cerca) { q.set('focus.point.lat', String(cerca.lat)); q.set('focus.point.lon', String(cerca.lng)) }
  const j = await pedir(`${PELIAS}/autocomplete?${q}`, { signal })
  return (j?.features || []).map(aLugar)
}

/** Dirección aproximada de un punto tocado en el mapa. */
export async function direccionDe(lat: number, lng: number): Promise<string> {
  if (!ORS_KEY) return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  try {
    const q = new URLSearchParams({ api_key: ORS_KEY, 'point.lat': String(lat), 'point.lon': String(lng), size: '1' })
    const j = await pedir(`${PELIAS}/reverse?${q}`)
    return j?.features?.[0]?.properties?.label || `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  } catch {
    return `${lat.toFixed(5)}, ${lng.toFixed(5)}`
  }
}

export interface RutaReal {
  orden: number[]   // índices 0..n-1 de las paradas en el orden a visitar
  tramos: number[]  // km de cada tramo; si se vuelve a la base, el último es el regreso
  km: number
  minutos: number
  polyline: string  // polyline codificada (precisión 5)
  ahorro: number
}

/** Km reales por calle entre todos los puntos, mejor orden y recorrido final para dibujar. */
export async function calcularRuta(base: LatLng, paradas: LatLng[], volver: boolean): Promise<RutaReal> {
  const n = paradas.length
  if (!n) throw new Error('No hay paradas')
  if (n > 45) throw new Error('Máximo 45 paradas por día')
  const L = [base, ...paradas]
  const m = await post('/v2/matrix/driving-car', { locations: L.map(ll2), metrics: ['distance'], units: 'km' })
  const D: number[][] = (m.distances as (number | null)[][]).map((row) => row.map((v) => (v == null ? 1e9 : v)))
  const t = mejorOrden(D, n, volver)
  const seq = t.orden.map((j) => paradas[j - 1])
  const coords = [base, ...seq, ...(volver ? [base] : [])].map(ll2)
  // km de cada tramo según la matriz (distancias por calle)
  const idx = [0, ...t.orden, ...(volver ? [0] : [])]
  const tramos = idx.slice(1).map((j, k) => D[idx[k]][j])
  const r = await post('/v2/directions/driving-car', { coordinates: coords, units: 'km', instructions: false })
  const ro = r?.routes?.[0]
  if (!ro) throw new Error('No se encontró un camino entre esos puntos')
  return {
    orden: t.orden.map((j) => j - 1),
    tramos,
    km: ro.summary?.distance || 0,
    minutos: (ro.summary?.duration || 0) / 60,
    polyline: ro.geometry || '',
    ahorro: t.ahorro,
  }
}

/** Decodifica una polyline (formato Google, precisión 5) a [lat, lng][]. */
export function decodificar(str: string): LatLng[] {
  const out: LatLng[] = []
  let i = 0, lat = 0, lng = 0
  while (i < str.length) {
    for (const k of [0, 1]) {
      let shift = 0, result = 0, b: number
      do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5 } while (b >= 0x20)
      const d = result & 1 ? ~(result >> 1) : result >> 1
      if (k === 0) lat += d; else lng += d
    }
    out.push([lat / 1e5, lng / 1e5])
  }
  return out
}
