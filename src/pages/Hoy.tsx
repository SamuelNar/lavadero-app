import { useMemo, useState } from 'react'
import { must, sb, ORS_KEY } from '../lib/supabase'
import { fechaLarga, hoyISO, useClientes, useConfig, useInvalidate, useJornadaAbierta, useLavadero, useLavados, useServicios } from '../lib/data'
import { calcularPrecios, firmaRuta, horasF, kmF, linkNavegacion, linkWhatsapp, money, rutaEstimada, type Precio } from '../lib/calc'
import { calcularRuta } from '../lib/ors'
import type { Cliente, Config, Jornada, Lavado, LatLng, Lugar, MedioPago, Servicio } from '../lib/types'
import MapaRuta, { ElegirEnMapa } from '../components/MapaRuta'
import BuscarLugar from '../components/BuscarLugar'
import DosToques from '../components/DosToques'

export default function Hoy() {
  const cfg = useConfig()
  const svs = useServicios()
  const cli = useClientes()
  const jq = useJornadaAbierta()
  const lq = useLavados(jq.data?.id)

  if (cfg.isLoading || svs.isLoading || jq.isLoading || (jq.data && lq.isLoading)) return <p className="nota">Cargando…</p>
  const error = cfg.error || svs.error || jq.error || lq.error
  if (error) return <p className="err">Error: {(error as Error).message}</p>
  if (!jq.data) return <EmpezarDia cfg={cfg.data!} />
  return <Jornada_ cfg={cfg.data!} servicios={svs.data!} clientes={cli.data || []} jornada={jq.data} lavados={lq.data || []} />
}

function EmpezarDia({ cfg }: { cfg: Config }) {
  const { lavadero } = useLavadero()
  const inv = useInvalidate()
  const [fecha, setFecha] = useState(hoyISO())
  const [err, setErr] = useState('')
  async function crear() {
    const { error } = await sb.from('jornadas').insert({ lavadero_id: lavadero.id, fecha, volver: cfg.volver })
    if (error) setErr(error.message)
    else inv('jornada-abierta')
  }
  return (
    <div className="card max-w-lg">
      <h1 className="text-3xl font-extrabold mb-2">Nuevo día de trabajo</h1>
      <p className="nota mb-4">Armá el recorrido: elegís los clientes, la app calcula el mejor orden y el precio de cada lavado.</p>
      <label className="lbl" htmlFor="f">Fecha</label>
      <div className="flex gap-2">
        <input id="f" type="date" className="inp max-w-[200px]" value={fecha} onChange={(e) => setFecha(e.target.value)} />
        <button className="btn btn-pri" onClick={crear}>Empezar</button>
      </div>
      {err && <p className="err mt-2">{err}</p>}
    </div>
  )
}

const upd = async (table: string, id: string, patch: Record<string, unknown>) => must(await sb.from(table).update(patch).eq('id', id))

