-- =============================================================================
-- Etapa 1 · 4/6 · Bitácora de actividades
--
-- DECISIÓN (montos y rol actividades): el dinero de una actividad
-- (monto_informativo y movimiento_id) vive en una tabla aparte,
-- `actividades_finanzas`, que el rol `actividades` no puede leer (no tiene
-- política). La tabla `actividades` no tiene ninguna columna de dinero, así que
-- un `select *` nunca puede filtrar montos, falle lo que falle en la interfaz.
-- Se descartaron: (a) privilegios por columna, porque en Postgres aplican al rol
-- de base `authenticated` y no distinguen el rol de la app; (b) una vista
-- security_invoker, porque la tabla de abajo seguiría siendo legible.
-- =============================================================================

create table public.actividades (
  id             uuid primary key default gen_random_uuid(),
  condominio_id  uuid not null references public.condominios (id) on delete cascade,
  periodo_id     uuid not null,
  fecha          date not null,
  seccion_id     uuid not null,
  titulo         text not null check (length(trim(titulo)) between 1 and 200),
  descripcion    text,
  orden          int not null default 0,
  estado         public.estado_actividad not null default 'borrador',
  creado_por     uuid references auth.users (id) on delete set null,
  creado_en      timestamptz not null default now(),
  actualizado_en timestamptz not null default now(),
  constraint actividades_id_condominio unique (id, condominio_id),
  constraint actividades_periodo_fk
    foreign key (periodo_id, condominio_id) references public.periodos (id, condominio_id),
  constraint actividades_seccion_fk
    foreign key (seccion_id, condominio_id) references public.secciones_actividad (id, condominio_id)
);
alter table public.actividades enable row level security;
create index actividades_condominio_idx on public.actividades (condominio_id);
create index actividades_periodo_idx    on public.actividades (periodo_id, seccion_id, orden);
create index actividades_fecha_idx      on public.actividades (condominio_id, fecha);
create index actividades_autor_idx      on public.actividades (creado_por);

-- Dinero de la actividad: SOLO administrador, capturista y (meses cerrados) comité.
create table public.actividades_finanzas (
  actividad_id      uuid primary key,
  condominio_id     uuid not null,
  monto_informativo numeric(14,2) check (monto_informativo is null or monto_informativo > 0),
  movimiento_id     uuid,
  actualizado_en    timestamptz not null default now(),
  constraint actividades_finanzas_actividad_fk
    foreign key (actividad_id, condominio_id) references public.actividades (id, condominio_id) on delete cascade,
  constraint actividades_finanzas_movimiento_fk
    foreign key (movimiento_id, condominio_id) references public.movimientos (id, condominio_id)
    on delete set null (movimiento_id)
);
alter table public.actividades_finanzas enable row level security;
create index actividades_finanzas_condominio_idx on public.actividades_finanzas (condominio_id);
create index actividades_finanzas_movimiento_idx on public.actividades_finanzas (movimiento_id) where movimiento_id is not null;

-- Ruta en Storage: evidencias/{condominio_id}/{actividad_id}/{archivo}
create table public.evidencias (
  id             uuid primary key default gen_random_uuid(),
  condominio_id  uuid not null,
  actividad_id   uuid not null,
  storage_path   text not null,
  tipo           public.tipo_evidencia not null default 'foto',
  pie            text,
  orden          int not null default 0,
  nombre_archivo text,
  tipo_contenido text,
  tamano_bytes   bigint check (tamano_bytes is null or tamano_bytes >= 0),
  subido_por     uuid references auth.users (id) on delete set null,
  creado_en      timestamptz not null default now(),
  constraint evidencias_ruta_unica unique (storage_path),
  constraint evidencias_actividad_fk
    foreign key (actividad_id, condominio_id) references public.actividades (id, condominio_id) on delete cascade,
  constraint evidencias_ruta_en_su_carpeta
    check (storage_path like condominio_id::text || '/' || actividad_id::text || '/%')
);
alter table public.evidencias enable row level security;
create index evidencias_condominio_idx on public.evidencias (condominio_id);
create index evidencias_actividad_idx  on public.evidencias (actividad_id, orden);

