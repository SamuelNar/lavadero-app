import { useEffect, useState } from 'react'
import { sb } from '../lib/supabase'
import { useConfig, useInvalidate, useLavadero, useMiembros, useServicios } from '../lib/data'
import { costoKm, fijoDia, money } from '../lib/calc'
import type { Config, Servicio } from '../lib/types'
import BuscarLugar from '../components/BuscarLugar'
import DosToques from '../components/DosToques'

type Campo = [keyof Config, string, string]
const GRUPOS: { t: string; h: string; f: Campo[] }[] = [
  { t: 'Vehículo', h: 'Con esto sale cuánto te cuesta cada km.', f: [['nafta', 'Precio del litro de nafta', '$/L'], ['consumo', 'Km que hace con 1 litro', 'km/L'], ['desgaste', 'Desgaste por km (cubiertas, aceite, service)', '$/km']] },
  { t: 'Gastos del mes', h: 'Lo que pagás trabajes o no. Se reparte entre los días que salen a trabajar.', f: [['fijos', 'Fijos: seguro, monotributo, celular…', '$'], ['mantenimiento', 'Arreglos y repuestos de herramientas', '$'], ['dias_mes', 'Días de trabajo por mes', 'días']] },
  { t: 'Precio', h: '', f: [['redondeo', 'Redondear el precio para arriba a', '$']] },
]

export default function Ajustes() {
  const cfg = useConfig()
  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-extrabold">Ajustes</h1>
      <div className="grid md:grid-cols-2 gap-5">
        {cfg.data ? <Costos cfg={cfg.data} /> : <p className="nota">Cargando…</p>}
        <div className="space-y-5">
          {cfg.data && <Base cfg={cfg.data} />}
          <Equipo />
        </div>
      </div>
      <Servicios />
    </div>
  )
}

