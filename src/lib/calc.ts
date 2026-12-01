import type { Config, Lavado, LatLng, Servicio } from './types'

export const money = (n: number | null | undefined) =>
  '$ ' + Math.round(n || 0).toLocaleString('es-AR')
export const kmF = (n: number | null | undefined) => (n || 0).toFixed(1).replace('.', ',') + ' km'
export const horasF = (min: number) => {
  const h = Math.floor(min / 60)
  return `${h} h ${String(Math.round(min % 60)).padStart(2, '0')}`
}

/** Distancia en línea recta (km). */
export function hav(a: LatLng, b: LatLng) {
  const r = Math.PI / 180
  const dl = (b[0] - a[0]) * r
  const dg = (b[1] - a[1]) * r
  const h = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dg / 2) ** 2
  return 12742 * Math.asin(Math.sqrt(h))
}

/**
 * Mejor orden de visita. D es una matriz (n+1)x(n+1) donde el índice 0 es la base.
 * Hasta 8 paradas prueba todas las combinaciones; más, vecino más cercano + 2-opt.
 * Devuelve índices 1..n en orden.
 */
export function mejorOrden(D: number[][], n: number, volver: boolean) {
  const len = (o: number[]) => {
    if (!o.length) return 0
    let s = D[0][o[0]]
    for (let i = 1; i < o.length; i++) s += D[o[i - 1]][o[i]]
    if (volver) s += D[o[o.length - 1]][0]
    return s
  }
  const ids = Array.from({ length: n }, (_, i) => i + 1)
  let best = ids.slice()
  let bl = len(best)
  const cargado = bl
  if (n <= 8) {
    const a = ids.slice()
    const perm = (k: number) => {
      if (k === a.length) {
        const l = len(a)
        if (l < bl - 1e-9) { bl = l; best = a.slice() }
        return
      }
      for (let i = k; i < a.length; i++) {
        ;[a[k], a[i]] = [a[i], a[k]]
        perm(k + 1)
        ;[a[k], a[i]] = [a[i], a[k]]
      }
    }
    perm(0)
  } else {
    let cur = 0
    const left = new Set(ids)
    let o: number[] = []
    while (left.size) {
      let b = -1, bd = Infinity
      for (const j of left) if (D[cur][j] < bd) { bd = D[cur][j]; b = j }
      o.push(b); left.delete(b); cur = b
    }
    let ol = len(o), imp = true
    while (imp) {
      imp = false
      for (let i = 0; i < n - 1; i++)
        for (let k = i + 1; k < n; k++) {
          const c = o.slice(0, i).concat(o.slice(i, k + 1).reverse(), o.slice(k + 1))
          const l = len(c)
          if (l < ol - 1e-9) { o = c; ol = l; imp = true }
        }
    }
    if (ol < bl) { best = o; bl = ol }
  }
  return { orden: best, km: bl, ahorro: Math.max(0, cargado - bl) }
}

/** Huella de las paradas: si cambia, la ruta calculada ya no vale. */
export function firmaRuta(cfg: Config, volver: boolean, lavados: Lavado[]) {
  const activos = lavados.filter((l) => l.estado !== 'cancelado').map((l) => `${l.id}:${l.lat.toFixed(6)},${l.lng.toFixed(6)}`).sort()
  return JSON.stringify([cfg.base_lat.toFixed(6), cfg.base_lng.toFixed(6), volver, activos])
}

/** Recorrido estimado (línea recta × 1,3) para cuando no hay ruta de Google. */
export function rutaEstimada(cfg: Config, volver: boolean, lavados: Lavado[]) {
  const base: LatLng = [cfg.base_lat, cfg.base_lng]
  const L: LatLng[] = [base, ...lavados.map((l) => [l.lat, l.lng] as LatLng)]
  const D = L.map((a) => L.map((b) => hav(a, b) * 1.3))
  const t = mejorOrden(D, lavados.length, volver)
  const tramos: number[] = []
  let prev = 0
  for (const j of t.orden) { tramos.push(D[prev][j]); prev = j }
  const regreso = volver && lavados.length ? D[prev][0] : 0
  return {
    orden: t.orden.map((j) => lavados[j - 1].id),
    tramos,
    regreso,
    km: t.km,
    minutos: (t.km / 25) * 60,
  }
}

export interface Precio {
  lavado: Lavado
  servicio: Servicio | undefined
  costo_producto: number
  parte_fijos: number
  parte_traslado: number
  ganancia: number
  precio: number
}

export const costoKm = (c: Config) => (c.consumo > 0 ? c.nafta / c.consumo : 0) + Number(c.desgaste || 0)
export const fijoDia = (c: Config) => (Number(c.fijos || 0) + Number(c.mantenimiento || 0)) / Math.max(1, c.dias_mes)

/**
 * Precio de cada parada = productos + ganancia deseada + parte de los fijos del día
 * (por lavado) + parte del traslado (por parada), redondeado para arriba.
 */
export function calcularPrecios(c: Config, servicios: Servicio[], activos: Lavado[], km: number) {
  const porId = new Map(servicios.map((s) => [s.id, s]))
  const cKm = costoKm(c)
  const fDia = fijoDia(c)
  const traslado = km * cKm
  const lavadosTot = activos.reduce((a, l) => a + Math.max(1, l.cantidad), 0)
  const fijoPorLavado = lavadosTot ? fDia / lavadosTot : 0
  const rd = Math.max(1, Number(c.redondeo || 1))
  const precios: Precio[] = activos.map((l) => {
    const s = l.servicio_id ? porId.get(l.servicio_id) : undefined
    const q = Math.max(1, l.cantidad)
    const prod = Number(s?.costo_producto || 0) * q
    const fj = fijoPorLavado * q
    const tr = activos.length ? traslado / activos.length : 0
    const costo = prod + fj + tr
    const precio = Math.ceil((costo + Number(s?.ganancia || 0) * q) / rd) * rd
    return { lavado: l, servicio: s, costo_producto: prod, parte_fijos: fj, parte_traslado: tr, ganancia: precio - costo, precio }
  })
  const total = precios.reduce((a, p) => a + p.precio, 0)
  const ganancia = precios.reduce((a, p) => a + p.ganancia, 0)
  const minutosServicio = precios.reduce((a, p) => a + Number(p.servicio?.minutos || 0) * Math.max(1, p.lavado.cantidad), 0)
  return { precios, total, ganancia, costoKm: cKm, fijoDia: fDia, traslado, lavadosTot, minutosServicio }
}

/** Lee "-33.12, -64.34" o un link largo de Google Maps. */
export function parseCoords(t: string): LatLng | null {
  const m = String(t || '').match(/(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/)
  if (!m) return null
  const a = +m[1], b = +m[2]
  return Math.abs(a) <= 90 && Math.abs(b) <= 180 ? [a, b] : null
}

export function linkNavegacion(puntos: LatLng[]) {
  return 'https://www.google.com/maps/dir/' + puntos.map((p) => p[0] + ',' + p[1]).join('/')
}

/** Link de WhatsApp para un celular argentino ("358 412-3456" → 5493584123456). */
export function linkWhatsapp(tel: string) {
  let d = tel.replace(/\D/g, '')
  if (d.startsWith('0')) d = d.slice(1)
  if (!d.startsWith('54')) d = '549' + d
  return 'https://wa.me/' + d
}
