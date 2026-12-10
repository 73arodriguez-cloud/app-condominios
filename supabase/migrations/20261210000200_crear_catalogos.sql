-- =============================================================================
-- Etapa 1 · 2/6 · Catálogos por condominio
-- conceptos_ingreso, cuentas_egreso (con frecuencia), secciones_actividad,
-- carga de catálogos por defecto (docs/CATALOGOS.md), crear_condominio y
-- agregar_miembro.
-- Los catálogos no se borran: se desactivan (activo = false).
-- =============================================================================

create table public.conceptos_ingreso (
  id            uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references public.condominios (id) on delete cascade,
  nombre        text not null check (length(trim(nombre)) between 1 and 120),
  orden         int not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  constraint conceptos_ingreso_nombre_unico unique (condominio_id, nombre),
  constraint conceptos_ingreso_id_condominio unique (id, condominio_id)
);
alter table public.conceptos_ingreso enable row level security;
create index conceptos_ingreso_condominio_idx on public.conceptos_ingreso (condominio_id, orden);

create table public.cuentas_egreso (
  id            uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references public.condominios (id) on delete cascade,
  nombre        text not null check (length(trim(nombre)) between 1 and 120),
  frecuencia    public.frecuencia not null default 'mensual',
  orden         int not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  constraint cuentas_egreso_nombre_unico unique (condominio_id, nombre),
  constraint cuentas_egreso_id_condominio unique (id, condominio_id)
);
alter table public.cuentas_egreso enable row level security;
create index cuentas_egreso_condominio_idx on public.cuentas_egreso (condominio_id, orden);

create table public.secciones_actividad (
  id            uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references public.condominios (id) on delete cascade,
  nombre        text not null check (length(trim(nombre)) between 1 and 120),
  orden         int not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now(),
  constraint secciones_actividad_nombre_unico unique (condominio_id, nombre),
  constraint secciones_actividad_id_condominio unique (id, condominio_id)
);
alter table public.secciones_actividad enable row level security;
create index secciones_actividad_condominio_idx on public.secciones_actividad (condominio_id, orden);

-- Auditoría en catálogos que clasifican dinero
create trigger conceptos_ingreso_auditoria
  after insert or update or delete on public.conceptos_ingreso
  for each row execute function public.registrar_auditoria();

create trigger cuentas_egreso_auditoria
  after insert or update or delete on public.cuentas_egreso
  for each row execute function public.registrar_auditoria();

-- -----------------------------------------------------------------------------
-- Políticas
-- -----------------------------------------------------------------------------
-- Conceptos y cuentas: los ven administrador, capturista y comité (el rol
-- actividades no los necesita). Solo el administrador crea o edita.
create policy conceptos_ingreso_leer on public.conceptos_ingreso
  for select to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista,comite}'::public.rol[]));
create policy conceptos_ingreso_crear on public.conceptos_ingreso
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));
create policy conceptos_ingreso_editar on public.conceptos_ingreso
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

create policy cuentas_egreso_leer on public.cuentas_egreso
  for select to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista,comite}'::public.rol[]));
create policy cuentas_egreso_crear on public.cuentas_egreso
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));
create policy cuentas_egreso_editar on public.cuentas_egreso
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

-- Secciones: las ven todos los miembros; solo el administrador las edita.
create policy secciones_actividad_leer on public.secciones_actividad
  for select to authenticated
  using (condominio_id in (select public.mis_condominios()));
create policy secciones_actividad_crear on public.secciones_actividad
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));
create policy secciones_actividad_editar on public.secciones_actividad
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

revoke all on public.conceptos_ingreso, public.cuentas_egreso, public.secciones_actividad from anon;
revoke delete, truncate on public.conceptos_ingreso, public.cuentas_egreso, public.secciones_actividad from authenticated;
revoke truncate on public.conceptos_ingreso, public.cuentas_egreso, public.secciones_actividad from public, service_role;
-- condominio_id no se puede cambiar después de creado
revoke update on public.conceptos_ingreso, public.cuentas_egreso, public.secciones_actividad from authenticated;
grant update (nombre, orden, activo)             on public.conceptos_ingreso   to authenticated;
grant update (nombre, frecuencia, orden, activo) on public.cuentas_egreso      to authenticated;
grant update (nombre, orden, activo)             on public.secciones_actividad to authenticated;

