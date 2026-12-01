import { GOOGLE_KEY } from './supabase'
import { mejorOrden } from './calc'
import type { LatLng } from './types'

const wp = (p: LatLng) => ({ location: { latLng: { latitude: p[0], longitude: p[1] } } })

async function post(url: string, body: unknown, mask: string) {
  const r = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': GOOGLE_KEY, 'X-Goog-FieldMask': mask },
    body: JSON.stringify(body),
  })
  const j = await r.json().catch(() => null)
  if (!r.ok) throw new Error(j?.error?.message || j?.[0]?.error?.message || `Error ${r.status} de Google`)
  return j
}

export interface RutaGoogle {
  /** índices (0..n-1) de las paradas en el orden a visitar */
  orden: number[]
  /** km de cada tramo; si se vuelve a la base, el último es el regreso */
  tramos: number[]
  km: number
  minutos: number
  polyline: string
  ahorro: number
}

/**
 * Km reales por calle entre todos los puntos (Route Matrix), mejor orden,
 * y después el recorrido final para dibujarlo (Compute Routes).
 */
export async function calcularRutaGoogle(base: LatLng, paradas: LatLng[], volver: boolean): Promise<RutaGoogle> {
  const n = paradas.length
  if (!n) throw new Error('No hay paradas')
  if (n > 24) throw new Error('Máximo 24 paradas por día')
  const L = [base, ...paradas]
  const m = await post(
    'https://routes.googleapis.com/distanceMatrix/v2:computeRouteMatrix',
    {
      origins: L.map((p) => ({ waypoint: wp(p) })),
      destinations: L.map((p) => ({ waypoint: wp(p) })),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
    },
    'originIndex,destinationIndex,distanceMeters,condition',
  )
  const D = L.map(() => L.map(() => 1e9))
  L.forEach((_, i) => (D[i][i] = 0))
  for (const e of Array.isArray(m) ? m : []) {
    if (e.condition === 'ROUTE_EXISTS' || e.distanceMeters != null)
      D[e.originIndex ?? 0][e.destinationIndex ?? 0] = (e.distanceMeters || 0) / 1000
  }
  const t = mejorOrden(D, n, volver)
  const seq = t.orden.map((j) => paradas[j - 1])
  const destino = volver ? base : seq[seq.length - 1]
  const intermedias = volver ? seq : seq.slice(0, -1)
  const r = await post(
    'https://routes.googleapis.com/directions/v2:computeRoutes',
    {
      origin: wp(base),
      destination: wp(destino),
      intermediates: intermedias.map(wp),
      travelMode: 'DRIVE',
      routingPreference: 'TRAFFIC_UNAWARE',
      languageCode: 'es-419',
      units: 'METRIC',
    },
    'routes.distanceMeters,routes.duration,routes.polyline.encodedPolyline,routes.legs.distanceMeters',
  )
  const ro = r?.routes?.[0]
  if (!ro) throw new Error('Google no encontró un camino entre esos puntos')
  return {
    orden: t.orden.map((j) => j - 1),
    tramos: (ro.legs || []).map((l: { distanceMeters?: number }) => (l.distanceMeters || 0) / 1000),
    km: (ro.distanceMeters || 0) / 1000,
    minutos: parseInt(ro.duration || '0') / 60,
    polyline: ro.polyline?.encodedPolyline || '',
    ahorro: t.ahorro,
  }
}