function Jornada_({ cfg, servicios, clientes, jornada, lavados }: {
  cfg: Config; servicios: Servicio[]; clientes: Cliente[]; jornada: Jornada; lavados: Lavado[]
}) {
  const inv = useInvalidate()
  const [msg, setMsg] = useState('')
  const [calculando, setCalculando] = useState(false)

  const activos = lavados.filter((l) => l.estado !== 'cancelado')
  const cancelados = lavados.filter((l) => l.estado === 'cancelado')
  const firma = firmaRuta(cfg, jornada.volver, lavados)
  const vigente = !!ORS_KEY && jornada.ruta_firma === firma && jornada.km != null && activos.length > 0

  const ruta = useMemo(() => {
    if (vigente) {
      const ord = [...activos].sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99))
      const tramos = ord.map((l) => Number(l.km_tramo || 0))
      const km = Number(jornada.km)
      return { ordenados: ord, tramos, km, minutos: Number(jornada.minutos_manejo || 0), regreso: Math.max(0, km - tramos.reduce((a, b) => a + b, 0)) }
    }
    const est = rutaEstimada(cfg, jornada.volver, activos)
    const byId = new Map(activos.map((l) => [l.id, l]))
    return { ordenados: est.orden.map((id) => byId.get(id)!), tramos: est.tramos, km: est.km, minutos: est.minutos, regreso: est.regreso }
  }, [vigente, lavados, cfg, jornada])

  const c = calcularPrecios(cfg, servicios, ruta.ordenados, ruta.km)
  const cobrado = c.precios.filter((p) => p.lavado.pagado).reduce((a, p) => a + p.precio, 0)
  const base: LatLng = [cfg.base_lat, cfg.base_lng]
  const navPts: LatLng[] = [base, ...ruta.ordenados.map((l) => [l.lat, l.lng] as LatLng)]
  if (jornada.volver && ruta.ordenados.length) navPts.push(base)
  const telDe = new Map(clientes.map((x) => [x.id, x.telefono]))

  async function calcular() {
    if (!ORS_KEY) { setMsg('Falta la clave de OpenRouteService: por ahora se usan km estimados.'); return }
    if (!activos.length) { setMsg('Agregá al menos una parada.'); return }
    setCalculando(true); setMsg('Calculando recorrido…')
    try {
      const r = await calcularRuta(base, activos.map((l) => [l.lat, l.lng]), jornada.volver)
      await Promise.all(r.orden.map((i, k) => upd('lavados', activos[i].id, { orden: k + 1, km_tramo: r.tramos[k] ?? 0 })))
      await upd('jornadas', jornada.id, { km: r.km, minutos_manejo: r.minutos, polyline: r.polyline, ruta_firma: firma })
      await inv('lavados', 'jornada-abierta')
      setMsg(r.ahorro > 0.05 ? `Listo. Este orden ahorra ${kmF(r.ahorro)} frente al orden en que cargaste las paradas.` : 'Listo.')
    } catch (e) {
      setMsg('No se pudo calcular: ' + (e as Error).message)
    }
    setCalculando(false)
  }

  async function cerrarDia() {
    try {
      await Promise.all(c.precios.map((p) => upd('lavados', p.lavado.id, {
        servicio_nombre: p.servicio?.nombre ?? p.lavado.servicio_nombre,
        costo_producto: p.costo_producto, parte_fijos: p.parte_fijos, parte_traslado: p.parte_traslado,
        ganancia: p.ganancia, precio: p.precio,
      })))
      await upd('jornadas', jornada.id, {
        estado: 'cerrada', cerrada_at: new Date().toISOString(), km: ruta.km, minutos_manejo: ruta.minutos,
        costo_km: c.costoKm, fijo_dia: c.fijoDia, total: c.total, ganancia: c.ganancia,
      })
      await inv('jornada-abierta', 'cerradas')
    } catch (e) { setMsg('No se pudo cerrar: ' + (e as Error).message) }
  }

  return (
    <div className="space-y-6">
      <section className="bg-hondo text-white rounded-2xl p-5 flex flex-wrap gap-x-10 gap-y-3 items-end justify-between">
        <div>
          <p className="text-white/80 text-sm capitalize">{fechaLarga(jornada.fecha)}</p>
          <h1 className="text-3xl md:text-4xl font-extrabold">Recorrido del día</h1>
        </div>
        <div className="flex flex-wrap gap-x-8 gap-y-2">
          <Kpi v={money(c.total)} t="a cobrar" grande />
          <Kpi v={money(c.ganancia)} t="ganancia" />
          <Kpi v={kmF(ruta.km)} t={vigente ? 'km reales' : 'km estimados'} />
          <Kpi v={horasF(ruta.minutos + c.minutosServicio)} t="jornada" />
          <Kpi v={money(cobrado)} t="ya cobrado" />
        </div>
      </section>

      <div className="grid md:grid-cols-[1.2fr_1fr] gap-5">
        <MapaRuta
          base={{ lat: cfg.base_lat, lng: cfg.base_lng, label: 'A', titulo: cfg.base_nombre }}
          puntos={ruta.ordenados.map((l, k) => ({ lat: l.lat, lng: l.lng, label: String(k + 1), titulo: l.cliente_nombre }))}
          polyline={vigente ? jornada.polyline : null}
        />
        <div className="border border-linea rounded-2xl p-4">
          <div className="flex flex-wrap gap-2 items-center mb-2">
            <button className="btn btn-pri" disabled={calculando} onClick={calcular}>Calcular mejor ruta</button>
            <a className="btn" href={linkNavegacion(navPts)} target="_blank" rel="noopener">Navegar</a>
            <label className="flex items-center gap-2 text-sm ml-auto">
              <input type="checkbox" className="w-5 h-5" checked={jornada.volver}
                onChange={async (e) => { await upd('jornadas', jornada.id, { volver: e.target.checked }); inv('jornada-abierta') }} />
              Volver a la base
            </label>
          </div>
          {msg && <p className="nota mb-2">{msg}</p>}
          {!vigente && activos.length > 0 && (
            <p className="text-sm bg-[#fff1ec] border border-coral rounded-lg p-2 mb-2">
              Km y orden <b>estimados</b>. {ORS_KEY ? 'Tocá Calcular mejor ruta para usar los km reales por calle.' : 'Falta la clave de OpenRouteService para km reales.'}
            </p>
          )}
          <Fila n="A" base titulo={cfg.base_nombre} sub={cfg.base_direccion || 'Salida'} />
          {c.precios.map((p, k) => (
            <Parada key={p.lavado.id} n={k + 1} p={p} tramo={ruta.tramos[k]} servicios={servicios} tel={p.lavado.cliente_id ? telDe.get(p.lavado.cliente_id) : null} />
          ))}
          {jornada.volver && ruta.ordenados.length > 0 && <Fila n="A" base titulo="Regreso" sub={kmF(ruta.regreso)} />}
          {!activos.length && <p className="nota py-3">Todavía no hay paradas. Agregalas abajo.</p>}
          {cancelados.length > 0 && (
            <div className="mt-3">
              <p className="lbl">Cancelados</p>
              {cancelados.map((l) => (
                <div key={l.id} className="flex items-center gap-2 py-1 text-sm text-gris">
                  <span className="line-through flex-1">{l.cliente_nombre}</span>
                  <button className="btn btn-sm" onClick={async () => { await upd('lavados', l.id, { estado: 'pendiente' }); inv('lavados') }}>Reactivar</button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <div className="grid md:grid-cols-[1.2fr_1fr] gap-5">
        <AgregarParada cfg={cfg} jornada={jornada} clientes={clientes} servicios={servicios} yaEn={new Set(lavados.map((l) => l.cliente_id || ''))} />
        <div className="card">
          <h2 className="text-xl font-bold mb-2">Cómo sale el precio</h2>
          <p className="nota">Productos + la ganancia que pusiste para ese servicio + una parte de los gastos fijos del día + una parte de la nafta del recorrido. Se redondea para arriba.</p>
          {activos.length > 0 && (
            <p className="nota mt-2">
              Hoy: <b>{kmF(ruta.km)}</b> × {money(c.costoKm)} por km = <b>{money(c.traslado)}</b> de nafta y desgaste, entre {activos.length} parada{activos.length > 1 ? 's' : ''}.
              Gastos fijos del día <b>{money(c.fijoDia)}</b>, entre {c.lavadosTot} lavado{c.lavadosTot > 1 ? 's' : ''}.
            </p>
          )}
          <div className="mt-4">
            <DosToques className="btn btn-pri" confirmar="¿Seguro? Tocá de nuevo para cerrar" onConfirm={cerrarDia} disabled={!activos.length}>
              Cerrar el día y guardar
            </DosToques>
            <p className="nota mt-2">Guarda precios, km y ganancias en el historial. {!vigente && activos.length > 0 && 'Ojo: ahora se guardarían km estimados.'}</p>
          </div>
        </div>
      </div>
    </div>
  )
}

function Kpi({ v, t, grande }: { v: string; t: string; grande?: boolean }) {
  return (
    <div>
      <b className={`block font-display font-extrabold leading-none num ${grande ? 'text-3xl md:text-4xl text-[#ffd9cf]' : 'text-2xl md:text-3xl'}`}>{v}</b>
      <span className="text-[13px] text-white/80">{t}</span>
    </div>
  )
}

function Fila({ n, titulo, sub, base }: { n: string; titulo: string; sub: string; base?: boolean }) {
  return (
    <div className="grid grid-cols-[32px_1fr] gap-3 items-center py-2 border-b border-linea">
      <div className={`w-7 h-7 grid place-items-center text-[13px] font-bold ${base ? 'bg-tinta text-white rounded-md' : 'bg-agua text-white rounded-full'}`}>{n}</div>
      <div><b>{titulo}</b><small className="block text-gris text-[13px]">{sub}</small></div>
    </div>
  )
}

function Parada({ n, p, tramo, servicios, tel }: { n: number; p: Precio; tramo: number | undefined; servicios: Servicio[]; tel: string | null | undefined }) {
  const inv = useInvalidate()
  const l = p.lavado
  const set = async (patch: Partial<Lavado>) => { await upd('lavados', l.id, patch); inv('lavados') }
  const hecho = l.estado === 'hecho'
  return (
    <div className={`py-3 border-b border-linea ${hecho ? 'opacity-70' : ''}`}>
      <div className="grid grid-cols-[32px_1fr_auto] gap-3 items-start">
        <div className={`w-7 h-7 grid place-items-center rounded-full text-[13px] font-bold text-white ${hecho ? 'bg-[#2e9d5b]' : 'bg-agua'}`}>{hecho ? '✓' : n}</div>
        <div className="min-w-0">
          <b>{l.cliente_nombre}</b>
          <small className="block text-gris text-[13px] truncate">{l.direccion}</small>
          <small className="block text-gris text-[13px]">{kmF(tramo)} desde la anterior</small>
        </div>
        <div className="text-right">
          <div className="font-display font-extrabold text-xl text-coral num">{money(p.precio)}</div>
          {l.pagado && <small className="text-[12px] text-[#2e9d5b] font-semibold">Pagó · {l.medio_pago}</small>}
        </div>
      </div>
      <div className="ml-[44px] mt-2 flex flex-wrap gap-2 items-center">
        <select className="inp !w-auto !min-h-9 !py-1 text-sm" value={l.servicio_id || ''} aria-label="Servicio"
          onChange={(e) => set({ servicio_id: e.target.value || null, servicio_nombre: servicios.find((s) => s.id === e.target.value)?.nombre ?? null })}>
          {servicios.filter((s) => s.activo || s.id === l.servicio_id).map((s) => <option key={s.id} value={s.id}>{s.nombre}</option>)}
        </select>
        <input type="number" min={1} className="inp !w-16 !min-h-9 !py-1 text-sm" value={l.cantidad} aria-label="Cantidad"
          onChange={(e) => +e.target.value > 0 && set({ cantidad: +e.target.value })} />
        <button className="btn btn-sm" onClick={() => set({ estado: hecho ? 'pendiente' : 'hecho' })}>{hecho ? 'Deshacer' : 'Hecho'}</button>
        <select className="inp !w-auto !min-h-9 !py-1 text-sm" aria-label="Pago" value={l.pagado ? l.medio_pago || 'efectivo' : ''}
          onChange={(e) => set({ pagado: !!e.target.value, medio_pago: (e.target.value || null) as MedioPago | null })}>
          <option value="">No pagó</option>
          <option value="efectivo">Pagó efectivo</option>
          <option value="transferencia">Pagó transferencia</option>
        </select>
        {tel && <a className="btn btn-sm" href={linkWhatsapp(tel)} target="_blank" rel="noopener">WhatsApp</a>}
        <button className="btn btn-sm btn-warn" onClick={() => set({ estado: 'cancelado', pagado: false, medio_pago: null })}>Cancelar</button>
        <DosToques className="btn btn-sm" confirmar="¿Quitar?" onConfirm={async () => { await sb.from('lavados').delete().eq('id', l.id); inv('lavados') }}>✕</DosToques>
      </div>
      <details className="ml-[44px] mt-1 text-sm">
        <summary className="cursor-pointer text-agua font-semibold text-[13px]">Ver la cuenta</summary>
        <div className="grid grid-cols-[1fr_auto] gap-x-4 bg-espuma rounded-lg p-2 mt-1 num">
          <span>Productos</span><span className="text-right">{money(p.costo_producto)}</span>
          <span>Parte de gastos fijos</span><span className="text-right">{money(p.parte_fijos)}</span>
          <span>Parte de la nafta</span><span className="text-right">{money(p.parte_traslado)}</span>
          <span>Ganancia</span><span className="text-right">{money(p.ganancia)}</span>
          <b className="border-t border-linea pt-1">Cobrar</b><b className="border-t border-linea pt-1 text-right">{money(p.precio)}</b>
        </div>
      </details>
    </div>
  )
}

function AgregarParada({ cfg, jornada, clientes, servicios, yaEn }: {
  cfg: Config; jornada: Jornada; clientes: Cliente[]; servicios: Servicio[]; yaEn: Set<string>
}) {
  const { lavadero } = useLavadero()
  const inv = useInvalidate()
  const [q, setQ] = useState('')
  const [nuevo, setNuevo] = useState<Lugar | null>(null)
  const [nombre, setNombre] = useState('')
  const [tel, setTel] = useState('')
  const [err, setErr] = useState('')
  const servicio = servicios.find((s) => s.activo) || servicios[0]

  async function agregar(c: Cliente) {
    const { error } = await sb.from('lavados').insert({
      jornada_id: jornada.id, lavadero_id: lavadero.id, cliente_id: c.id, cliente_nombre: c.nombre,
      direccion: c.direccion, lat: c.lat, lng: c.lng, servicio_id: servicio?.id ?? null, servicio_nombre: servicio?.nombre ?? null,
    })
    if (error) setErr(error.message)
    else { setErr(''); setQ(''); inv('lavados') }
  }
  async function guardarNuevo() {
    if (!nuevo) return
    const { data, error } = await sb.from('clientes').insert({
      lavadero_id: lavadero.id, nombre: nombre.trim() || nuevo.nombre || 'Cliente', telefono: tel.trim() || null,
      direccion: nuevo.direccion, lat: nuevo.lat, lng: nuevo.lng,
    }).select().single()
    if (error) { setErr(error.message); return }
    await agregar(data as Cliente)
    setNuevo(null); setNombre(''); setTel(''); inv('clientes')
  }

  const t = q.trim().toLowerCase()
  const lista = clientes.filter((c) => !yaEn.has(c.id) && (!t || c.nombre.toLowerCase().includes(t) || (c.direccion || '').toLowerCase().includes(t))).slice(0, 8)

  return (
    <div className="card">
      <h2 className="text-xl font-bold mb-3">Agregar parada</h2>
      <label className="lbl" htmlFor="bq">Cliente guardado</label>
      <input id="bq" className="inp" placeholder="Buscar por nombre o dirección" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="mt-2 divide-y divide-linea">
        {lista.map((c) => (
          <button key={c.id} className="w-full text-left py-2 flex items-center gap-2 hover:bg-white rounded" onClick={() => agregar(c)}>
            <span className="flex-1 min-w-0"><b>{c.nombre}</b><small className="block text-gris text-[13px] truncate">{c.direccion}</small></span>
            <span className="btn btn-sm">+ Agregar</span>
          </button>
        ))}
        {!lista.length && <p className="nota py-2">{clientes.length ? 'No hay coincidencias.' : 'Todavía no hay clientes guardados.'}</p>}
      </div>

      <h3 className="font-bold mt-5 mb-2">Cliente nuevo</h3>
      {!nuevo ? (
        <BuscarLugar cerca={{ lat: cfg.base_lat, lng: cfg.base_lng }} onPick={(l) => { setNuevo(l); setNombre(l.nombre) }} />
      ) : (
        <div className="bg-white rounded-lg border border-linea p-3 space-y-2">
          <p className="text-sm"><b>Dirección:</b> {nuevo.direccion}</p>
          <ElegirEnMapa lat={nuevo.lat} lng={nuevo.lng} onChange={(lat, lng) => setNuevo({ ...nuevo, lat, lng })} />
          <p className="nota">Si el pin no quedó justo en la casa, tocá el mapa o arrastralo.</p>
          <div className="grid sm:grid-cols-2 gap-2">
            <div><label className="lbl" htmlFor="nn">Nombre del cliente</label><input id="nn" className="inp" value={nombre} onChange={(e) => setNombre(e.target.value)} /></div>
            <div><label className="lbl" htmlFor="nt">Celular (opcional)</label><input id="nt" className="inp" inputMode="tel" placeholder="358 412-3456" value={tel} onChange={(e) => setTel(e.target.value)} /></div>
          </div>
          <div className="flex gap-2">
            <button className="btn btn-pri" onClick={guardarNuevo}>Guardar y agregar</button>
            <button className="btn" onClick={() => setNuevo(null)}>Cancelar</button>
          </div>
        </div>
      )}
      {err && <p className="err mt-2">{err}</p>}
    </div>
  )
}
