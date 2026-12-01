import { useEffect, useRef, useState } from 'react'
import { ORS_KEY } from '../lib/supabase'
import { parseCoords } from '../lib/calc'
import { autocompletar, direccionDe } from '../lib/ors'
import type { Lugar } from '../lib/types'
import { ElegirEnMapa } from './MapaRuta'

interface Props {
  onPick: (l: Lugar) => void
  cerca?: { lat: number; lng: number }
}

/**
 * Buscador de direcciones (OpenRouteService). También acepta coordenadas o un link de Google Maps,
 * y "Marcar en el mapa" para tocar el lugar exacto.
 */
export default function BuscarLugar({ onPick, cerca }: Props) {
  const [t, setT] = useState('')
  const [res, setRes] = useState<Lugar[]>([])
  const [err, setErr] = useState('')
  const [buscando, setBuscando] = useState(false)
  const [mapa, setMapa] = useState(false)
  const ctl = useRef<AbortController | null>(null)

  useEffect(() => {
    const texto = t.trim()
    if (!ORS_KEY || texto.length < 3 || parseCoords(texto)) { setRes([]); return }
    const id = window.setTimeout(async () => {
      ctl.current?.abort()
      const c = new AbortController()
      ctl.current = c
      setBuscando(true)
      try { setRes(await autocompletar(texto, cerca, c.signal)); setErr('') }
      catch (e) { if ((e as Error).name !== 'AbortError') setErr((e as Error).message) }
      setBuscando(false)
    }, 400)
    return () => window.clearTimeout(id)
  }, [t, cerca?.lat, cerca?.lng])

  function elegir(l: Lugar) { onPick(l); setT(''); setRes([]); setMapa(false) }

  async function usarCoords() {
    const c = parseCoords(t)
    if (!c) { setErr('Escribí una dirección y elegila de la lista, o pegá coordenadas de Google Maps (ej: -33.1232, -64.3493).'); return }
    elegir({ nombre: '', direccion: await direccionDe(c[0], c[1]), lat: c[0], lng: c[1] })
  }

  return (
    <div className="relative">
      <div className="flex gap-2">
        <input className="inp" value={t} onChange={(e) => setT(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); res[0] ? elegir(res[0]) : usarCoords() } }}
          placeholder={ORS_KEY ? 'Calle y número, barrio o lugar' : 'Coordenadas o link de Google Maps'} />
        {parseCoords(t) && <button type="button" className="btn" onClick={usarCoords}>Usar</button>}
      </div>
      {res.length > 0 && (
        <div className="absolute z-[1000] left-0 right-0 mt-1 bg-white border border-linea rounded-xl shadow-lg overflow-hidden">
          {res.map((l, i) => (
            <button key={i} type="button" className="block w-full text-left px-3 py-2 hover:bg-espuma text-sm border-b border-linea last:border-0" onClick={() => elegir(l)}>
              <b>{l.nombre}</b><small className="block text-gris">{l.direccion}</small>
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap gap-x-3 items-center mt-1">
        {buscando && <span className="nota">Buscando…</span>}
        <button type="button" className="text-agua text-[13px] font-semibold py-1" onClick={() => setMapa(!mapa)}>
          {mapa ? 'Cerrar mapa' : 'No aparece: marcar en el mapa'}
        </button>
      </div>
      {mapa && <MarcarEnMapa inicio={cerca} onOk={elegir} />}
      {err && <p className="err mt-1">{err}</p>}
    </div>
  )
}

function MarcarEnMapa({ inicio, onOk }: { inicio?: { lat: number; lng: number }; onOk: (l: Lugar) => void }) {
  const [p, setP] = useState(inicio || { lat: -33.1232, lng: -64.3493 })
  const [ocupado, setOcupado] = useState(false)
  return (
    <div className="mt-2 space-y-2">
      <p className="nota">Tocá el mapa o arrastrá el pin hasta la casa del cliente.</p>
      <ElegirEnMapa lat={p.lat} lng={p.lng} onChange={(lat, lng) => setP({ lat, lng })} />
      <button type="button" className="btn btn-pri" disabled={ocupado}
        onClick={async () => { setOcupado(true); onOk({ nombre: '', direccion: await direccionDe(p.lat, p.lng), lat: p.lat, lng: p.lng }); setOcupado(false) }}>
        Usar este punto
      </button>
    </div>
  )
}
