-- =============================================================================
-- Etapa 1 · 3/6 · Periodos, movimientos y comprobantes
--   * Un periodo por (condominio, año, mes). Estados abierto -> en_revision -> cerrado.
--   * El estado solo cambia con la función cambiar_estado_periodo (privilegios de columna).
--   * Cerrado: nadie modifica movimientos ni comprobantes (trigger, incluso service_role).
--   * En revisión: solo el administrador corrige (y el servidor).
--   * El comité ve movimientos y comprobantes SOLO de periodos cerrados.
--   * El rol actividades no tiene ninguna política sobre estas tablas (0 filas).
--   * Saldo inicial encadenado: solo el primer mes se captura a mano (DECISIONES #18).
--   * periodos_estado: vista de solo lectura (DECISIONES #17).
-- =============================================================================

create table public.periodos (
  id                 uuid primary key default gen_random_uuid(),
  condominio_id      uuid not null references public.condominios (id) on delete cascade,
  anio               int not null check (anio between 2000 and 2100),
  mes                int not null check (mes between 1 and 12),
  saldo_inicial      numeric(14,2) not null default 0,
  saldo_banco_cierre numeric(14,2),
  estado             public.estado_periodo not null default 'abierto',
  cerrado_por        uuid references auth.users (id) on delete set null,
  cerrado_en         timestamptz,
  creado_en          timestamptz not null default now(),
  actualizado_en     timestamptz not null default now(),
  constraint periodos_un_mes_por_condominio unique (condominio_id, anio, mes),
  constraint periodos_id_condominio unique (id, condominio_id)
);
alter table public.periodos enable row level security;
create index periodos_condominio_idx on public.periodos (condominio_id, anio, mes);

create table public.movimientos (
  id                            uuid primary key default gen_random_uuid(),
  condominio_id                 uuid not null references public.condominios (id) on delete cascade,
  periodo_id                    uuid not null,
  fecha                         date not null,
  tipo                          public.tipo_movimiento not null,
  descripcion                   text not null check (length(trim(descripcion)) between 1 and 500),
  monto                         numeric(14,2) not null check (monto > 0),
  concepto_ingreso_id           uuid,
  cuenta_egreso_id              uuid,
  unidad                        text,
  proveedor                     text,
  referencia                    text,
  notas                         text,
  origen                        public.origen_movimiento not null default 'manual',
  importacion_id                uuid, -- la tabla importaciones llega en la Etapa 2 (FK entonces)
  huella                        text,
  revisado_duplicado            boolean not null default false,
  justificacion_sin_comprobante text,
  creado_por                    uuid references auth.users (id) on delete set null,
  creado_en                     timestamptz not null default now(),
  actualizado_en                timestamptz not null default now(),
  constraint movimientos_id_condominio unique (id, condominio_id),
  constraint movimientos_periodo_fk
    foreign key (periodo_id, condominio_id) references public.periodos (id, condominio_id),
  constraint movimientos_concepto_fk
    foreign key (concepto_ingreso_id, condominio_id) references public.conceptos_ingreso (id, condominio_id),
  constraint movimientos_cuenta_fk
    foreign key (cuenta_egreso_id, condominio_id) references public.cuentas_egreso (id, condominio_id),
  -- ingreso -> solo concepto; egreso -> solo cuenta; null = sin clasificar
  constraint movimientos_clasificacion_coherente check (
    (tipo = 'ingreso' and cuenta_egreso_id is null)
    or (tipo = 'egreso' and concepto_ingreso_id is null)
  )
);
alter table public.movimientos enable row level security;
create index movimientos_condominio_idx on public.movimientos (condominio_id);
create index movimientos_periodo_idx    on public.movimientos (periodo_id, fecha);
create index movimientos_fecha_idx      on public.movimientos (condominio_id, fecha);
create index movimientos_huella_idx     on public.movimientos (condominio_id, huella);
create index movimientos_cuenta_idx     on public.movimientos (cuenta_egreso_id) where cuenta_egreso_id is not null;
create index movimientos_concepto_idx   on public.movimientos (concepto_ingreso_id) where concepto_ingreso_id is not null;

-- Ruta en Storage: comprobantes/{condominio_id}/{movimiento_id}/{archivo}
create table public.comprobantes (
  id             uuid primary key default gen_random_uuid(),
  condominio_id  uuid not null,
  movimiento_id  uuid not null,
  storage_path   text not null,
  tipo           public.tipo_comprobante not null default 'factura',
  nombre_archivo text,
  tipo_contenido text,
  tamano_bytes   bigint check (tamano_bytes is null or tamano_bytes >= 0),
  subido_por     uuid references auth.users (id) on delete set null,
  creado_en      timestamptz not null default now(),
  constraint comprobantes_ruta_unica unique (storage_path),
  constraint comprobantes_movimiento_fk
    foreign key (movimiento_id, condominio_id) references public.movimientos (id, condominio_id) on delete cascade,
  constraint comprobantes_ruta_en_su_carpeta
    check (storage_path like condominio_id::text || '/' || movimiento_id::text || '/%')
);
alter table public.comprobantes enable row level security;
create index comprobantes_condominio_idx on public.comprobantes (condominio_id);
create index comprobantes_movimiento_idx on public.comprobantes (movimiento_id);

-- -----------------------------------------------------------------------------
-- Funciones auxiliares de periodo
-- Las que puede llamar un usuario con sesión devuelven false para periodos de
-- condominios donde no es miembro activo: no revelan nada de condominios ajenos.
-- -----------------------------------------------------------------------------
create or replace function public.periodo_abierto(p_periodo uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.periodos p
    where p.id = p_periodo
      and p.estado = 'abierto'
      and (public.es_servidor()
           or public.tiene_rol(p.condominio_id, '{administrador,capturista,actividades,comite}'::public.rol[]))
  );
$$;

-- "Publicado" = cerrado (aprobado). Es lo único que ve el comité.
create or replace function public.periodo_publicado(p_periodo uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.periodos p
    where p.id = p_periodo
      and p.estado = 'cerrado'
      and (public.es_servidor()
           or public.tiene_rol(p.condominio_id, '{administrador,capturista,actividades,comite}'::public.rol[]))
  );
$$;

-- ¿El usuario actual puede modificar datos de este periodo con alguno de p_roles?
-- abierto: cualquiera de p_roles · en_revision: solo administrador · cerrado: nadie.
-- (Ya filtra por tiene_rol: para un condominio ajeno siempre es false.)
create or replace function public.periodo_editable(p_periodo uuid, p_roles public.rol[])
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.periodos p
    where p.id = p_periodo
      and (
        (p.estado = 'abierto' and public.tiene_rol(p.condominio_id, p_roles))
        or (p.estado = 'en_revision' and public.tiene_rol(p.condominio_id, '{administrador}'::public.rol[]))
      )
  );
$$;

-- Lanza error si el periodo no admite cambios para el usuario actual.
create or replace function public.revisar_periodo_modificable(p_periodo uuid)
returns void
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_estado     public.estado_periodo;
  v_condominio uuid;
  v_anio       int;
  v_mes        int;
begin
  if p_periodo is null then
    return;
  end if;
  select p.estado, p.condominio_id, p.anio, p.mes
    into v_estado, v_condominio, v_anio, v_mes
  from public.periodos p where p.id = p_periodo;
  if not found then
    return; -- la llave foránea se encarga
  end if;

  if v_estado = 'cerrado' then
    raise exception 'El mes %/% está cerrado y no se puede modificar. Solo el administrador puede reabrirlo.', lpad(v_mes::text, 2, '0'), v_anio
      using errcode = 'P0001', hint = 'periodo_cerrado';
  end if;

  if v_estado = 'en_revision'
     and not public.es_servidor()
     and not public.tiene_rol(v_condominio, '{administrador}'::public.rol[]) then
    raise exception 'El mes %/% está en revisión del comité: solo el administrador puede corregirlo.', lpad(v_mes::text, 2, '0'), v_anio
      using errcode = 'P0001', hint = 'periodo_en_revision';
  end if;
end;
$$;

-- Periodo al que pertenece una fila de las tablas con candado de periodo.
create or replace function public.periodo_de_fila(p_tabla text, p_fila jsonb)
returns uuid
language plpgsql stable security definer set search_path = ''
as $$
declare
  v uuid;
begin
  if p_fila is null then
    return null;
  end if;
  if p_tabla in ('movimientos', 'actividades') then
    return (p_fila ->> 'periodo_id')::uuid;
  elsif p_tabla = 'comprobantes' then
    select m.periodo_id into v from public.movimientos m where m.id = (p_fila ->> 'movimiento_id')::uuid;
  elsif p_tabla in ('evidencias', 'actividades_finanzas') then
    select a.periodo_id into v from public.actividades a where a.id = (p_fila ->> 'actividad_id')::uuid;
  else
    raise exception 'Tabla sin regla de periodo: %', p_tabla;
  end if;
  return v; -- null si el padre ya se borró en cascada (el padre ya fue validado)
end;
$$;

-- Trigger genérico (before insert/update/delete): candado por estado del periodo.
create or replace function public.bloquear_periodo_no_editable()
returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if tg_op in ('UPDATE', 'DELETE') then
    perform public.revisar_periodo_modificable(public.periodo_de_fila(tg_table_name, to_jsonb(old)));
  end if;
  if tg_op in ('INSERT', 'UPDATE') then
    perform public.revisar_periodo_modificable(public.periodo_de_fila(tg_table_name, to_jsonb(new)));
    return new;
  end if;
  return old;
end;
$$;

-- Trigger genérico (movimientos y actividades): el periodo corresponde al mes de
-- la fecha y al mismo condominio. Si periodo_id viene vacío, se asigna solo.
-- `fecha` es date: el cliente debe mandar la fecha ya en hora de México
-- (America/Mexico_City), como la muestra la pantalla.
create or replace function public.asignar_periodo_por_fecha()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_anio int;
  v_mes  int;
  v_p    public.periodos;
begin
  v_anio := extract(year from new.fecha)::int;
  v_mes  := extract(month from new.fecha)::int;

  if tg_op = 'UPDATE' and new.condominio_id <> old.condominio_id then
    raise exception 'No se puede mover un registro a otro condominio.';
  end if;

  if new.periodo_id is null then
    select * into v_p from public.periodos p
    where p.condominio_id = new.condominio_id and p.anio = v_anio and p.mes = v_mes;
    if not found then
      raise exception 'No existe el mes %/% en este condominio. Pide al administrador que lo abra.', lpad(v_mes::text, 2, '0'), v_anio
        using errcode = 'P0001', hint = 'periodo_no_existe';
    end if;
    new.periodo_id := v_p.id;
  else
    select * into v_p from public.periodos p
    where p.id = new.periodo_id and p.condominio_id = new.condominio_id;
    if not found then
      raise exception 'El mes indicado no pertenece a este condominio.' using errcode = 'P0001';
    end if;
    if v_p.anio <> v_anio or v_p.mes <> v_mes then
      raise exception 'La fecha % no corresponde al mes %/%.', to_char(new.fecha, 'DD/MM/YYYY'), lpad(v_p.mes::text, 2, '0'), v_p.anio
        using errcode = 'P0001', hint = 'fecha_fuera_de_periodo';
    end if;
  end if;
  return new;
end;
$$;

-- Huella para detectar duplicados e importaciones repetidas:
--   fecha | tipo | monto | referencia (o descripción si no hay referencia), en minúsculas.
-- Se calcula si viene vacía; en movimientos manuales se recalcula en cada cambio.
create or replace function public.calcular_huella_movimiento()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.huella is null or (tg_op = 'UPDATE' and new.origen = 'manual') then
    new.huella := to_char(new.fecha, 'YYYY-MM-DD') || '|' || new.tipo::text || '|' || new.monto::text || '|'
      || lower(regexp_replace(trim(coalesce(nullif(trim(new.referencia), ''), new.descripcion)), '\s+', ' ', 'g'));
  end if;
  return new;
end;
$$;

-- "Es correcto" (revisado_duplicado) vale solo para los datos que se revisaron:
-- si cambia fecha, monto, tipo o descripción, la marca se borra y el movimiento
-- vuelve a revisarse como posible duplicado. Si esos campos no cambian, se
-- respeta lo que mande el UPDATE (así se puede marcar "Es correcto").
create or replace function public.reiniciar_revision_duplicado()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if new.fecha       is distinct from old.fecha
     or new.monto       is distinct from old.monto
     or new.tipo        is distinct from old.tipo
     or new.descripcion is distinct from old.descripcion then
    new.revisado_duplicado := false;
  end if;
  return new;
end;
$$;

-- Periodos: un mes cerrado no cambia (solo se reabre con cambiar_estado_periodo).
create or replace function public.proteger_periodo()
returns trigger
language plpgsql set search_path = ''
as $$
begin
  if tg_op = 'DELETE' then
    raise exception 'Los meses no se borran.' using errcode = '42501';
  end if;
  if new.condominio_id <> old.condominio_id or new.anio <> old.anio or new.mes <> old.mes then
    raise exception 'No se puede cambiar el condominio, año o mes de un periodo.';
  end if;
  if old.estado = 'cerrado' and new.estado = 'cerrado' then
    raise exception 'El mes %/% está cerrado y no se puede modificar.', lpad(old.mes::text, 2, '0'), old.anio
      using errcode = 'P0001', hint = 'periodo_cerrado';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Saldo inicial encadenado (Regla #3: saldo inicial = saldo final del mes anterior)
--   * Solo el PRIMER mes del condominio lleva saldo inicial capturado a mano.
--   * En los demás, al crear el mes se copia el saldo final del mes anterior; no
--     se puede escribir otro valor (hint saldo_inicial_automatico).
--   * Los meses van seguidos (se valida al crear un mes):
--       - no se crea un mes anterior al primero del condominio
--         (hint mes_anterior_al_inicio);
--       - si ya hay meses, el nuevo debe ser exactamente el siguiente al último
--         (hint mes_no_consecutivo).
--     Un mes que ya existe no se rechaza aquí: lo detiene la restricción única
--     (así `insert ... on conflict do nothing` del seed sigue funcionando).
--   * Al CERRAR un mes, el saldo inicial del mes siguiente (si existe y no está
--     cerrado) se actualiza solo. Si el siguiente ya está cerrado y el saldo
--     cambió, el cierre se rechaza (hint siguiente_mes_cerrado): primero hay que
--     reabrir el mes siguiente. Ver cambiar_estado_periodo.
-- -----------------------------------------------------------------------------

-- Saldo final calculado de un periodo: saldo inicial + ingresos − egresos.
-- Uso interno (triggers y cambiar_estado_periodo): no la llama el cliente.
create or replace function public.saldo_final_periodo(p_periodo uuid)
returns numeric(14,2)
language sql security definer set search_path = ''
as $$
  select (
    p.saldo_inicial
    + coalesce((select sum(m.monto) from public.movimientos m
                where m.periodo_id = p.id and m.tipo = 'ingreso'), 0)
    - coalesce((select sum(m.monto) from public.movimientos m
                where m.periodo_id = p.id and m.tipo = 'egreso'), 0)
  )::numeric(14,2)
  from public.periodos p
  where p.id = p_periodo;
$$;

-- Id del mes inmediato anterior (o siguiente, p_desplazamiento = 1) del mismo condominio.
create or replace function public.periodo_vecino(p_condominio uuid, p_anio int, p_mes int, p_desplazamiento int)
returns uuid
language sql stable security definer set search_path = ''
as $$
  select p.id
  from public.periodos p
  where p.condominio_id = p_condominio
    and p.anio * 12 + (p.mes - 1) = p_anio * 12 + (p_mes - 1) + p_desplazamiento;
$$;

create or replace function public.fijar_saldo_inicial()
returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  v_anterior uuid;
  v_esperado numeric(14,2);
  v_anio_ant int;
  v_mes_ant  int;
  v_nuevo    int; -- mes como número consecutivo: anio * 12 + (mes - 1)
  v_primero  int;
  v_ultimo   int;
begin
  if tg_op = 'UPDATE' and new.saldo_inicial is not distinct from old.saldo_inicial then
    return new;
  end if;

  v_anio_ant := case when new.mes = 1 then new.anio - 1 else new.anio end;
  v_mes_ant  := case when new.mes = 1 then 12 else new.mes - 1 end;

  -- Meses seguidos (solo al crear; anio/mes no se pueden cambiar después).
  if tg_op = 'INSERT' then
    v_nuevo := new.anio * 12 + (new.mes - 1);
    select min(p.anio * 12 + (p.mes - 1)), max(p.anio * 12 + (p.mes - 1))
      into v_primero, v_ultimo
    from public.periodos p
    where p.condominio_id = new.condominio_id;

    if v_ultimo is not null then
      if v_nuevo < v_primero then
        raise exception 'El primer mes de este condominio es %/%: no se pueden abrir meses anteriores.',
          lpad((v_primero % 12 + 1)::text, 2, '0'), v_primero / 12
          using errcode = 'P0001', hint = 'mes_anterior_al_inicio';
      elsif v_nuevo > v_ultimo + 1 then
        raise exception 'El último mes abierto es %/%: el siguiente debe ser %/% (los meses van seguidos).',
          lpad((v_ultimo % 12 + 1)::text, 2, '0'), v_ultimo / 12,
          lpad(((v_ultimo + 1) % 12 + 1)::text, 2, '0'), (v_ultimo + 1) / 12
          using errcode = 'P0001', hint = 'mes_no_consecutivo';
      end if;
      -- v_nuevo entre el primero y el último: ya existe (no hay huecos);
      -- lo rechaza la restricción periodos_un_mes_por_condominio.
    end if;
  end if;

  v_anterior := public.periodo_vecino(new.condominio_id, new.anio, new.mes, -1);

  if v_anterior is null then
    return new; -- primer mes del condominio: saldo inicial capturado a mano
  end if;

  v_esperado := public.saldo_final_periodo(v_anterior);
  if tg_op = 'INSERT' then
    new.saldo_inicial := v_esperado; -- se ignora lo que mande el cliente
  elsif new.saldo_inicial <> v_esperado then
    raise exception 'El saldo inicial es automático: es el saldo final de %/% (%).',
      lpad(v_mes_ant::text, 2, '0'), v_anio_ant, to_char(v_esperado, 'FM999,999,999,990.00')
      using errcode = 'P0001', hint = 'saldo_inicial_automatico';
  end if;
  return new;
end;
$$;

-- -----------------------------------------------------------------------------
-- Triggers (los before se ejecutan en orden alfabético de nombre)
-- -----------------------------------------------------------------------------
create trigger periodos_05_saldo_inicial
  before insert or update on public.periodos
  for each row execute function public.fijar_saldo_inicial();
create trigger periodos_10_proteger
  before update or delete on public.periodos
  for each row execute function public.proteger_periodo();
create trigger periodos_20_marca_tiempo
  before update on public.periodos
  for each row execute function public.actualizar_marca_tiempo();
create trigger periodos_auditoria
  after insert or update or delete on public.periodos
  for each row execute function public.registrar_auditoria();

create trigger movimientos_05_autor
  before insert or update on public.movimientos
  for each row execute function public.fijar_autor('creado_por');
create trigger movimientos_10_periodo
  before insert or update on public.movimientos
  for each row execute function public.asignar_periodo_por_fecha();
create trigger movimientos_15_huella
  before insert or update on public.movimientos
  for each row execute function public.calcular_huella_movimiento();
create trigger movimientos_17_reiniciar_duplicado
  before update on public.movimientos
  for each row execute function public.reiniciar_revision_duplicado();
create trigger movimientos_20_candado
  before insert or update or delete on public.movimientos
  for each row execute function public.bloquear_periodo_no_editable();
create trigger movimientos_30_marca_tiempo
  before update on public.movimientos
  for each row execute function public.actualizar_marca_tiempo();
create trigger movimientos_auditoria
  after insert or update or delete on public.movimientos
  for each row execute function public.registrar_auditoria();

create trigger comprobantes_05_autor
  before insert or update on public.comprobantes
  for each row execute function public.fijar_autor('subido_por');
create trigger comprobantes_20_candado
  before insert or update or delete on public.comprobantes
  for each row execute function public.bloquear_periodo_no_editable();
create trigger comprobantes_auditoria
  after insert or update or delete on public.comprobantes
  for each row execute function public.registrar_auditoria();

-- -----------------------------------------------------------------------------
-- Funciones de acceso a movimientos (también las usan las políticas de Storage)
-- -----------------------------------------------------------------------------
create or replace function public.puede_ver_movimiento(p_condominio uuid, p_movimiento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.movimientos m
    join public.periodos p on p.id = m.periodo_id
    where m.id = p_movimiento
      and m.condominio_id = p_condominio
      and (
        public.tiene_rol(m.condominio_id, '{administrador,capturista}'::public.rol[])
        or (p.estado = 'cerrado' and public.tiene_rol(m.condominio_id, '{comite}'::public.rol[]))
      )
  );
$$;

-- Incluye el estado del periodo (para Storage: no subir ni borrar archivos de meses cerrados).
create or replace function public.puede_capturar_movimiento(p_condominio uuid, p_movimiento uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1
    from public.movimientos m
    where m.id = p_movimiento
      and m.condominio_id = p_condominio
      and public.periodo_editable(m.periodo_id, '{administrador,capturista}'::public.rol[])
  );
$$;

-- -----------------------------------------------------------------------------
-- Políticas
-- -----------------------------------------------------------------------------
-- periodos: administrador y capturista ven todos; comité solo los cerrados.
create policy periodos_leer on public.periodos
  for select to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (estado = 'cerrado' and public.tiene_rol(condominio_id, '{comite}'::public.rol[]))
  );
create policy periodos_crear on public.periodos
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));
create policy periodos_editar on public.periodos
  for update to authenticated
  using (estado <> 'cerrado' and public.tiene_rol(condominio_id, '{administrador}'::public.rol[]))
  with check (estado <> 'cerrado' and public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));

