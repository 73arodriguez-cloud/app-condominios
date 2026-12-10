-- =============================================================================
-- Etapa 1 · 1/6 · Base de seguridad
-- Tipos (enums), condominios, perfiles, membresías, auditoría y funciones
-- auxiliares de seguridad (tiene_rol, mis_condominios, ...).
--
-- Reglas que se cumplen aquí (CLAUDE.md, Regla #2):
--   * RLS activado en cada tabla en cuanto se crea.
--   * Funciones security definer con search_path fijo ('').
--   * La auditoría no se puede editar ni borrar (ni siquiera con service_role).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Tipos
-- -----------------------------------------------------------------------------
create type public.rol               as enum ('administrador', 'capturista', 'actividades', 'comite');
create type public.frecuencia        as enum ('mensual', 'bimestral', 'eventual');
create type public.estado_periodo    as enum ('abierto', 'en_revision', 'cerrado');
create type public.tipo_movimiento   as enum ('ingreso', 'egreso');
create type public.origen_movimiento as enum ('manual', 'importado');
create type public.tipo_comprobante  as enum ('factura', 'recibo', 'otro');
create type public.estado_actividad  as enum ('borrador', 'lista');
create type public.tipo_evidencia    as enum ('foto', 'documento');
create type public.tipo_reporte      as enum ('finanzas', 'actividades');

-- -----------------------------------------------------------------------------
-- Utilidades sin acceso a tablas
-- -----------------------------------------------------------------------------

-- ¿La llamada viene del servidor de confianza?
--   * Petición con llave service_role  -> claims.role = 'service_role' -> true
--   * Conexión directa (migraciones, seed.sql, pruebas como postgres) -> sin claims -> true
--   * Usuario con sesión o anónimo vía PostgREST/Storage -> false
create or replace function public.es_servidor()
returns boolean
language sql
stable
set search_path = ''
as $$
  select case
    when coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb ? 'role'
      then (current_setting('request.jwt.claims', true)::jsonb ->> 'role') = 'service_role'
    else session_user <> 'authenticator'
  end;
$$;

-- Convierte texto a uuid sin lanzar error (null si no es un uuid válido).
-- Se usa en las políticas de Storage para leer el condominio_id de la ruta.
create or replace function public.uuid_seguro(p_texto text)
returns uuid
language sql
immutable
set search_path = ''
as $$
  select case
    when p_texto ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then p_texto::uuid
  end;
$$;

-- Trigger genérico: actualizado_en = now()
create or replace function public.actualizar_marca_tiempo()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.actualizado_en := now();
  return new;
end;
$$;

-- Trigger genérico: fija la columna de autor (TG_ARGV[0]) con auth.uid().
-- En insert: el cliente no puede hacerse pasar por otro usuario (el servidor sí
-- puede indicar el autor, p. ej. el script de demo). En update: el autor no cambia.
create or replace function public.fijar_autor()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_columna text := tg_argv[0];
begin
  if tg_op = 'INSERT' then
    if not public.es_servidor() or (to_jsonb(new) ->> v_columna) is null then
      new := jsonb_populate_record(new, jsonb_build_object(v_columna, auth.uid()));
    end if;
  elsif tg_op = 'UPDATE' then
    new := jsonb_populate_record(new, jsonb_build_object(v_columna, to_jsonb(old) -> v_columna));
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Tablas
-- -----------------------------------------------------------------------------
create table public.condominios (
  id            uuid primary key default gen_random_uuid(),
  nombre        text not null check (length(trim(nombre)) between 2 and 120),
  logo_path     text,
  color         text not null default '#1e40af' check (color ~ '^#[0-9A-Fa-f]{6}$'),
  umbral_alerta numeric(5,4) not null default 0.40 check (umbral_alerta > 0 and umbral_alerta <= 5),
  anio_inicio   int check (anio_inicio between 2000 and 2100),
  mes_inicio    int check (mes_inicio between 1 and 12),
  creado_en     timestamptz not null default now(),
  constraint condominios_logo_en_su_carpeta check (logo_path is null or logo_path like id::text || '/%')
);
alter table public.condominios enable row level security;

create table public.perfiles (
  id        uuid primary key references auth.users (id) on delete cascade,
  nombre    text not null default '',
  correo    text,
  telefono  text,
  creado_en timestamptz not null default now()
);
alter table public.perfiles enable row level security;

create table public.membresias (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  condominio_id uuid not null references public.condominios (id) on delete cascade,
  rol           public.rol not null,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  constraint membresias_una_por_condominio unique (user_id, condominio_id)
);
alter table public.membresias enable row level security;

create index membresias_user_idx       on public.membresias (user_id) where activo;
create index membresias_condominio_idx on public.membresias (condominio_id);

-- Auditoría: sin llave foránea a condominios a propósito (el registro no debe
-- desaparecer nunca, pase lo que pase con la fila original).
create table public.auditoria (
  id            uuid primary key default gen_random_uuid(),
  condominio_id uuid,
  usuario_id    uuid,
  tabla         text not null,
  registro_id   uuid,
  accion        text not null check (accion in ('insert', 'update', 'delete')),
  antes         jsonb,
  despues       jsonb,
  motivo        text,
  creado_en     timestamptz not null default now()
);
alter table public.auditoria enable row level security;

create index auditoria_condominio_idx on public.auditoria (condominio_id, creado_en desc);
create index auditoria_registro_idx   on public.auditoria (tabla, registro_id);

-- -----------------------------------------------------------------------------
-- Funciones auxiliares de seguridad (security definer, search_path fijo)
-- -----------------------------------------------------------------------------
create or replace function public.mis_condominios(roles public.rol[] default null)
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select m.condominio_id
  from public.membresias m
  where m.user_id = (select auth.uid())
    and m.activo
    and (roles is null or m.rol = any (roles));
$$;

create or replace function public.tiene_rol(p_condominio uuid, roles public.rol[])
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias m
    where m.user_id = (select auth.uid())
      and m.condominio_id = p_condominio
      and m.activo
      and m.rol = any (roles)
  );