-- -----------------------------------------------------------------------------
-- Catálogos por defecto (docs/CATALOGOS.md §1, §2, §3)
-- Uso interno: la llaman crear_condominio y el seed. Idempotente.
-- -----------------------------------------------------------------------------
create or replace function public.cargar_catalogos_por_defecto(p_condominio uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.cuentas_egreso (condominio_id, nombre, frecuencia, orden)
  select p_condominio, c.nombre, c.frecuencia::public.frecuencia, c.orden
  from (values
    (1,  'ADMINISTRACION',                                    'mensual'),
    (2,  'VIGILANCIA',                                        'mensual'),
    (3,  'SERVICIO JARDINERIA, LIMPIEZA Y MANTENIMIENTO',     'mensual'),
    (4,  'REC. BASURA',                                       'mensual'),
    (5,  'PODA ARBOLES Y PALMERAS - PLANTAS ORNATO',          'eventual'),
    (6,  'POZO ENERGIA, PERMISOS, MANTENIMIENTO',             'mensual'),
    (7,  'PLANTA TRATADORA ENERGIA, PERMISOS, MANTTO',        'eventual'),
    (8,  'ENERGIA ELECTRICA LUMINARIAS Y AREAS COMUNES',      'bimestral'),
    (9,  'LUZ CASA CLUB Y CASETA',                            'eventual'),
    (10, 'CAJA CHICA',                                        'eventual'),
    (11, 'SISTEMA CONTROL DE ACCESO / TAGS / QR',             'eventual'),
    (12, 'CERCO ELECTRICO MANTENIMIENTO',                     'eventual'),
    (13, 'CAMARAS DE VIGILANCIA INSTALACION Y MANTO',         'eventual'),
    (14, 'GASTOS DE OFICINA (Telefono, Internet, Papeleria)', 'mensual'),
    (15, 'MANTENIMIENTO GENERAL EQUIPO E INSTALACIONES',      'mensual'),
    (16, 'PINTURA DE INSTALACIONES',                          'eventual'),
    (17, 'MANTO SISTEMA RIEGO, FERTILIZANTES Y PLAGAS',       'eventual'),
    (18, 'ALBERCA INSUMOS, MANTENIMIENTO, EQUIPOS',           'eventual'),
    (19, 'MATERIALES, EQUIPO Y HERRAMIENTAS VARIAS',          'mensual'),
    (20, 'PROYECTOS 1',                                       'eventual'),
    (21, 'MANTO SISTEMA ELECTRICO Y LUMINARIAS',              'eventual'),
    (22, 'CASA CLUB MANTO, MOBILIARIO, EQUIPO, DECORACION',   'eventual'),
    (23, 'OTROS',                                             'eventual'),
    (24, 'PROYECTOS 2',                                       'eventual'),
    (25, 'COMISIONES BANCARIAS',                              'mensual'),
    (26, 'IMPUESTOS SAT',                                     'eventual')
  ) as c (orden, nombre, frecuencia)
  on conflict (condominio_id, nombre) do nothing;

  insert into public.conceptos_ingreso (condominio_id, nombre, orden)
  select p_condominio, c.nombre, c.orden
  from (values
    (1,  'Cuotas de mantenimiento'),
    (2,  'Cuotas adelantadas'),
    (3,  'Cuotas extraordinarias'),
    (4,  'Recuperación de cartera de morosidad'),
    (5,  'Renta de arbolada (áreas comunes)'),
    (6,  'Depósitos de reservación arbolada'),
    (7,  'Tags'),
    (8,  'Multas'),
    (9,  'Reparación de daños'),
    (10, 'Depósito en garantía construcciones'),
    (11, 'Otros ingresos')
  ) as c (orden, nombre)
  on conflict (condominio_id, nombre) do nothing;

  insert into public.secciones_actividad (condominio_id, nombre, orden)
  select p_condominio, c.nombre, c.orden
  from (values
    (1, 'Obras y mantenimiento'),
    (2, 'Acciones administrativas ante adeudos'),
    (3, 'Seguimiento a peticiones'),
    (4, 'Proyectos y acuerdos con terceros'),
    (5, 'Recuperación de cartera vencida'),
    (6, 'Otros')
  ) as c (orden, nombre)
  on conflict (condominio_id, nombre) do nothing;
end;
$$;

-- -----------------------------------------------------------------------------
-- crear_condominio(nombre, color, administrador)
--   * Usuario con sesión: solo si ya es administrador de algún condominio; queda
--     como administrador del nuevo (p_administrador se ignora salvo que sea él).
--   * Servidor (service_role / seed): puede indicar p_administrador; si es null
--     el condominio queda sin miembros (útil solo para seed.sql).
-- -----------------------------------------------------------------------------
create or replace function public.crear_condominio(
  p_nombre        text,
  p_color         text default '#1e40af',
  p_administrador uuid default null
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id    uuid;
  v_admin uuid;
begin
  if public.es_servidor() then
    v_admin := coalesce(p_administrador, auth.uid());
  else
    v_admin := auth.uid();
    if v_admin is null then
      raise exception 'Debes iniciar sesión.' using errcode = '42501';
    end if;
    if p_administrador is not null and p_administrador <> v_admin then
      raise exception 'Solo puedes crear condominios a tu nombre.' using errcode = '42501';
    end if;
    if not exists (
      select 1 from public.membresias m
      where m.user_id = v_admin and m.rol = 'administrador' and m.activo
    ) then
      raise exception 'Solo un administrador puede crear condominios nuevos.' using errcode = '42501';
    end if;
  end if;

  insert into public.condominios (nombre, color)
  values (trim(p_nombre), coalesce(nullif(trim(p_color), ''), '#1e40af'))
  returning id into v_id;

  if v_admin is not null then
    insert into public.membresias (user_id, condominio_id, rol)
    values (v_admin, v_id, 'administrador');
  end if;

  perform public.cargar_catalogos_por_defecto(v_id);
  return v_id;
end;
$$;

-- -----------------------------------------------------------------------------
-- agregar_miembro(condominio, correo, rol)
-- El administrador da acceso a una cuenta YA existente. Si la persona ya era
-- miembro, se actualiza su rol y se reactiva. La cuenta nueva la crea el
-- servidor con service_role (invitación por correo) antes de llamar a esta función.
-- -----------------------------------------------------------------------------
create or replace function public.agregar_miembro(
  p_condominio uuid,
  p_correo     text,
  p_rol        public.rol
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_usuario  uuid;
  v_membresia uuid;
begin
  if not (public.es_servidor()
          or public.tiene_rol(p_condominio, '{administrador}'::public.rol[])) then
    raise exception 'Solo el administrador puede agregar personas al condominio.'
      using errcode = '42501';
  end if;

  select u.id into v_usuario
  from auth.users u
  where lower(u.email) = lower(trim(p_correo))
  limit 1;

  if v_usuario is null then
    raise exception 'No existe una cuenta con el correo %.', trim(p_correo)
      using errcode = 'P0002', hint = 'usuario_no_existe';
  end if;

  insert into public.membresias (user_id, condominio_id, rol, activo)
  values (v_usuario, p_condominio, p_rol, true)
  on conflict (user_id, condominio_id)
    do update set rol = excluded.rol, activo = true
  returning id into v_membresia;

  return v_membresia;
end;
$$;

revoke execute on function public.cargar_catalogos_por_defecto(uuid) from public, anon, authenticated;
revoke execute on function public.crear_condominio(text, text, uuid) from public, anon;
grant  execute on function public.crear_condominio(text, text, uuid) to authenticated;
revoke execute on function public.agregar_miembro(uuid, text, public.rol) from public, anon;
grant  execute on function public.agregar_miembro(uuid, text, public.rol) to authenticated;