-- -----------------------------------------------------------------------------
-- Borrado de actividades vinculadas a dinero (auditoría M3)
-- Una actividad con fila en actividades_finanzas (monto o movimiento vinculado)
-- solo la borran el administrador, el capturista o el servidor. Así el rol
-- actividades no puede, borrando la actividad, arrastrar en cascada datos de
-- dinero que ni siquiera puede ver. El mensaje no revela el monto.
-- -----------------------------------------------------------------------------
create or replace function public.proteger_borrado_actividad()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.es_servidor()
     and not public.tiene_rol(old.condominio_id, '{administrador,capturista}'::public.rol[])
     and exists (select 1 from public.actividades_finanzas f where f.actividad_id = old.id) then
    raise exception 'Esta actividad ya está vinculada a las finanzas del condominio. Pide al administrador que la borre.'
      using errcode = 'P0001', hint = 'actividad_vinculada';
  end if;
  return old;
end;
$$;

-- -----------------------------------------------------------------------------
-- Movimiento vinculado a una actividad: mismo condominio y mismo mes
-- (hint movimiento_otro_mes). Se revisa en los tres lados del vínculo:
--   * actividades_finanzas (before insert/update): al vincular o cambiar el
--     movimiento.
--   * actividades y movimientos (after update, solo si cambió periodo_id): al
--     cambiar la fecha a otro mes con un vínculo existente.
-- El mensaje no revela montos (lo puede ver el rol actividades al mover la
-- fecha de su actividad). Desvincular (movimiento_id = null) siempre se permite;
-- también el "set null" automático cuando se borra el movimiento.
-- -----------------------------------------------------------------------------
create or replace function public.revisar_vinculo_actividad_movimiento()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_table_name = 'actividades_finanzas' then
    if new.movimiento_id is null then
      return new;
    end if;
    if not exists (
      select 1
      from public.actividades a
      join public.movimientos m on m.id = new.movimiento_id
      where a.id = new.actividad_id
        and a.condominio_id = new.condominio_id
        and m.condominio_id = new.condominio_id
        and m.periodo_id = a.periodo_id
    ) then
      raise exception 'El movimiento vinculado debe ser del mismo mes y condominio que la actividad.'
        using errcode = 'P0001', hint = 'movimiento_otro_mes';
    end if;
    return new;

  elsif tg_table_name = 'actividades' then
    if exists (
      select 1
      from public.actividades_finanzas f
      join public.movimientos m on m.id = f.movimiento_id
      where f.actividad_id = new.id
        and m.periodo_id <> new.periodo_id
    ) then
      raise exception 'Esta actividad está vinculada a un movimiento de otro mes: no se puede cambiar a este mes. Pide al administrador que la desvincule primero.'
        using errcode = 'P0001', hint = 'movimiento_otro_mes';
    end if;
    return null;

  elsif tg_table_name = 'movimientos' then
    if exists (
      select 1
      from public.actividades_finanzas f
      join public.actividades a on a.id = f.actividad_id
      where f.movimiento_id = new.id
        and a.periodo_id <> new.periodo_id
    ) then
      raise exception 'Este movimiento está vinculado a una actividad de otro mes: no se puede cambiar a este mes. Desvincúlalo primero.'
        using errcode = 'P0001', hint = 'movimiento_otro_mes';
    end if;
    return null;
  end if;

  raise exception 'Tabla sin regla de vínculo: %', tg_table_name;
end;
$$;

-- -----------------------------------------------------------------------------
-- Triggers
-- -----------------------------------------------------------------------------
create trigger actividades_05_autor
  before insert or update on public.actividades
  for each row execute function public.fijar_autor('creado_por');
create trigger actividades_10_periodo
  before insert or update on public.actividades
  for each row execute function public.asignar_periodo_por_fecha();
create trigger actividades_20_candado
  before insert or update or delete on public.actividades
  for each row execute function public.bloquear_periodo_no_editable();
create trigger actividades_30_marca_tiempo
  before update on public.actividades
  for each row execute function public.actualizar_marca_tiempo();
create trigger actividades_40_proteger_borrado
  before delete on public.actividades
  for each row execute function public.proteger_borrado_actividad();
create trigger actividades_auditoria
  after insert or update or delete on public.actividades
  for each row execute function public.registrar_auditoria();

create trigger actividades_vinculo_mismo_mes
  after update on public.actividades
  for each row when (old.periodo_id is distinct from new.periodo_id)
  execute function public.revisar_vinculo_actividad_movimiento();
