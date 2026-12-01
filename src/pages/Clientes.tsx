import { useState } from 'react'
import { sb } from '../lib/supabase'
import { useClientes, useConfig, useInvalidate, useLavadero } from '../lib/data'
import { linkWhatsapp } from '../lib/calc'
import type { Cliente, Lugar } from '../lib/types'
import BuscarLugar from '../components/BuscarLugar'
import { ElegirEnMapa } from '../components/MapaRuta'
import DosToques from '../components/DosToques'

export default function Clientes() {
  const cl = useClientes()
  const cfg = useConfig()
  const [q, setQ] = useState('')
  const [abierto, setAbierto] = useState<string | null>(null)
  const [nuevo, setNuevo] = useState(false)
  const t = q.trim().toLowerCase()
  const lista = (cl.data || []).filter((c) => !t || [c.nombre, c.direccion, c.telefono].some((v) => (v || '').toLowerCase().includes(t)))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-3xl font-extrabold mr-auto">Clientes <span className="text-gris text-xl">{cl.data?.length ?? ''}</span></h1>
        <button className="btn btn-pri" onClick={() => setNuevo(true)}>+ Cliente nuevo</button>
      </div>
      {nuevo && cfg.data && <Editor cerca={{ lat: cfg.data.base_lat, lng: cfg.data.base_lng }} onDone={() => setNuevo(false)} />}
      <input className="inp" placeholder="Buscar por nombre, dirección o teléfono" value={q} onChange={(e) => setQ(e.target.value)} />
      {cl.isLoading && <p className="nota">Cargando…</p>}
      {cl.error && <p className="err">{(cl.error as Error).message}</p>}
      <div className="border border-linea rounded-2xl divide-y divide-linea">
        {lista.map((c) => (
          <div key={c.id} className="p-3">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex-1 min-w-[200px]">
                <b>{c.nombre}</b>
                <small className="block text-gris text-[13px]">{c.direccion}{c.telefono ? ' · ' + c.telefono : ''}</small>
                {c.notas && <small className="block text-[13px]">{c.notas}</small>}
              </div>
              {c.telefono && <a className="btn btn-sm" href={linkWhatsapp(c.telefono)} target="_blank" rel="noopener">WhatsApp</a>}
              {c.telefono && <a className="btn btn-sm" href={'tel:' + c.telefono.replace(/\s/g, '')}>Llamar</a>}
              <button className="btn btn-sm" onClick={() => setAbierto(abierto === c.id ? null : c.id)}>{abierto === c.id ? 'Cerrar' : 'Editar'}</button>
            </div>
            {abierto === c.id && cfg.data && <Editor cliente={c} cerca={{ lat: cfg.data.base_lat, lng: cfg.data.base_lng }} onDone={() => setAbierto(null)} />}
          </div>
        ))}
        {!cl.isLoading && !lista.length && <p className="nota p-4">{t ? 'Sin coincidencias.' : 'Todavía no hay clientes. Se guardan solos cuando los agregás en Hoy, o con "Cliente nuevo".'}</p>}
      </div>
    </div>
  )
}

function Editor({ cliente, cerca, onDone }: { cliente?: Cliente; cerca: { lat: number; lng: number }; onDone: () => void }) {
  const { lavadero } = useLavadero()
  const inv = useInvalidate()
  const [f, setF] = useState({ nombre: cliente?.nombre || '', telefono: cliente?.telefono || '', notas: cliente?.notas || '' })
  const [lugar, setLugar] = useState<Lugar | null>(cliente ? { nombre: cliente.nombre, direccion: cliente.direccion || '', lat: cliente.lat, lng: cliente.lng } : null)
  const [cambiarDir, setCambiarDir] = useState(!cliente)
  const [err, setErr] = useState('')

  async function guardar() {
    if (!lugar) { setErr('Elegí la dirección.'); return }
    const row = { nombre: f.nombre.trim() || lugar.nombre || 'Cliente', telefono: f.telefono.trim() || null, notas: f.notas.trim() || null, direccion: lugar.direccion, lat: lugar.lat, lng: lugar.lng }
    const { error } = cliente
      ? await sb.from('clientes').update(row).eq('id', cliente.id)
      : await sb.from('clientes').insert({ ...row, lavadero_id: lavadero.id })
    if (error) setErr(error.message)
    else { inv('clientes'); onDone() }
  }

  return (
    <div className="card mt-3 space-y-3">
      <div>
        <label className="lbl">Dirección</label>
        {lugar && !cambiarDir ? (
          <div className="flex items-center gap-2"><span className="flex-1 text-sm">{lugar.direccion}</span><button className="btn btn-sm" onClick={() => setCambiarDir(true)}>Cambiar</button></div>
        ) : (
          <>
            <BuscarLugar cerca={cerca} onPick={(l) => { setLugar(l); setCambiarDir(false); if (!f.nombre) setF({ ...f, nombre: l.nombre }) }} />
            {lugar && <p className="nota mt-1">Actual: {lugar.direccion}</p>}
          </>
        )}
      </div>
      {lugar && (
        <div>
          <ElegirEnMapa lat={lugar.lat} lng={lugar.lng} onChange={(lat, lng) => setLugar({ ...lugar, lat, lng })} />
          <p className="nota mt-1">Tocá el mapa o arrastrá el pin para dejarlo justo en la casa.</p>
        </div>
      )}
      <div className="grid sm:grid-cols-2 gap-3">
        <div><label className="lbl" htmlFor="cn">Nombre</label><input id="cn" className="inp" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
        <div><label className="lbl" htmlFor="ct">Celular</label><input id="ct" className="inp" inputMode="tel" placeholder="358 412-3456" value={f.telefono} onChange={(e) => setF({ ...f, telefono: e.target.value })} /></div>
      </div>
      <div><label className="lbl" htmlFor="cno">Notas</label><input id="cno" className="inp" placeholder="Ej: portón negro, timbre 2" value={f.notas} onChange={(e) => setF({ ...f, notas: e.target.value })} /></div>
      <div className="flex flex-wrap gap-2">
        <button className="btn btn-pri" onClick={guardar}>Guardar</button>
        <button className="btn" onClick={onDone}>Cancelar</button>
        {cliente && (
          <DosToques className="btn btn-warn ml-auto" confirmar="¿Seguro? Tocá de nuevo"
            onConfirm={async () => { const { error } = await sb.from('clientes').delete().eq('id', cliente.id); if (error) setErr(error.message); else { inv('clientes'); onDone() } }}>
            Borrar cliente
          </DosToques>
        )}
      </div>
      {err && <p className="err">{err}</p>}
    </div>
  )
}
