export type LatLng = [number, number]

export interface Lavadero {
  id: string
  nombre: string
  codigo: string
}

export interface Miembro {
  lavadero_id: string
  user_id: string
  email: string | null
  rol: 'dueño' | 'miembro'
}

export interface Config {
  lavadero_id: string
  nafta: number
  consumo: number
  desgaste: number
  fijos: number
  mantenimiento: number
  dias_mes: number
  redondeo: number
  base_nombre: string
  base_direccion: string | null
  base_lat: number
  base_lng: number
  volver: boolean
}

export interface Servicio {
  id: string
  lavadero_id: string
  nombre: string
  costo_producto: number
  ganancia: number
  minutos: number
  activo: boolean
}

export interface Cliente {
  id: string
  lavadero_id: string
  nombre: string
  telefono: string | null
  direccion: string | null
  lat: number
  lng: number
  notas: string | null
}

export interface Jornada {
  id: string
  lavadero_id: string
  fecha: string
  estado: 'planificada' | 'cerrada'
  volver: boolean
  ruta_firma: string | null
  km: number | null
  minutos_manejo: number | null
  polyline: string | null
  costo_km: number | null
  fijo_dia: number | null
  total: number | null
  ganancia: number | null
}

export type EstadoLavado = 'pendiente' | 'hecho' | 'cancelado'
export type MedioPago = 'efectivo' | 'transferencia'

export interface Lavado {
  id: string
  jornada_id: string
  lavadero_id: string
  cliente_id: string | null
  servicio_id: string | null
  cliente_nombre: string
  servicio_nombre: string | null
  direccion: string | null
  lat: number
  lng: number
  cantidad: number
  orden: number | null
  km_tramo: number | null
  costo_producto: number | null
  parte_fijos: number | null
  parte_traslado: number | null
  ganancia: number | null
  precio: number | null
  estado: EstadoLavado
  pagado: boolean
  medio_pago: MedioPago | null
}

/** Lugar elegido en el buscador o pegado a mano. */
export interface Lugar {
  nombre: string
  direccion: string
  lat: number
  lng: number
}
