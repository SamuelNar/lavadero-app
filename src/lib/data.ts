import { useQuery, useQueryClient } from '@tanstack/react-query'
import { createContext, useContext } from 'react'
import { must, sb } from './supabase'
import type { Cliente, Config, Jornada, Lavadero, Lavado, Miembro, Servicio } from './types'

export const LavaderoCtx = createContext<{ lavadero: Lavadero; userId: string; email: string } | null>(null)
export function useLavadero() {
  const v = useContext(LavaderoCtx)
  if (!v) throw new Error('Sin lavadero')
  return v
}

export function useMiLavadero(userId: string | undefined) {
  return useQuery({
    queryKey: ['mi-lavadero', userId],
    enabled: !!userId,
    queryFn: async () => {
      const rows = must(await sb.from('miembros').select('lavaderos(id,nombre,codigo)').eq('user_id', userId!).limit(1))
      const l = (rows as unknown as { lavaderos: Lavadero | null }[])[0]?.lavaderos
      return l ?? null
    },
  })
}

export function useConfig() {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['config', lavadero.id],
    queryFn: async () => must(await sb.from('configuracion').select('*').eq('lavadero_id', lavadero.id).single()) as Config,
  })
}

export function useServicios() {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['servicios', lavadero.id],
    queryFn: async () =>
      must(await sb.from('servicios').select('*').eq('lavadero_id', lavadero.id).order('created_at')) as Servicio[],
  })
}

export function useClientes() {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['clientes', lavadero.id],
    queryFn: async () =>
      must(await sb.from('clientes').select('*').eq('lavadero_id', lavadero.id).order('nombre')) as Cliente[],
  })
}

export function useMiembros() {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['miembros', lavadero.id],
    queryFn: async () =>
      must(await sb.from('miembros').select('*').eq('lavadero_id', lavadero.id).order('created_at')) as Miembro[],
  })
}

/** La jornada abierta (planificada) más reciente, o null. */
export function useJornadaAbierta() {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['jornada-abierta', lavadero.id],
    queryFn: async () => {
      const r = must(
        await sb.from('jornadas').select('*').eq('lavadero_id', lavadero.id).eq('estado', 'planificada')
          .order('fecha', { ascending: false }).limit(1),
      ) as Jornada[]
      return r[0] ?? null
    },
  })
}

export function useLavados(jornadaId: string | undefined) {
  return useQuery({
    queryKey: ['lavados', jornadaId],
    enabled: !!jornadaId,
    queryFn: async () =>
      must(await sb.from('lavados').select('*').eq('jornada_id', jornadaId!).order('created_at')) as Lavado[],
  })
}

/** Jornadas cerradas entre dos fechas (inclusive), con sus lavados. */
export function useJornadasCerradas(desde: string, hasta: string) {
  const { lavadero } = useLavadero()
  return useQuery({
    queryKey: ['cerradas', lavadero.id, desde, hasta],
    queryFn: async () =>
      must(
        await sb.from('jornadas').select('*, lavados(*)').eq('lavadero_id', lavadero.id).eq('estado', 'cerrada')
          .gte('fecha', desde).lte('fecha', hasta).order('fecha', { ascending: false }),
      ) as (Jornada & { lavados: Lavado[] })[],
  })
}

export function useInvalidate() {
  const qc = useQueryClient()
  return (...keys: string[]) => Promise.all(keys.map((k) => qc.invalidateQueries({ queryKey: [k] })))
}

export const hoyISO = () => {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10)
}
export const fechaLarga = (iso: string) =>
  new Date(iso + 'T12:00:00').toLocaleDateString('es-AR', { weekday: 'long', day: 'numeric', month: 'long' })