$$;

-- Rol del usuario actual en un condominio (null si no es miembro activo).
create or replace function public.mi_rol(p_condominio uuid)
returns public.rol
language sql
stable
security definer
set search_path = ''
as $$
  select m.rol
  from public.membresias m
  where m.user_id = (select auth.uid())
    and m.condominio_id = p_condominio
    and m.activo;
$$;

-- ¿El usuario actual comparte al menos un condominio con p_usuario?
-- El usuario actual siempre debe tener membresía activa. La de p_usuario debe
-- estar activa, salvo que el usuario actual sea administrador de ese
-- condominio: el administrador ve también a los miembros desactivados (para
-- poder identificarlos y reactivarlos).
create or replace function public.comparte_condominio(p_usuario uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.membresias yo
    join public.membresias otro on otro.condominio_id = yo.condominio_id
    where yo.user_id = (select auth.uid())
      and yo.activo
      and otro.user_id = p_usuario
      and (otro.activo or yo.rol = 'administrador')
  );
$$;

-- -----------------------------------------------------------------------------
-- Auditoría: trigger genérico y protección
-- -----------------------------------------------------------------------------
-- El motivo (p. ej. al reabrir un mes) se pasa con
--   set_config('app.motivo_auditoria', '<motivo>', true)
-- dentro de la misma transacción (lo hace cambiar_estado_periodo).
create or replace function public.registrar_auditoria()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_antes      jsonb;
  v_despues    jsonb;
  v_fila       jsonb;
  v_registro   uuid;
  v_condominio uuid;
begin
  if tg_op in ('UPDATE', 'DELETE') then
    v_antes := to_jsonb(old);
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    v_despues := to_jsonb(new);
  end if;
  if tg_op = 'UPDATE' and v_antes = v_despues then
    return null; -- nada cambió
  end if;

  v_fila := coalesce(v_despues, v_antes);
  v_registro := public.uuid_seguro(coalesce(v_fila ->> 'id', v_fila ->> 'actividad_id'));
  v_condominio := public.uuid_seguro(coalesce(
    v_fila ->> 'condominio_id',
    case when tg_table_name = 'condominios' then v_fila ->> 'id' end
  ));

  insert into public.auditoria (condominio_id, usuario_id, tabla, registro_id, accion, antes, despues, motivo)
  values (
    v_condominio,
    auth.uid(),
    tg_table_name,
    v_registro,
    lower(tg_op),
    v_antes,
    v_despues,
    nullif(current_setting('app.motivo_auditoria', true), '')
  );
  return null;
end;
$$;

create or replace function public.impedir_cambios_auditoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  raise exception 'La auditoría no se puede modificar ni borrar.'
    using errcode = '42501';
end;
$$;

create trigger auditoria_inmutable
  before update or delete on public.auditoria
  for each row execute function public.impedir_cambios_auditoria();

create trigger auditoria_sin_vaciar
  before truncate on public.auditoria
  for each statement execute function public.impedir_cambios_auditoria();

create trigger membresias_auditoria
  after insert or update or delete on public.membresias
  for each row execute function public.registrar_auditoria();

-- condominios: el umbral de alerta, el mes de inicio y el logo afectan los
-- reportes financieros; cualquier cambio queda registrado.
create trigger condominios_auditoria
  after insert or update or delete on public.condominios
  for each row execute function public.registrar_auditoria();

-- -----------------------------------------------------------------------------
-- Perfiles: se crean solos al registrarse un usuario en auth.users
-- -----------------------------------------------------------------------------
create or replace function public.crear_perfil_de_usuario()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.perfiles (id, nombre, correo)
  values (
    new.id,
    coalesce(
      nullif(trim(new.raw_user_meta_data ->> 'nombre'), ''),
      nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''),
      split_part(coalesce(new.email, ''), '@', 1)
    ),
    new.email
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

create trigger al_crear_usuario_crear_perfil
  after insert on auth.users
  for each row execute function public.crear_perfil_de_usuario();

create or replace function public.sincronizar_correo_perfil()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.perfiles set correo = new.email where id = new.id;
  return new;
end;
$$;

