import { useState, type FormEvent } from 'react'
import { sb } from '../lib/supabase'

const traducir = (m: string) =>
  /Invalid login/i.test(m) ? 'Mail o contraseña incorrectos.'
  : /not confirmed/i.test(m) ? 'Falta confirmar el mail: revisá tu correo y tocá el link.'
  : /already registered/i.test(m) ? 'Ese mail ya tiene cuenta: tocá Entrar.'
  : /rate limit/i.test(m) ? 'Demasiados intentos. Esperá unos minutos.'
  : m

export default function Login() {
  const [email, setEmail] = useState('')
  const [pass, setPass] = useState('')
  const [msg, setMsg] = useState('')
  const [busy, setBusy] = useState(false)

  async function entrar(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setMsg('')
    const { error } = await sb.auth.signInWithPassword({ email: email.trim(), password: pass })
    setBusy(false)
    if (error) setMsg(traducir(error.message))
  }
  async function crear() {
    if (!email.trim() || pass.length < 6) { setMsg('Poné tu mail y una contraseña de al menos 6 caracteres.'); return }
    setBusy(true); setMsg('')
    const { data, error } = await sb.auth.signUp({
      email: email.trim(), password: pass,
      options: { emailRedirectTo: location.origin + location.pathname },
    })
    setBusy(false)
    if (error) setMsg(traducir(error.message))
    else if (!data.session) setMsg('Listo. Te mandamos un mail: tocá el link para confirmar y después entrá.')
  }

  return (
    <div className="min-h-svh grid md:grid-cols-2">
      <div className="bg-hondo text-white p-8 md:p-14 flex flex-col justify-end">
        <h1 className="text-4xl md:text-5xl font-extrabold">Lavadero en ruta</h1>
        <p className="mt-3 text-white/85 max-w-md">Cargá los clientes del día: arma el mejor recorrido con los km reales y te dice cuánto cobrar en cada lavado.</p>
      </div>
      <form onSubmit={entrar} className="p-8 md:p-14 flex flex-col justify-center gap-4 max-w-md w-full mx-auto">
        <h2 className="text-2xl font-bold">Entrar</h2>
        <div><label className="lbl" htmlFor="m">Mail</label><input id="m" className="inp" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
        <div><label className="lbl" htmlFor="p">Contraseña</label><input id="p" className="inp" type="password" autoComplete="current-password" required minLength={6} value={pass} onChange={(e) => setPass(e.target.value)} /></div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-pri" disabled={busy}>Entrar</button>
          <button type="button" className="btn" disabled={busy} onClick={crear}>Crear cuenta</button>
        </div>
        {msg && <p className="nota">{msg}</p>}
      </form>
    </div>
  )
}
