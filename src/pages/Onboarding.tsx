import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { sb } from '../lib/supabase'

export default function Onboarding() {
  const qc = useQueryClient()
  const [nombre, setNombre] = useState('')
  const [codigo, setCodigo] = useState('')
  const [msg, setMsg] = useState('')

  async function rpc(fn: 'crear_lavadero' | 'unirse_lavadero', args: Record<string, string>) {
    setMsg('')
    const { error } = await sb.rpc(fn, args)
    if (error) setMsg(error.message)
    else qc.invalidateQueries({ queryKey: ['mi-lavadero'] })
  }

  return (
    <div className="min-h-svh bg-espuma p-6 grid place-items-center">
      <div className="max-w-3xl w-full">
        <h1 className="text-4xl font-extrabold mb-2">Bienvenido</h1>
        <p className="nota mb-6">Creá tu lavadero, o sumate al de tu compañero con el código que le aparece en Ajustes.</p>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="card bg-white">
            <h2 className="text-xl font-bold mb-3">Crear lavadero</h2>
            <label className="lbl" htmlFor="n">Nombre</label>
            <input id="n" className="inp" placeholder="Ej: Lavadero Río Cuarto" value={nombre} onChange={(e) => setNombre(e.target.value)} />
            <button className="btn btn-pri mt-3" onClick={() => rpc('crear_lavadero', { p_nombre: nombre })}>Crear</button>
          </div>
          <div className="card bg-white">
            <h2 className="text-xl font-bold mb-3">Tengo un código</h2>
            <label className="lbl" htmlFor="c">Código de invitación</label>
            <input id="c" className="inp uppercase" maxLength={6} value={codigo} onChange={(e) => setCodigo(e.target.value)} />
            <button className="btn mt-3" onClick={() => rpc('unirse_lavadero', { p_codigo: codigo })}>Unirme</button>
          </div>
        </div>
        {msg && <p className="err mt-4">{msg}</p>}
        <button className="btn btn-sm mt-6" onClick={() => sb.auth.signOut()}>Salir</button>
      </div>
    </div>
  )
}