create trigger movimientos_vinculo_mismo_mes
  after update on public.movimientos
  for each row when (old.periodo_id is distinct from new.periodo_id)
  execute function public.revisar_vinculo_actividad_movimiento();

create trigger actividades_finanzas_10_vinculo
  before insert or update on public.actividades_finanzas
  for each row execute function public.revisar_vinculo_actividad_movimiento();
create trigger actividades_finanzas_20_candado
  before insert or update or delete on public.actividades_finanzas
  for each row execute function public.bloquear_periodo_no_editable();
create trigger actividades_finanzas_30_marca_tiempo
  before update on public.actividades_finanzas
  for each row execute function public.actualizar_marca_tiempo();
create trigger actividades_finanzas_auditoria
  after insert or update or delete on public.actividades_finanzas
  for each row execute function public.registrar_auditoria();

create trigger evidencias_05_autor
  before insert or update on public.evidencias
  for each row execute function public.fijar_autor('subido_por');
create trigger evidencias_20_candado
  before insert or update or delete on public.evidencias
  for each row execute function public.bloquear_periodo_no_editable();

-- -----------------------------------------------------------------------------
-- Funciones de acceso (también las usan las políticas de Storage)
-- -----------------------------------------------------------------------------
-- Ver: administrador y capturista todas; rol actividades las suyas y las "lista";
-- comité solo las "lista" de meses cerrados.
create or replace function public.puede_ver_actividad(p_condominio uuid, p_actividad uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.actividades a
    join public.periodos p on p.id = a.periodo_id
    where a.id = p_actividad
      and a.condominio_id = p_condominio
      and (
        public.tiene_rol(a.condominio_id, '{administrador,capturista}'::public.rol[])
        or (public.tiene_rol(a.condominio_id, '{actividades}'::public.rol[])
            and (a.creado_por = (select auth.uid()) or a.estado = 'lista'))
        or (public.tiene_rol(a.condominio_id, '{comite}'::public.rol[])
            and a.estado = 'lista' and p.estado = 'cerrado')
      )
  );
$$;

-- Gestionar (sin mirar el estado del mes): administrador y capturista cualquiera;
-- rol actividades solo las que creó.
create or replace function public.puede_gestionar_actividad(p_condominio uuid, p_actividad uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.actividades a
    where a.id = p_actividad
      and a.condominio_id = p_condominio
      and (
        public.tiene_rol(a.condominio_id, '{administrador,capturista}'::public.rol[])
        or (public.tiene_rol(a.condominio_id, '{actividades}'::public.rol[])
            and a.creado_por = (select auth.uid()))
      )
  );
$$;

-- Editar archivos (Storage): gestionar + el mes admite cambios para ese usuario.
create or replace function public.puede_editar_actividad(p_condominio uuid, p_actividad uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.actividades a
    join public.periodos p on p.id = a.periodo_id
    where a.id = p_actividad
      and a.condominio_id = p_condominio
      and public.puede_gestionar_actividad(p_condominio, p_actividad)
      and (
        p.estado = 'abierto'
        or (p.estado = 'en_revision' and public.tiene_rol(a.condominio_id, '{administrador}'::public.rol[]))
      )
  );
$$;

-- ¿El usuario actual puede BORRAR esta actividad? (RPC para la app: se consulta
-- antes de borrar las fotos de Storage). Reúne las tres reglas del borrado:
--   1. política actividades_borrar (admin/capturista cualquiera; rol actividades
--      solo las suyas en borrador),
--   2. trigger actividades_40_proteger_borrado (rol actividades no borra si hay
--      fila en actividades_finanzas),
--   3. candado de mes (abierto: sí · en_revision: solo administrador · cerrado: nadie).
-- Solo devuelve true/false: no revela montos. Para actividades de otro
-- condominio (o inexistentes) devuelve false.
create or replace function public.puede_borrar_actividad(p_actividad uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.actividades a
    join public.periodos p on p.id = a.periodo_id
    where a.id = p_actividad
      and (
        public.tiene_rol(a.condominio_id, '{administrador,capturista}'::public.rol[])
        or (public.tiene_rol(a.condominio_id, '{actividades}'::public.rol[])
            and a.creado_por = (select auth.uid())
            and a.estado = 'borrador'
            and not exists (select 1 from public.actividades_finanzas f
                            where f.actividad_id = a.id))
      )
      and (
        p.estado = 'abierto'
        or (p.estado = 'en_revision'
            and public.tiene_rol(a.condominio_id, '{administrador}'::public.rol[]))
      )
  );
