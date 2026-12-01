import { useEffect, useMemo } from 'react'
import L from 'leaflet'
import { MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from 'react-leaflet'
import { decodificar } from '../lib/ors'
import type { LatLng } from '../lib/types'

interface Punto { lat: number; lng: number; label: string; titulo: string }

export const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
export const ATRIB = '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'

export function icono(label: string, base?: boolean) {
  return L.divIcon({
    className: '',
    iconSize: [32, 32],
    iconAnchor: [16, 16],
    html: `<div class="pin ${base ? 'pin-base' : ''}">${label}</div>`,
  })
}

/** Mapa del recorrido: base, paradas numeradas y el camino por calle si está calculado. */
export default function MapaRuta({ base, puntos, polyline }: { base: Punto; puntos: Punto[]; polyline?: string | null }) {
  const camino = useMemo(() => (polyline ? decodificar(polyline) : null), [polyline])
  return (
    <div className="h-full min-h-[360px] md:min-h-[460px] rounded-2xl overflow-hidden border border-linea relative z-0">
      <MapContainer center={[base.lat, base.lng]} zoom={13} className="w-full h-full min-h-[360px] md:min-h-[460px]">
        <TileLayer url={TILES} attribution={ATRIB} />
        {camino ? (
          <Polyline positions={camino} pathOptions={{ color: '#0a84c6', weight: 5, opacity: 0.85 }} />
        ) : (
          puntos.length > 0 && <Polyline positions={[[base.lat, base.lng], ...puntos.map((p) => [p.lat, p.lng] as LatLng)]} pathOptions={{ color: '#035e96', weight: 2, dashArray: '6 6' }} />
        )}
        <Marker position={[base.lat, base.lng]} icon={icono('A', true)}><Tooltip>{base.titulo}</Tooltip></Marker>
        {puntos.map((p) => (
          <Marker key={p.label + p.lat + p.lng} position={[p.lat, p.lng]} icon={icono(p.label)}><Tooltip>{p.titulo}</Tooltip></Marker>
        ))}
        <Encuadre puntos={[base, ...puntos]} />
      </MapContainer>
    </div>
  )
}

function Encuadre({ puntos }: { puntos: { lat: number; lng: number }[] }) {
  const map = useMap()
  const clave = puntos.map((p) => p.lat.toFixed(5) + p.lng.toFixed(5)).join('|')
  useEffect(() => {
    if (puntos.length < 2) { map.setView([puntos[0].lat, puntos[0].lng], 13); return }
    map.fitBounds(L.latLngBounds(puntos.map((p) => [p.lat, p.lng] as LatLng)), { padding: [40, 40] })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, clave])
  return null
}

/** Mapa chico para ubicar un punto: tocá el mapa o arrastrá el pin. */
export function ElegirEnMapa({ lat, lng, onChange }: { lat: number; lng: number; onChange: (lat: number, lng: number) => void }) {
  return (
    <div className="h-56 rounded-xl overflow-hidden border border-linea relative z-0">
      <MapContainer center={[lat, lng]} zoom={16} className="w-full h-full">
        <TileLayer url={TILES} attribution={ATRIB} />
        <Marker position={[lat, lng]} icon={icono('●')} draggable
          eventHandlers={{ dragend: (e) => { const p = (e.target as L.Marker).getLatLng(); onChange(p.lat, p.lng) } }} />
        <Toque onChange={onChange} />
        <Seguir lat={lat} lng={lng} />
      </MapContainer>
    </div>
  )
}

function Toque({ onChange }: { onChange: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onChange(e.latlng.lat, e.latlng.lng) })
  return null
}

function Seguir({ lat, lng }: { lat: number; lng: number }) {
  const map = useMap()
  useEffect(() => {
    if (!map.getBounds().pad(-0.2).contains([lat, lng])) map.setView([lat, lng], map.getZoom())
  }, [map, lat, lng])
  return null
}
