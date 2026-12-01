-- Lavadero en ruta: esquema inicial
-- Un "lavadero" agrupa a varios usuarios (miembros) que comparten todos los datos.

create table public.lavaderos (
  id         uuid primary key default gen_random_uuid(),
  nombre     text not null,
  codigo     text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_at timestamptz not null default now()
);

create table public.miembros (
  lavadero_id uuid not null references public.lavaderos (id) on delete cascade,
  user_id     uuid not null references auth.users (id) on delete cascade,
  email       text,
  rol         text not null default 'miembro' check (rol in ('dueño', 'miembro')),
  created_at  timestamptz not null default now(),
  primary key (lavadero_id, user_id)
);
create index on public.miembros (user_id);

create table public.configuracion (
  lavadero_id    uuid primary key references public.lavaderos (id) on delete cascade,
  nafta          numeric not null default 1400,
  consumo        numeric not null default 10,
  desgaste       numeric not null default 60,
  fijos          numeric not null default 350000,
  mantenimiento  numeric not null default 80000,
  dias_mes       integer not null default 22,
  redondeo       integer not null default 500,
  base_nombre    text not null default 'Base',
  base_direccion text,
  base_lat       double precision not null default -33.1232,
  base_lng       double precision not null default -64.3493,
  volver         boolean not null default true,
  updated_at     timestamptz not null default now()
);

create table public.servicios (
  id             uuid primary key default gen_random_uuid(),
  lavadero_id    uuid not null references public.lavaderos (id) on delete cascade,
  nombre         text not null,
  costo_producto numeric not null default 0,
  ganancia       numeric not null default 0,
  minutos        integer not null default 60,
  activo         boolean not null default true,
  created_at     timestamptz not null default now()
);
create index on public.servicios (lavadero_id);

create table public.clientes (
  id          uuid primary key default gen_random_uuid(),
  lavadero_id uuid not null references public.lavaderos (id) on delete cascade,
  nombre      text not null,
  telefono    text,
  direccion   text,
  lat         double precision not null,
  lng         double precision not null,
  notas       text,
  created_at  timestamptz not null default now()
);
create index on public.clientes (lavadero_id);

create table public.jornadas (
  id             uuid primary key default gen_random_uuid(),
  lavadero_id    uuid not null references public.lavaderos (id) on delete cascade,
  fecha          date not null default current_date,
  estado         text not null default 'planificada' check (estado in ('planificada', 'cerrada')),
  volver         boolean not null default true,
  ruta_firma     text,              -- huella de paradas usada para saber si la ruta sigue vigente
  km             numeric,
  minutos_manejo numeric,
  polyline       text,
  costo_km       numeric,
  fijo_dia       numeric,
  total          numeric,
  ganancia       numeric,
  creado_por     uuid default auth.uid() references auth.users (id) on delete set null,
  created_at     timestamptz not null default now(),
  cerrada_at     timestamptz
);
create index on public.jornadas (lavadero_id, fecha);

create table public.lavados (
  id              uuid primary key default gen_random_uuid(),
  jornada_id      uuid not null references public.jornadas (id) on delete cascade,
  lavadero_id     uuid not null references public.lavaderos (id) on delete cascade,
  cliente_id      uuid references public.clientes (id) on delete set null,
  servicio_id     uuid references public.servicios (id) on delete set null,
  cliente_nombre  text not null,
  servicio_nombre text,
  direccion       text,
  lat             double precision not null,
  lng             double precision not null,
  cantidad        integer not null default 1 check (cantidad > 0),
  orden           integer,
  km_tramo        numeric,
  costo_producto  numeric,
  parte_fijos     numeric,
  parte_traslado  numeric,
  ganancia        numeric,
  precio          numeric,
  estado          text not null default 'pendiente' check (estado in ('pendiente', 'hecho', 'cancelado')),
  pagado          boolean not null default false,
  medio_pago      text check (medio_pago in ('efectivo', 'transferencia')),
  created_at      timestamptz not null default now()
);
create index on public.lavados (jornada_id);
create index on public.lavados (lavadero_id);

-- ---------- Seguridad ----------
create or replace function public.es_miembro(l uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m where m.lavadero_id = l and m.user_id = auth.uid());
$$;

create or replace function public.es_dueño(l uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.miembros m where m.lavadero_id = l and m.user_id = auth.uid() and m.rol = 'dueño');
$$;

alter table public.lavaderos     enable row level security;
alter table public.miembros      enable row level security;
alter table public.configuracion enable row level security;
alter table public.servicios     enable row level security;
alter table public.clientes      enable row level security;
alter table public.jornadas      enable row level security;
alter table public.lavados       enable row level security;

create policy "ver mi lavadero"   on public.lavaderos for select to authenticated using (public.es_miembro(id));
create policy "editar mi lavadero" on public.lavaderos for update to authenticated using (public.es_dueño(id)) with check (public.es_dueño(id));

create policy "ver compañeros" on public.miembros for select to authenticated using (public.es_miembro(lavadero_id));
create policy "salir o quitar" on public.miembros for delete to authenticated
  using (user_id = (select auth.uid()) or public.es_dueño(lavadero_id));

create policy "equipo" on public.configuracion for all to authenticated using (public.es_miembro(lavadero_id)) with check (public.es_miembro(lavadero_id));
create policy "equipo" on public.servicios     for all to authenticated using (public.es_miembro(lavadero_id)) with check (public.es_miembro(lavadero_id));
create policy "equipo" on public.clientes      for all to authenticated using (public.es_miembro(lavadero_id)) with check (public.es_miembro(lavadero_id));
create policy "equipo" on public.jornadas      for all to authenticated using (public.es_miembro(lavadero_id)) with check (public.es_miembro(lavadero_id));
create policy "equipo" on public.lavados       for all to authenticated using (public.es_miembro(lavadero_id)) with check (public.es_miembro(lavadero_id));

-- ---------- Alta de lavadero e invitaciones ----------
create or replace function public.crear_lavadero(p_nombre text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare l uuid; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Tenés que iniciar sesión'; end if;
  insert into public.lavaderos (nombre) values (coalesce(nullif(trim(p_nombre), ''), 'Mi lavadero')) returning id into l;
  insert into public.miembros (lavadero_id, user_id, email, rol)
    values (l, uid, (select email from auth.users where id = uid), 'dueño');
  insert into public.configuracion (lavadero_id) values (l);
  insert into public.servicios (lavadero_id, nombre, costo_producto, ganancia, minutos) values
    (l, 'Auto', 2500, 12000, 60),
    (l, 'Camioneta / SUV', 3800, 16000, 90),
    (l, 'Moto', 1200, 7000, 40);
  return l;
end $$;

create or replace function public.unirse_lavadero(p_codigo text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare l uuid; uid uuid := auth.uid();
begin
  if uid is null then raise exception 'Tenés que iniciar sesión'; end if;
  select id into l from public.lavaderos where codigo = upper(trim(p_codigo));
  if l is null then raise exception 'Código incorrecto'; end if;
  insert into public.miembros (lavadero_id, user_id, email)
    values (l, uid, (select email from auth.users where id = uid))
    on conflict do nothing;
  return l;
end $$;

revoke execute on function public.crear_lavadero(text), public.unirse_lavadero(text), public.es_miembro(uuid), public.es_dueño(uuid) from public, anon;
grant  execute on function public.crear_lavadero(text), public.unirse_lavadero(text), public.es_miembro(uuid), public.es_dueño(uuid) to authenticated;
