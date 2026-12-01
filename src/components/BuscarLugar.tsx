import { useEffect, useRef, useState } from 'react'
import { useMapsLibrary } from '@vis.gl/react-google-maps'
import { GOOGLE_KEY } from '../lib/supabase'
import { parseCoords } from '../lib/calc'
import type { Lugar } from '../lib/types'

interface Props {
  onPick: (l: Lugar) => void
  cerca?: { lat: number; lng: number }
  placeholder?: string
}

/** Buscador de direcciones de Google; sin clave, acepta coordenadas o link de Maps. */
export default function BuscarLugar(p: Props) {
  return GOOGLE_KEY ? <BuscarGoogle {...p} /> : <BuscarCoords {...p} />
}

function BuscarGoogle({ onPick, cerca }: Props) {
  const places = useMapsLibrary('places')
  const box = useRef<HTMLDivElement>(null)
  const pick = useRef(onPick)
  pick.current = onPick
  const [err, setErr] = useState('')

  useEffect(() => {
    if (!places || !box.current) return
    const opts: google.maps.places.PlaceAutocompleteElementOptions = { includedRegionCodes: ['ar'] }
    if (cerca) opts.locationBias = { center: cerca, radius: 30000 }
    const el = new places.PlaceAutocompleteElement(opts)
    box.current.replaceChildren(el)
    const onSelect = async (e: Event) => {
      try {
        const pred = (e as unknown as { placePrediction?: google.maps.places.PlacePrediction }).placePrediction
        if (!pred) return
        const place = pred.toPlace()
        await place.fetchFields({ fields: ['displayName', 'formattedAddress', 'location'] })
        if (!place.location) return
        pick.current({
          nombre: place.displayName || place.formattedAddress || 'Sin nombre',
          direccion: place.formattedAddress || '',
          lat: place.location.lat(),
          lng: place.location.lng(),
        })
        setErr('')
      } catch (er) {
        setErr('Error de Google: ' + (er as Error).message)
      }
    }
    el.addEventListener('gmp-select', onSelect)
    return () => el.removeEventListener('gmp-select', onSelect)
  }, [places, cerca?.lat, cerca?.lng])

  return (
    <div>
      <div ref={box}><input className="inp" disabled placeholder="Cargando buscador…" /></div>
      {err && <p className="err mt-1">{err}</p>}
    </div>
  )
}

function BuscarCoords({ onPick, placeholder }: Props) {
  const [t, setT] = useState('')
  const [err, setErr] = useState('')
  function ok() {
    const c = parseCoords(t)
    if (!c) { setErr('No encuentro coordenadas. Copialas de Google Maps, ej: -33.1232, -64.3493'); return }
    onPick({ nombre: '', direccion: `${c[0]}, ${c[1]}`, lat: c[0], lng: c[1] })
    setT(''); setErr('')
  }
  return (
    <div>
      <div className="flex gap-2">
        <input className="inp" value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && ok()}
          placeholder={placeholder || 'Coordenadas o link de Google Maps'} />
        <button type="button" className="btn" onClick={ok}>Usar</button>
      </div>
      <p className="nota mt-1">Sin clave de Google: en Maps mantené apretado el lugar y copiá los números.</p>
      {err && <p className="err mt-1">{err}</p>}
    </div>
  )
}
