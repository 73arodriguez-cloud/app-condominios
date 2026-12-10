-- =============================================================================
-- Etapa 1 · 6/6 · Archivos (Storage)
-- Buckets PRIVADOS. Rutas (el primer segmento siempre es el condominio):
--   comprobantes/{condominio_id}/{movimiento_id}/{archivo}
--   evidencias/{condominio_id}/{actividad_id}/{archivo}
--   logos/{condominio_id}/{archivo}
--   reportes/{condominio_id}/{periodo_id}/{archivo}.pdf
-- Los archivos se muestran con URLs firmadas de vida corta (ej. 1 hora).
-- Sin políticas de update en comprobantes/evidencias/reportes: un archivo no se
-- sobreescribe; se sube uno nuevo con otro nombre.
-- =============================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('comprobantes', 'comprobantes', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
          'application/pdf', 'application/xml', 'text/xml']),
  ('evidencias', 'evidencias', false, 10485760,
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif',
          'application/pdf']),
  ('logos', 'logos', false, 2097152,
    array['image/png', 'image/jpeg']),
  ('reportes', 'reportes', false, 26214400,
    array['application/pdf'])
on conflict (id) do update
  set public             = false,
      file_size_limit    = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

-- ---------------------------------------------------------------- comprobantes
create policy "comprobantes_leer" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'comprobantes'
    and public.puede_ver_movimiento(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

create policy "comprobantes_subir" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'comprobantes'
    and public.puede_capturar_movimiento(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

create policy "comprobantes_borrar" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'comprobantes'
    and public.puede_capturar_movimiento(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

-- ------------------------------------------------------------------ evidencias
create policy "evidencias_leer" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'evidencias'
    and public.puede_ver_actividad(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

create policy "evidencias_subir" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'evidencias'
    and public.puede_editar_actividad(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

create policy "evidencias_borrar" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'evidencias'
    and public.puede_editar_actividad(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

-- ----------------------------------------------------------------------- logos
-- Todos los miembros lo ven (encabezado de la app); solo el administrador lo cambia.
create policy "logos_leer" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'logos'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]),
                         '{administrador,capturista,actividades,comite}'::public.rol[])
  );

create policy "logos_subir" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'logos'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]), '{administrador}'::public.rol[])
  );

create policy "logos_reemplazar" on storage.objects
  for update to authenticated
  using (
    bucket_id = 'logos'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]), '{administrador}'::public.rol[])
  )
  with check (
    bucket_id = 'logos'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]), '{administrador}'::public.rol[])
  );

create policy "logos_borrar" on storage.objects
  for delete to authenticated
  using (
    bucket_id = 'logos'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]), '{administrador}'::public.rol[])
  );

-- -------------------------------------------------------------------- reportes
-- Administrador siempre; comité solo de meses cerrados. Nadie los borra.
create policy "reportes_leer" on storage.objects
  for select to authenticated
  using (
    bucket_id = 'reportes'
    and public.puede_ver_reportes(
          public.uuid_seguro((storage.foldername(name))[1]),
          public.uuid_seguro((storage.foldername(name))[2]))
  );

create policy "reportes_subir" on storage.objects
  for insert to authenticated
  with check (
    bucket_id = 'reportes'
    and public.tiene_rol(public.uuid_seguro((storage.foldername(name))[1]), '{administrador}'::public.rol[])
    and exists (
      select 1 from public.periodos_estado pe
      where pe.id = public.uuid_seguro((storage.foldername(name))[2])
        and pe.condominio_id = public.uuid_seguro((storage.foldername(name))[1])
    )
  );