-- movimientos
create policy movimientos_leer on public.movimientos
  for select to authenticated
  using (
    public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[])
    or (public.tiene_rol(condominio_id, '{comite}'::public.rol[]) and public.periodo_publicado(periodo_id))
  );
create policy movimientos_crear on public.movimientos
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy movimientos_editar on public.movimientos
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy movimientos_borrar on public.movimientos
  for delete to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));

-- comprobantes (política propia, no depende solo del padre)
create policy comprobantes_leer on public.comprobantes
  for select to authenticated
  using (public.puede_ver_movimiento(condominio_id, movimiento_id));
create policy comprobantes_crear on public.comprobantes
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy comprobantes_editar on public.comprobantes
  for update to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]))
  with check (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));
create policy comprobantes_borrar on public.comprobantes
  for delete to authenticated
  using (public.tiene_rol(condominio_id, '{administrador,capturista}'::public.rol[]));

-- -----------------------------------------------------------------------------
-- Vista periodos_estado: año, mes y estado (SIN saldos) para todos los miembros.
-- La usa el rol actividades (que no puede leer la tabla periodos) para elegir el
-- mes de una actividad y saber si está cerrado. Corre con permisos del dueño
-- (security_invoker = false) y filtra explícitamente por membresía.
--
-- SOLO LECTURA, con dos candados (auditoría C1, DECISIONES #17):
--   1. `select distinct` hace que Postgres NO la considere actualizable: un
--      insert/update/delete sobre la vista falla siempre (si no, como corre con
--      permisos del dueño, se saltaría RLS y cambiar_estado_periodo).
--      Como `id` es único, distinct no cambia el resultado.
--   2. Privilegios: revoke all y luego solo grant select (ver "Privilegios").
-- -----------------------------------------------------------------------------
create view public.periodos_estado
  with (security_invoker = false, security_barrier = true)
as
  select distinct p.id, p.condominio_id, p.anio, p.mes, p.estado
  from public.periodos p
  where p.condominio_id in (select public.mis_condominios());

-- -----------------------------------------------------------------------------
-- resumen_periodo: saldos y validaciones de cierre de un mes.
-- security invoker: cada quien obtiene solo lo que RLS le deja ver (el comité,
-- solo de meses cerrados; el rol actividades, nada).
-- -----------------------------------------------------------------------------
create or replace function public.resumen_periodo(p_periodo uuid)
returns table (
  periodo_id              uuid,
  saldo_inicial           numeric(14,2),
  ingresos                numeric(14,2),
  egresos                 numeric(14,2),
  saldo_final             numeric(14,2),
  saldo_banco_cierre      numeric(14,2),
  diferencia              numeric(14,2),
  sin_clasificar          int,
  egresos_sin_comprobante int
)
language sql stable security invoker set search_path = ''
as $$
  with p as (
    select * from public.periodos where id = p_periodo
  ),
  x as (
    select
      m.tipo,
      m.monto,
      ((m.tipo = 'ingreso' and m.concepto_ingreso_id is null)
        or (m.tipo = 'egreso' and m.cuenta_egreso_id is null)) as es_sin_clasificar,
      (m.tipo = 'egreso'
        and nullif(trim(m.justificacion_sin_comprobante), '') is null
        and not exists (select 1 from public.comprobantes c where c.movimiento_id = m.id)) as es_sin_comprobante
    from public.movimientos m
    where m.periodo_id = p_periodo
  ),
  t as (
    select
      coalesce(sum(x.monto) filter (where x.tipo = 'ingreso'), 0) as ingresos,
      coalesce(sum(x.monto) filter (where x.tipo = 'egreso'), 0)  as egresos,
      count(*) filter (where x.es_sin_clasificar)                  as sin_clasificar,
      count(*) filter (where x.es_sin_comprobante)                 as sin_comprobante
    from x
  )
  select
    p.id,
    p.saldo_inicial,
    t.ingresos::numeric(14,2),
    t.egresos::numeric(14,2),
    (p.saldo_inicial + t.ingresos - t.egresos)::numeric(14,2),
    p.saldo_banco_cierre,
    case when p.saldo_banco_cierre is null then null
         -- diferencia = saldo calculado − saldo del banco (igual que
         -- diferenciaConciliacion en lib/calculos/saldo.ts). Positivo: la app
         -- tiene más que el banco.
         else ((p.saldo_inicial + t.ingresos - t.egresos) - p.saldo_banco_cierre)::numeric(14,2) end,
    t.sin_clasificar::int,
    t.sin_comprobante::int
  from p cross join t;
$$;

-- -----------------------------------------------------------------------------
-- cambiar_estado_periodo(periodo, nuevo_estado, motivo)
-- Transiciones permitidas (solo administrador; el servidor también):
--   abierto     -> en_revision  (valida: sin movimientos sin clasificar y saldo cuadrado)
--   en_revision -> cerrado      (vuelve a validar lo mismo)
--   en_revision -> abierto      (regresar a captura; motivo opcional)
--   cerrado     -> abierto      (reabrir; motivo OBLIGATORIO, queda en auditoría)
-- Al pasar a en_revision o cerrado también valida que el saldo inicial sea el
-- saldo final del mes anterior (hint saldo_inicial_no_coincide).
-- Al cerrar, actualiza el saldo inicial del mes siguiente si existe y no está
-- cerrado; si está cerrado y el saldo cambió, rechaza (hint siguiente_mes_cerrado).
-- A quien no es miembro del condominio le responde "No se encontró el mes."
-- (no revela que el mes existe).
-- -----------------------------------------------------------------------------
create or replace function public.cambiar_estado_periodo(
  p_periodo      uuid,
  p_nuevo_estado public.estado_periodo,
  p_motivo       text default null
)
returns public.periodos
language plpgsql
security definer
set search_path = ''
as $$
declare
  v           public.periodos;
  v_sig       public.periodos;
  r           record;
  v_motivo    text := nullif(trim(coalesce(p_motivo, '')), '');
  v_anterior  uuid;
  v_esperado  numeric(14,2);
  v_final     numeric(14,2);
  v_siguiente uuid;
begin
  select * into v from public.periodos where id = p_periodo;
  if not found
     or not (public.es_servidor() or public.mi_rol(v.condominio_id) is not null) then
    raise exception 'No se encontró el mes.' using errcode = 'P0002';
  end if;

  if not (public.es_servidor()
          or public.tiene_rol(v.condominio_id, '{administrador}'::public.rol[])) then
    raise exception 'Solo el administrador puede cambiar el estado del mes.' using errcode = '42501';
  end if;

  select * into v from public.periodos where id = p_periodo for update;

  if v.estado = p_nuevo_estado then
    raise exception 'El mes ya está en ese estado.' using errcode = 'P0001';
  end if;

  if not (
       (v.estado = 'abierto'     and p_nuevo_estado = 'en_revision')
    or (v.estado = 'en_revision' and p_nuevo_estado in ('cerrado', 'abierto'))
    or (v.estado = 'cerrado'     and p_nuevo_estado = 'abierto')
  ) then
    raise exception 'No se puede pasar el mes de "%" a "%".', v.estado, p_nuevo_estado
      using errcode = 'P0001', hint = 'transicion_invalida';
  end if;

  if v.estado = 'cerrado' and v_motivo is null then
    raise exception 'Para reabrir un mes cerrado escribe el motivo.'
      using errcode = 'P0001', hint = 'motivo_obligatorio';
  end if;

  if p_nuevo_estado in ('en_revision', 'cerrado') then
    v_anterior := public.periodo_vecino(v.condominio_id, v.anio, v.mes, -1);
    if v_anterior is not null then
      v_esperado := public.saldo_final_periodo(v_anterior);
      if v.saldo_inicial <> v_esperado then
        raise exception 'El saldo inicial de este mes (%) no coincide con el saldo final del mes anterior (%). Cierra primero el mes anterior: al cerrarlo, este saldo se actualiza solo.',
          to_char(v.saldo_inicial, 'FM999,999,999,990.00'),
          to_char(v_esperado, 'FM999,999,999,990.00')
          using errcode = 'P0001', hint = 'saldo_inicial_no_coincide';
      end if;
    end if;

    select * into r from public.resumen_periodo(p_periodo);
    if r.sin_clasificar > 0 then
      raise exception 'Hay % movimiento(s) sin clasificar. Clasifícalos antes de continuar.', r.sin_clasificar
        using errcode = 'P0001', hint = 'sin_clasificar';
    end if;
    if v.saldo_banco_cierre is null then
      raise exception 'Captura el saldo del estado de cuenta al cierre antes de continuar.'
        using errcode = 'P0001', hint = 'falta_saldo_banco';
    end if;
    if r.diferencia <> 0 then
      raise exception 'El saldo calculado (%) no coincide con el estado de cuenta (%). Diferencia: %.',
        to_char(r.saldo_final, 'FM999,999,999,990.00'),
        to_char(v.saldo_banco_cierre, 'FM999,999,999,990.00'),
        to_char(r.diferencia, 'FM999,999,999,990.00')
        using errcode = 'P0001', hint = 'saldo_no_cuadra';
    end if;
  end if;

  -- Al cerrar: el mes siguiente debe arrancar con el saldo final de este.
  if p_nuevo_estado = 'cerrado' then
    v_siguiente := public.periodo_vecino(v.condominio_id, v.anio, v.mes, 1);
    if v_siguiente is not null then
      select * into v_sig from public.periodos where id = v_siguiente for update;
      v_final := public.saldo_final_periodo(v.id);
      if v_sig.saldo_inicial <> v_final and v_sig.estado = 'cerrado' then
        raise exception 'El mes siguiente (%/%) ya está cerrado con saldo inicial % y este mes termina con %. Reabre primero %/%.',
          lpad(v_sig.mes::text, 2, '0'), v_sig.anio,
          to_char(v_sig.saldo_inicial, 'FM999,999,999,990.00'),
          to_char(v_final, 'FM999,999,999,990.00'),
          lpad(v_sig.mes::text, 2, '0'), v_sig.anio
          using errcode = 'P0001', hint = 'siguiente_mes_cerrado';
      end if;
    end if;
  end if;

  perform set_config('app.motivo_auditoria', coalesce(v_motivo, ''), true);

  update public.periodos
     set estado      = p_nuevo_estado,
         cerrado_por = case when p_nuevo_estado = 'cerrado' then auth.uid() end,
         cerrado_en  = case when p_nuevo_estado = 'cerrado' then now() end
   where id = p_periodo
  returning * into v;

  perform set_config('app.motivo_auditoria', '', true);

  -- Re-sincronizar el saldo inicial del mes siguiente (abierto o en revisión).
  if p_nuevo_estado = 'cerrado' and v_siguiente is not null
     and v_sig.estado <> 'cerrado' and v_sig.saldo_inicial <> v_final then
    perform set_config('app.motivo_auditoria',
      'Saldo inicial actualizado al cerrar ' || lpad(v.mes::text, 2, '0') || '/' || v.anio, true);
    update public.periodos set saldo_inicial = v_final where id = v_siguiente;
    perform set_config('app.motivo_auditoria', '', true);
  end if;

  return v;
end;
$$;

-- -----------------------------------------------------------------------------
-- Privilegios
-- -----------------------------------------------------------------------------
revoke all on public.periodos, public.movimientos, public.comprobantes from anon;
-- TRUNCATE no pasa por RLS ni por los candados de periodo: nadie lo tiene.
revoke truncate on public.periodos, public.movimientos, public.comprobantes
  from public, anon, authenticated, service_role;

-- periodos: el estado y el cierre solo cambian con cambiar_estado_periodo.
-- saldo_inicial: solo se respeta en el primer mes del condominio (trigger fijar_saldo_inicial).
revoke insert, update, delete on public.periodos from authenticated;
grant insert (condominio_id, anio, mes, saldo_inicial, saldo_banco_cierre) on public.periodos to authenticated;
grant update (saldo_inicial, saldo_banco_cierre) on public.periodos to authenticated;

-- movimientos: no se cambia el condominio, la huella automática ni la auditoría propia.
revoke update on public.movimientos from authenticated;
grant update (periodo_id, fecha, tipo, descripcion, monto, concepto_ingreso_id, cuenta_egreso_id,
              unidad, proveedor, referencia, notas, revisado_duplicado, justificacion_sin_comprobante)
  on public.movimientos to authenticated;

revoke update on public.comprobantes from authenticated;
grant update (tipo, nombre_archivo) on public.comprobantes to authenticated;

-- Vistas: primero se quita TODO (Supabase da insert/update/delete/truncate por
-- defecto a anon, authenticated y service_role en objetos nuevos) y luego solo lectura.
revoke all on public.periodos_estado from public, anon, authenticated, service_role;
grant select on public.periodos_estado to authenticated, service_role;

revoke execute on function public.periodo_abierto(uuid)                         from public, anon;
revoke execute on function public.periodo_publicado(uuid)                       from public, anon;
revoke execute on function public.periodo_editable(uuid, public.rol[])          from public, anon;
revoke execute on function public.puede_ver_movimiento(uuid, uuid)              from public, anon;
revoke execute on function public.puede_capturar_movimiento(uuid, uuid)         from public, anon;
revoke execute on function public.resumen_periodo(uuid)                         from public, anon;
revoke execute on function public.cambiar_estado_periodo(uuid, public.estado_periodo, text) from public, anon;
grant  execute on function public.periodo_abierto(uuid)                         to authenticated;
grant  execute on function public.periodo_publicado(uuid)                       to authenticated;
grant  execute on function public.periodo_editable(uuid, public.rol[])          to authenticated;
grant  execute on function public.puede_ver_movimiento(uuid, uuid)              to authenticated;
grant  execute on function public.puede_capturar_movimiento(uuid, uuid)         to authenticated;
grant  execute on function public.resumen_periodo(uuid)                         to authenticated;
grant  execute on function public.cambiar_estado_periodo(uuid, public.estado_periodo, text) to authenticated;

revoke execute on function public.revisar_periodo_modificable(uuid)   from public, anon, authenticated;
revoke execute on function public.periodo_de_fila(text, jsonb)        from public, anon, authenticated;
revoke execute on function public.bloquear_periodo_no_editable()      from public, anon, authenticated;
revoke execute on function public.asignar_periodo_por_fecha()         from public, anon, authenticated;
revoke execute on function public.calcular_huella_movimiento()        from public, anon, authenticated;
revoke execute on function public.reiniciar_revision_duplicado()      from public, anon, authenticated;
revoke execute on function public.proteger_periodo()                  from public, anon, authenticated;
revoke execute on function public.fijar_saldo_inicial()               from public, anon, authenticated;
revoke execute on function public.saldo_final_periodo(uuid)           from public, anon, authenticated;
revoke execute on function public.periodo_vecino(uuid, int, int, int) from public, anon, authenticated;
