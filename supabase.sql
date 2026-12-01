-- Lavadero en ruta: tabla y reglas de seguridad.
-- Pegar en Supabase -> SQL Editor -> Run.

create table if not exists public.lavadero_estado (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  gkey       text,
  updated_at timestamptz not null default now()
);

alter table public.lavadero_estado enable row level security;

-- Cada usuario sólo ve y modifica su propia fila.
drop policy if exists "leer lo mio" on public.lavadero_estado;
create policy "leer lo mio" on public.lavadero_estado
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "crear lo mio" on public.lavadero_estado;
create policy "crear lo mio" on public.lavadero_estado
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "editar lo mio" on public.lavadero_estado;
create policy "editar lo mio" on public.lavadero_estado
  for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
