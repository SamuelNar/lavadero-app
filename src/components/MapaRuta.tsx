import { useEffect } from 'react'
import { AdvancedMarker, Map, Polyline, useMap } from '@vis.gl/react-google-maps'
import { GOOGLE_KEY } from '../lib/supabase'

interface Punto { lat: number; lng: number; label: string; titulo: string }
interface Props { base: Punto; puntos: Punto[]; polyline?: string | null }

export default function MapaRuta(p: Props) {
  if (!GOOGLE_KEY)
    return (
      <div className="h-full min-h-[360px] rounded-2xl border border-linea bg-espuma grid place-items-center p-6 text-center nota">
        El mapa aparece cuando se carga la clave de Google Maps.
      </div>
    )
  return (
    <div className="h-full min-h-[360px] md:min-h-[460px] rounded-2xl overflow-hidden border border-linea">
      <Map defaultCenter={{ lat: p.base.lat, lng: p.base.lng }} defaultZoom={13} mapId="DEMO_MAP_ID"
        gestureHandling="greedy" disableDefaultUI zoomControl style={{ width: '100%', height: '100%' }}>
        <Marcador p={p.base} base />
        {p.puntos.map((x) => <Marcador key={x.label + x.lat} p={x} />)}
        {p.polyline && <Polyline encodedPath={p.polyline} strokeColor="#0a84c6" strokeWeight={5} strokeOpacity={0.85} />}
        <Encuadre puntos={[p.base, ...p.puntos]} />
      </Map>
    </div>
  )
}

function Marcador({ p, base }: { p: Punto; base?: boolean }) {
  return (
    <AdvancedMarker position={{ lat: p.lat, lng: p.lng }} title={p.titulo}>
      <div className={`grid place-items-center w-8 h-8 text-white font-bold text-sm shadow ${base ? 'bg-tinta rounded-md' : 'bg-agua rounded-full border-2 border-white'}`}>
        {p.label}
      </div>
    </AdvancedMarker>
  )
}

function Encuadre({ puntos }: { puntos: Punto[] }) {
  const map = useMap()
  const clave = puntos.map((p) => p.lat.toFixed(5) + p.lng.toFixed(5)).join('|')
  useEffect(() => {
    if (!map || !puntos.length) return
    if (puntos.length === 1) { map.setCenter(puntos[0]); map.setZoom(13); return }
    const b = new google.maps.LatLngBounds()
    puntos.forEach((p) => b.extend(p))
    map.fitBounds(b, 60)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map, clave])
  return null
}
