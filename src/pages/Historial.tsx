import { useState } from 'react'
import { fechaLarga, hoyISO, useJornadasCerradas } from '../lib/data'
import { horasF, kmF, money } from '../lib/calc'
import { mesRango } from './Resumen'

export default function Historial() {
  const [mes, setMes] = useState(hoyISO().slice(0, 7))
  const [desde, hasta] = mesRango(mes)
  const q = useJornadasCerradas(desde, hasta)
  const [abierta, setAbierta] = useState<string | null>(null)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end gap-3">
        <h1 className="text-3xl font-extrabold mr-auto">Historial</h1>
        <input type="month" className="inp !w-auto" value={mes} onChange={(e) => setMes(e.target.value)} aria-label="Mes" />
      </div>
      {q.isLoading && <p className="nota">Cargando…</p>}
      {q.error && <p className="err">{(q.error as Error).message}</p>}
      <div className="border border-linea rounded-2xl divide-y divide-linea">
        {(q.data || []).map((j) => {
          const activos = j.lavados.filter((l) => l.estado !== 'cancelado').sort((a, b) => (a.orden ?? 99) - (b.orden ?? 99))
          return (
            <div key={j.id}>
              <button className="w-full text-left p-3 flex flex-wrap gap-x-6 gap-y-1 items-center hover:bg-espuma" onClick={() => setAbierta(abierta === j.id ? null : j.id)}>
                <b className="capitalize flex-1 min-w-[180px]">{fechaLarga(j.fecha)}</b>
                <span className="text-sm text-gris">{activos.length} paradas · {kmF(j.km)} · {horasF(Number(j.minutos_manejo || 0))} manejo</span>
                <span className="num font-bold">{money(j.total)}</span>
                <span className="num text-sm text-gris">ganancia {money(j.ganancia)}</span>
              </button>
              {abierta === j.id && (
                <div className="px-3 pb-3 overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead><tr className="text-left text-gris"><th className="py-1">#</th><th>Cliente</th><th>Servicio</th><th className="text-right">Precio</th><th className="text-right">Ganancia</th><th>Pago</th></tr></thead>
                    <tbody>
                      {activos.map((l, k) => (
                        <tr key={l.id} className="border-t border-linea">
                          <td className="py-1">{k + 1}</td><td>{l.cliente_nombre}</td>
                          <td>{l.servicio_nombre}{l.cantidad > 1 ? ' × ' + l.cantidad : ''}</td>
                          <td className="text-right num">{money(l.precio)}</td><td className="text-right num">{money(l.ganancia)}</td>
                          <td className={l.pagado ? '' : 'text-coral font-semibold'}>{l.pagado ? l.medio_pago : 'Debe'}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )
        })}
        {!q.isLoading && !q.data?.length && <p className="nota p-4">No hay días cerrados en este mes.</p>}
      </div>
    </div>
  )
}
