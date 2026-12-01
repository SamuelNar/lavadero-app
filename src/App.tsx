import { useEffect, useState } from 'react'
import { NavLink, Navigate, Route, Routes } from 'react-router-dom'
import type { Session } from '@supabase/supabase-js'
import { sb } from './lib/supabase'
import { LavaderoCtx, useMiLavadero } from './lib/data'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import Hoy from './pages/Hoy'
import Clientes from './pages/Clientes'
import Historial from './pages/Historial'
import Resumen from './pages/Resumen'
import Ajustes from './pages/Ajustes'

const NAV = [
  ['/', 'Hoy'],
  ['/clientes', 'Clientes'],
  ['/historial', 'Historial'],
  ['/resumen', 'Resumen'],
  ['/ajustes', 'Ajustes'],
] as const

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  useEffect(() => {
    sb.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = sb.auth.onAuthStateChange((_e, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])
  const user = session?.user
  const lav = useMiLavadero(user?.id)

  if (session === undefined || (user && lav.isLoading)) return <Cargando />
  if (!user) return <Login />
  if (lav.error) return <p className="err p-6">No se pudo cargar: {(lav.error as Error).message}</p>
  if (!lav.data) return <Onboarding />

  return (
    <LavaderoCtx.Provider value={{ lavadero: lav.data, userId: user.id, email: user.email || '' }}>
      <div className="min-h-svh pb-20 md:pb-0">
        <header className="bg-hondo text-white" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto max-w-6xl px-4 py-3 flex items-center gap-4">
            <div className="font-display font-extrabold text-xl">{lav.data.nombre}</div>
            <nav className="hidden md:flex gap-1 ml-auto">
              {NAV.map(([to, t]) => (
                <NavLink key={to} to={to} end={to === '/'}
                  className={({ isActive }) => `px-3 py-2 rounded-lg text-sm font-semibold ${isActive ? 'bg-white text-hondo' : 'text-white/85 hover:bg-white/10'}`}>
                  {t}
                </NavLink>
              ))}
            </nav>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-5">
          <Routes>
            <Route path="/" element={<Hoy />} />
            <Route path="/clientes" element={<Clientes />} />
            <Route path="/historial" element={<Historial />} />
            <Route path="/resumen" element={<Resumen />} />
            <Route path="/ajustes" element={<Ajustes />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
        <nav className="md:hidden fixed bottom-0 inset-x-0 bg-white border-t border-linea grid grid-cols-5"
          style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}>
          {NAV.map(([to, t]) => (
            <NavLink key={to} to={to} end={to === '/'}
              className={({ isActive }) => `py-3 text-center text-[13px] font-semibold ${isActive ? 'text-agua' : 'text-gris'}`}>
              {t}
            </NavLink>
          ))}
        </nav>
      </div>
    </LavaderoCtx.Provider>
  )
}

function Cargando() {
  return <div className="min-h-svh grid place-items-center text-gris">Cargando…</div>
}