create trigger al_cambiar_correo_sincronizar_perfil
  after update of email on auth.users
  for each row
  when (old.email is distinct from new.email)
  execute function public.sincronizar_correo_perfil();

-- -----------------------------------------------------------------------------
-- Membresías: siempre debe quedar al menos un administrador activo
-- -----------------------------------------------------------------------------
create or replace function public.proteger_membresia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'UPDATE'
     and (new.user_id <> old.user_id or new.condominio_id <> old.condominio_id) then
    raise exception 'Una membresía no se puede mover a otro usuario o condominio.';
  end if;

  if old.rol = 'administrador' and old.activo
     and (tg_op = 'DELETE' or new.rol <> 'administrador' or not new.activo) then
    if not exists (
      select 1 from public.membresias m
      where m.condominio_id = old.condominio_id
        and m.id <> old.id
        and m.rol = 'administrador'
        and m.activo
    ) then
      raise exception 'El condominio debe conservar al menos un administrador activo.';
    end if;
  end if;

  if tg_op = 'DELETE' then
    return old;
  end if;
  return new;
end;
$$;

create trigger membresias_proteger
  before update or delete on public.membresias
  for each row execute function public.proteger_membresia();

-- -----------------------------------------------------------------------------
-- Políticas
-- -----------------------------------------------------------------------------
-- condominios: lo ven sus miembros; solo el administrador lo edita.
-- Se crean con la función crear_condominio (migración 0200). Nadie los borra.
create policy condominios_leer on public.condominios
  for select to authenticated
  using (id in (select public.mis_condominios()));

create policy condominios_editar on public.condominios
  for update to authenticated
  using (public.tiene_rol(id, '{administrador}'::public.rol[]))
  with check (public.tiene_rol(id, '{administrador}'::public.rol[]));

-- perfiles: cada quien ve el suyo y los de personas de sus condominios.
create policy perfiles_leer on public.perfiles
  for select to authenticated
  using (id = (select auth.uid()) or public.comparte_condominio(id));

create policy perfiles_editar_propio on public.perfiles
  for update to authenticated
  using (id = (select auth.uid()))
  with check (id = (select auth.uid()));

-- membresias: cada quien ve las suyas; el administrador ve y gestiona las de su condominio.
create policy membresias_leer on public.membresias
  for select to authenticated
  using (user_id = (select auth.uid())
         or public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

create policy membresias_crear on public.membresias
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

create policy membresias_editar on public.membresias
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

-- auditoria: solo lectura para el administrador del condominio.
create policy auditoria_leer on public.auditoria
  for select to authenticated
  using (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

-- -----------------------------------------------------------------------------
-- Privilegios (defensa adicional a RLS)
-- -----------------------------------------------------------------------------
revoke all on public.condominios, public.perfiles, public.membresias, public.auditoria from anon;
-- TRUNCATE no pasa por RLS ni por triggers de fila: nadie lo tiene (tampoco service_role).
revoke truncate on public.condominios, public.perfiles, public.membresias, public.auditoria
  from public, anon, authenticated, service_role;

revoke insert, update, delete on public.condominios from authenticated;
grant update (nombre, logo_path, color, umbral_alerta, anio_inicio, mes_inicio)
  on public.condominios to authenticated;

revoke insert, update, delete on public.perfiles from authenticated;
grant update (nombre, telefono) on public.perfiles to authenticated;

revoke update, delete on public.membresias from authenticated;
grant update (rol, activo) on public.membresias to authenticated;

revoke insert, update, delete, truncate on public.auditoria from authenticated, service_role;

-- Funciones: nada para anon; solo lo necesario para authenticated.
revoke execute on function public.es_servidor()                         from public, anon;
revoke execute on function public.uuid_seguro(text)                     from public, anon;
revoke execute on function public.mis_condominios(public.rol[])         from public, anon;
revoke execute on function public.tiene_rol(uuid, public.rol[])         from public, anon;
revoke execute on function public.mi_rol(uuid)                          from public, anon;
revoke execute on function public.comparte_condominio(uuid)             from public, anon;
grant  execute on function public.es_servidor()                         to authenticated;
grant  execute on function public.uuid_seguro(text)                     to authenticated;
grant  execute on function public.mis_condominios(public.rol[])         to authenticated;
grant  execute on function public.tiene_rol(uuid, public.rol[])         to authenticated;
grant  execute on function public.mi_rol(uuid)                          to authenticated;
grant  execute on function public.comparte_condominio(uuid)             to authenticated;

-- Funciones de trigger: nadie las llama directamente.
revoke execute on function public.actualizar_marca_tiempo()   from public, anon, authenticated;
revoke execute on function public.fijar_autor()               from public, anon, authenticated;
revoke execute on function public.registrar_auditoria()       from public, anon, authenticated;
revoke execute on function public.impedir_cambios_auditoria() from public, anon, authenticated;
revoke execute on function public.crear_perfil_de_usuario()   from public, anon, authenticated;
revoke execute on function public.sincronizar_correo_perfil() from public, anon, authenticated;
revoke execute on function public.proteger_membresia()        from public, anon, authenticated;