$$;

-- -----------------------------------------------------------------------------
-- Políticas
-- -----------------------------------------------------------------------------
create policy actividades_leer on public.actividades
  for select to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{actividades}'::public.rol[])
        and (creado_por = (select auth.uid()) or estado = 'lista'))
    or (public.tiene_rol(condominio_id, '{comite}'::public.rol[])
        and estado = 'lista' and public.periodo_publicado(periodo_id))
  );
create policy actividades_crear on public.actividades
  for insert to authenticated
  with check (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{actividades}'::public.rol[])
        and creado_por = (select auth.uid()))
  );
create policy actividades_editar on public.actividades
  for update to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{actividades}'::public.rol[])
        and creado_por = (select auth.uid()))
  )
  with check (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{actividades}'::public.rol[])
        and creado_por = (select auth.uid()))
  );
-- Rol actividades: solo borra SUS actividades en borrador (y, por el trigger
-- actividades_40_proteger_borrado, solo si no están vinculadas a dinero).
create policy actividades_borrar on public.actividades
  for delete to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{actividades}'::public.rol[])
        and creado_por = (select auth.uid())
        and estado = 'borrador')
  );

-- actividades_finanzas: sin política para el rol actividades => 0 filas siempre.
create policy actividades_finanzas_leer on public.actividades_finanzas
  for select to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{comite}'::public.rol[])
        and public.puede_ver_actividad(condominio_id, actividad_id))
  );
create policy actividades_finanzas_crear on public.actividades_finanzas
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy actividades_finanzas_editar on public.actividades_finanzas
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy actividades_finanzas_borrar on public.actividades_finanzas
  for delete to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));

-- evidencias: política propia (no depende solo del padre)
create policy evidencias_leer on public.evidencias
  for select to authenticated
  using (public.puede_ver_actividad(condominio_id, actividad_id));
create policy evidencias_crear on public.evidencias
  for insert to authenticated
  with check (public.puede_gestionar_actividad(condominio_id, actividad_id));
create policy evidencias_editar on public.evidencias
  for update to authenticated
  using (public.puede_gestionar_actividad(condominio_id, actividad_id))
  with check (public.puede_gestionar_actividad(condominio_id, actividad_id));
create policy evidencias_borrar on public.evidencias
  for delete to authenticated
  using (public.puede_gestionar_actividad(condominio_id, actividad_id));

-- -----------------------------------------------------------------------------
-- Privilegios
-- -----------------------------------------------------------------------------
revoke all on public.actividades, public.actividades_finanzas, public.evidencias from anon;
-- TRUNCATE no pasa por RLS ni por los candados de periodo: nadie lo tiene.
revoke truncate on public.actividades, public.actividades_finanzas, public.evidencias
  from public, anon, authenticated, service_role;

revoke update on public.actividades from authenticated;
grant update (periodo_id, fecha, seccion_id, titulo, descripcion, orden, estado)
  on public.actividades to authenticated;

revoke update on public.actividades_finanzas from authenticated;
grant update (monto_informativo, movimiento_id) on public.actividades_finanzas to authenticated;

revoke update on public.evidencias from authenticated;
grant update (tipo, pie, orden) on public.evidencias to authenticated;

revoke execute on function public.puede_ver_actividad(uuid, uuid)       from public, anon;
revoke execute on function public.puede_gestionar_actividad(uuid, uuid) from public, anon;
revoke execute on function public.puede_editar_actividad(uuid, uuid)    from public, anon;
grant  execute on function public.puede_ver_actividad(uuid, uuid)       to authenticated;
grant  execute on function public.puede_gestionar_actividad(uuid, uuid) to authenticated;
grant  execute on function public.puede_editar_actividad(uuid, uuid)    to authenticated;
revoke execute on function public.puede_borrar_actividad(uuid)          from public, anon;
grant  execute on function public.puede_borrar_actividad(uuid)          to authenticated;

revoke execute on function public.proteger_borrado_actividad()           from public, anon, authenticated;
revoke execute on function public.revisar_vinculo_actividad_movimiento() from public, anon, authenticated;
