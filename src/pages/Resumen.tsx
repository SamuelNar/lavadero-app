import { useState } from 'react'
import { hoyISO, useJornadasCerradas, fechaLarga } from '../lib/data'
import { kmF, money } from '../lib/calc'

export function mesRango(mes: string): [string, string] {
  const [y, m] = mes.split('-').map(Number)
  const fin = new Date(y, m, 0).getDate()
  return [`${mes}-01`, `${mes}-${String(fin).padStart(2, '0')}`]
}

export default function Resumen() {
  const [mes, setMes] = useState(hoyISO().slice(0, 7))
  const [desde, hasta] = mesRango(mes)
  const q = useJornadasCerradas(desde, hasta)
  const js = q.data || []
  const lav = js.flatMap((j) => j.lavados.filter((l) => l.estado !== 'cancelado').map((l) => ({ ...l, fecha: j.fecha })))
  const total = js.reduce((a, j) => a + Number(j.total || 0), 0)
  const ganancia = js.reduce((a, j) => a + Number(j.ganancia || 0), 0)
  const km = js.reduce((a, j) => a + Number(j.km || 0), 0)
  const lavados = lav.reduce((a, l) => a + l.cantidad, 0)
  const deben = lav.filter((l) => !l.pagado)
  const deuda = deben.reduce((a, l) => a + Number(l.precio || 0), 0)
  const porMedio = (m: string) => lav.filter((l) => l.pagado && l.medio_pago === m).reduce((a, l) => a + Number(l.precio || 0), 0)

  const porServ = new Map<string, { n: number; total: number; ganancia: number }>()
  for (const l of lav) {
    const k = l.servicio_nombre || 'Sin servicio'
    const v = porServ.get(k) || { n: 0, total: 0, ganancia: 0 }
    v.n += l.cantidad; v.total += Number(l.precio || 0); v.ganancia += Number(l.ganancia || 0)
    porServ.set(k, v)
  }
  const servs = [...porServ.entries()].sort((a, b) => b[1].ganancia - a[1].ganancia)
  const maxG = Math.max(1, ...servs.map(([, v]) => v.ganancia))

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-3xl font-extrabold mr-auto">Resumen del mes</h1>
        <input type="month" className="inp !w-auto" value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mes" />
      </div>
      {q.error && <p className="err">{(q.error as Error).message}</p>}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Tile v={money(total)} t="facturado" acento />
        <Tile v={money(ganancia)} t="ganancia" />
        <Tile v={String(lavados)} t={`lavados en ${js.length} día${js.length === 1 ? '' : 's'}`} />
        <Tile v={kmF(km)} t="recorridos" />
      </div>
      <div className="grid md:grid-cols-2 gap-5">
        <div className="card">
          <h2 className="text-xl font-bold mb-3">Qué servicio deja más</h2>
          {servs.map(([k, v]) => (
            <div key={k} className="grid grid-cols-[minmax(110px,1fr)_2fr_auto] gap-3 items-center py-1.5 text-sm">
              <span>{k} <small className="text-gris">({v.n})</small></span>
              <i className="block h-4 rounded bg-agua" style={{ width: `${(v.ganancia / maxG) * 100}%` }} />
              <span className="num text-right min-w-[90px]">{money(v.ganancia)}</span>
            </div>
          ))}
          {!servs.length && <p className="nota">Sin datos. Cerrá un día en "Hoy" para que aparezca acá.</p>}
        </div>
        <div className="card">
          <h2 className="text-xl font-bold mb-3">Cobros</h2>
          <div className="grid grid-cols-[1fr_auto] gap-y-1 text-sm num">
            <span>Efectivo</span><span className="text-right">{money(porMedio('efectivo'))}</span>
            <span>Transferencia</span><span className="text-right">{money(porMedio('transferencia'))}</span>
            <b className="text-coral">Te deben</b><b className="text-right text-coral">{money(deuda)}</b>
          </div>
          {deben.length > 0 && (
            <div className="mt-3 border-t border-linea pt-2">
              {deben.map((l) => (
                <div key={l.id} className="flex justify-between text-sm py-0.5"><span>{l.cliente_nombre} <small className="text-gris capitalize">{fechaLarga(l.fecha)}</small></span><span className="num">{money(l.precio)}</span></div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function Tile({ v, t, acento }: { v: string; t: string; acento?: boolean }) {
  return (
    <div className={`rounded-2xl p-4 ${acento ? 'bg-hondo text-white' : 'card'}`}>
      <b className="block font-display font-extrabold text-2xl md:text-3xl num">{v}</b>
      <span className={`text-[13px] ${acento ? 'text-white/80' : 'text-gris'}`}>{t}</span>
    </div>
  )
}