function Costos({ cfg }: { cfg: Config }) {
  const inv = useInvalidate()
  const [f, setF] = useState<Config>(cfg)
  const [msg, setMsg] = useState('')
  useEffect(() => setF(cfg), [cfg])
  const cambiado = GRUPOS.some((g) => g.f.some(([k]) => f[k] !== cfg[k]))
  async function guardar() {
    const patch: Record<string, unknown> = { updated_at: new Date().toISOString() }
    GRUPOS.forEach((g) => g.f.forEach(([k]) => (patch[k] = Number(f[k]) || 0)))
    const { error } = await sb.from('configuracion').update(patch).eq('lavadero_id', cfg.lavadero_id)
    setMsg(error ? error.message : 'Guardado.')
    inv('config')
  }
  return (
    <div className="card space-y-4">
      <h2 className="text-xl font-bold">Costos</h2>
      {GRUPOS.map((g) => (
        <div key={g.t}>
          <h3 className="font-bold">{g.t}</h3>
          {g.h && <p className="nota mb-2">{g.h}</p>}
          <div className="grid sm:grid-cols-2 gap-3">
            {g.f.map(([k, l, u]) => (
              <div key={k}>
                <label className="lbl" htmlFor={'c_' + k}>{l}</label>
                <div className="relative">
                  <input id={'c_' + k} type="number" step="any" inputMode="decimal" className="inp pr-14" value={String(f[k] ?? '')}
                    onChange={(e) => { setF({ ...f, [k]: e.target.value }); setMsg('') }} />
                  <em className="absolute right-3 top-1/2 -translate-y-1/2 not-italic text-[13px] text-gris">{u}</em>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
      <p className="nota">Cada km cuesta <b>{money(costoKm({ ...f, nafta: +f.nafta, consumo: +f.consumo, desgaste: +f.desgaste }))}</b> · cada día de trabajo tiene que cubrir <b>{money(fijoDia({ ...f, fijos: +f.fijos, mantenimiento: +f.mantenimiento, dias_mes: +f.dias_mes }))}</b> de fijos.</p>
      <div className="flex items-center gap-3">
        <button className="btn btn-pri" disabled={!cambiado} onClick={guardar}>Guardar costos</button>
        {msg && <span className="nota">{msg}</span>}
      </div>
    </div>
  )
}

function Base({ cfg }: { cfg: Config }) {
  const inv = useInvalidate()
  const [nombre, setNombre] = useState(cfg.base_nombre)
  const [err, setErr] = useState('')
  const set = async (patch: Partial<Config>) => {
    const { error } = await sb.from('configuracion').update(patch).eq('lavadero_id', cfg.lavadero_id)
    if (error) setErr(error.message); else { setErr(''); inv('config') }
  }
  return (
    <div className="card space-y-3">
      <h2 className="text-xl font-bold">Punto de salida</h2>
      <p className="text-sm"><b>{cfg.base_nombre}</b> · {cfg.base_direccion || `${cfg.base_lat.toFixed(4)}, ${cfg.base_lng.toFixed(4)}`}</p>
      <div className="flex gap-2">
        <input className="inp" aria-label="Nombre del punto de salida" value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button className="btn" disabled={nombre === cfg.base_nombre} onClick={() => set({ base_nombre: nombre.trim() || 'Base' })}>Renombrar</button>
      </div>
      <label className="lbl">Cambiar dirección</label>
      <BuscarLugar cerca={{ lat: cfg.base_lat, lng: cfg.base_lng }} onPick={(l) => set({ base_direccion: l.direccion, base_lat: l.lat, base_lng: l.lng })} />
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" className="w-5 h-5" checked={cfg.volver} onChange={(e) => set({ volver: e.target.checked })} />
        Por defecto, volver a la base al terminar el día
      </label>
      {err && <p className="err">{err}</p>}
    </div>
  )
}

function Equipo() {
  const { lavadero, userId, email } = useLavadero()
  const m = useMiembros()
  const inv = useInvalidate()
  const soyDueño = m.data?.some((x) => x.user_id === userId && x.rol === 'dueño')
  return (
    <div className="card space-y-3">
      <h2 className="text-xl font-bold">Equipo</h2>
      <p className="nota">Para sumar a un compañero: que cree su cuenta y ponga este código.</p>
      <p className="font-display font-extrabold text-3xl tracking-widest">{lavadero.codigo}</p>
      <div className="divide-y divide-linea">
        {(m.data || []).map((x) => (
          <div key={x.user_id} className="flex items-center gap-2 py-2 text-sm">
            <span className="flex-1">{x.email}{x.user_id === userId ? ' (vos)' : ''}</span>
            <span className="text-gris">{x.rol}</span>
            {soyDueño && x.user_id !== userId && (
              <DosToques className="btn btn-sm btn-warn" confirmar="¿Quitar?" onConfirm={async () => { await sb.from('miembros').delete().eq('lavadero_id', lavadero.id).eq('user_id', x.user_id); inv('miembros') }}>Quitar</DosToques>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-wrap gap-2 items-center pt-1">
        <span className="nota flex-1">Sesión: {email}</span>
        <button className="btn btn-sm" onClick={() => sb.auth.signOut()}>Salir</button>
      </div>
    </div>
  )
}

function Servicios() {
  const { lavadero } = useLavadero()
  const s = useServicios()
  const inv = useInvalidate()
  return (
    <div className="card">
      <h2 className="text-xl font-bold mb-1">Servicios</h2>
      <p className="nota mb-3"><b>Gasto en productos:</b> lo que se gasta en shampoo, cera, silicona, etc. en un lavado. <b>Querés ganar:</b> lo que te querés llevar limpio por ese lavado. Los minutos calculan cuánto dura la jornada.</p>
      <div className="space-y-2">
        {(s.data || []).map((x) => <FilaServicio key={x.id} s={x} />)}
      </div>
      <button className="btn mt-3" onClick={async () => { await sb.from('servicios').insert({ lavadero_id: lavadero.id, nombre: 'Nuevo servicio' }); inv('servicios') }}>+ Agregar servicio</button>
    </div>
  )
}

function FilaServicio({ s }: { s: Servicio }) {
  const inv = useInvalidate()
  const [f, setF] = useState(s)
  useEffect(() => setF(s), [s])
  const cambiado = f.nombre !== s.nombre || +f.costo_producto !== +s.costo_producto || +f.ganancia !== +s.ganancia || +f.minutos !== +s.minutos
  async function guardar() {
    await sb.from('servicios').update({ nombre: f.nombre.trim() || 'Servicio', costo_producto: +f.costo_producto || 0, ganancia: +f.ganancia || 0, minutos: +f.minutos || 0 }).eq('id', s.id)
    inv('servicios')
  }
  const num = (k: 'costo_producto' | 'ganancia' | 'minutos', l: string, u: string) => (
    <div>
      <label className="lbl" htmlFor={k + s.id}>{l}</label>
      <div className="relative">
        <input id={k + s.id} type="number" inputMode="decimal" className="inp pr-12" value={String(f[k])} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
        <em className="absolute right-3 top-1/2 -translate-y-1/2 not-italic text-[13px] text-gris">{u}</em>
      </div>
    </div>
  )
  return (
    <div className={`grid grid-cols-2 md:grid-cols-[1.4fr_1fr_1fr_.8fr_auto] gap-2 items-end bg-white border border-linea rounded-xl p-2 ${s.activo ? '' : 'opacity-60'}`}>
      <div className="col-span-2 md:col-span-1"><label className="lbl" htmlFor={'n' + s.id}>Servicio</label><input id={'n' + s.id} className="inp" value={f.nombre} onChange={(e) => setF({ ...f, nombre: e.target.value })} /></div>
      {num('costo_producto', 'Gasto en productos', '$')}
      {num('ganancia', 'Querés ganar', '$')}
      {num('minutos', 'Tiempo', 'min')}
      <div className="flex gap-1 col-span-2 md:col-span-1">
        <button className="btn btn-sm btn-pri" disabled={!cambiado} onClick={guardar}>Guardar</button>
        <button className="btn btn-sm" onClick={async () => { await sb.from('servicios').update({ activo: !s.activo }).eq('id', s.id); inv('servicios') }}>{s.activo ? 'Desactivar' : 'Activar'}</button>
      </div>
    </div>
  )
}
