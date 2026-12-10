-- =============================================================================
-- Etapa 1 · 5/6 · Reportes (versiones del PDF)
-- Forma mínima: cada PDF generado queda como una versión; nunca se edita ni se
-- borra. El flujo de revisión del comité (estado, observaciones) llega en la Etapa 3.
-- Ruta en Storage: reportes/{condominio_id}/{periodo_id}/{archivo}.pdf
-- =============================================================================

create table public.reportes (
  id            uuid primary key default gen_random_uuid(),
  condominio_id uuid not null references public.condominios (id) on delete cascade,
  periodo_id    uuid not null,
  tipo          public.tipo_reporte not null,
  version       int not null check (version > 0),
  storage_path  text not null,
  generado_por  uuid references auth.users (id) on delete set null,
  generado_en   timestamptz not null default now(),
  constraint reportes_version_unica unique (periodo_id, tipo, version),
  constraint reportes_ruta_unica unique (storage_path),
  constraint reportes_periodo_fk
    foreign key (periodo_id, condominio_id) references public.periodos (id, condominio_id),
  constraint reportes_ruta_en_su_carpeta
    check (storage_path like condominio_id::text || '/' || periodo_id::text || '/%')
);
alter table public.reportes enable row level security;
create index reportes_condominio_idx on public.reportes (condominio_id);
create index reportes_periodo_idx    on public.reportes (periodo_id, tipo, version desc);

create trigger reportes_05_autor
  before insert on public.reportes
  for each row execute function public.fijar_autor('generado_por');

create trigger reportes_auditoria
  after insert on public.reportes
  for each row execute function public.registrar_auditoria();

-- ¿Puede el usuario actual ver/descargar los reportes de este periodo?
-- Administrador siempre; comité solo de meses cerrados.
create or replace function public.puede_ver_reportes(p_condominio uuid, p_periodo uuid)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.periodos p
    where p.id = p_periodo
      and p.condominio_id = p_condominio
      and (
        public.tiene_rol(p.condominio_id, '{administrador}'::public.rol[])
        or (p.estado = 'cerrado' and public.tiene_rol(p.condominio_id, '{comite}'::public.rol[]))
      )
  );
$$;

-- Siguiente número de versión para (periodo, tipo). Solo administrador.
-- Uso: v = siguiente_version_reporte(...) -> subir PDF a la ruta con v -> insertar fila.
-- Si dos personas generan a la vez, la restricción única evita duplicar la versión.
create or replace function public.siguiente_version_reporte(p_periodo uuid, p_tipo public.tipo_reporte)
returns int
language plpgsql stable security definer set search_path = ''
as $$
declare
  v_condominio uuid;
  v_version    int;
begin
  select p.condominio_id into v_condominio from public.periodos p where p.id = p_periodo;
  -- A quien no es miembro se le responde igual que si el mes no existiera.
  if v_condominio is null
     or not (public.es_servidor() or public.mi_rol(v_condominio) is not null) then
    raise exception 'No se encontró el mes.' using errcode = 'P0002';
  end if;
  if not (public.es_servidor()
          or public.tiene_rol(v_condominio, '{administrador}'::public.rol[])) then
    raise exception 'Solo el administrador genera reportes.' using errcode = '42501';
  end if;
  select coalesce(max(r.version), 0) + 1 into v_version
  from public.reportes r
  where r.periodo_id = p_periodo and r.tipo = p_tipo;
  return v_version;
end;
$$;

create policy reportes_leer on public.reportes
  for select to authenticated
  using (public.puede_ver_reportes(condominio_id, periodo_id));
create policy reportes_crear on public.reportes
  for insert to authenticated
  with check (public.tiene_rol(condominio_id, '{administrador}'::public.rol[]));
-- Sin políticas de update ni delete: todas las versiones se conservan.

revoke all on public.reportes from anon;
revoke update, delete, truncate on public.reportes from authenticated;
revoke truncate on public.reportes from public, service_role;

revoke execute on function public.puede_ver_reportes(uuid, uuid)                          from public, anon;
revoke execute on function public.siguiente_version_reporte(uuid, public.tipo_reporte)    from public, anon;
grant  execute on function public.puede_ver_reportes(uuid, uuid)                          to authenticated;
grant  execute on function public.siguiente_version_reporte(uuid, public.tipo_reporte)    to authenticated;
