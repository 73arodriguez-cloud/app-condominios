-- =============================================================================
-- Pruebas de seguridad (RLS) · ejecutar con:  npx supabase test db
-- Todo ocurre dentro de una transacción que se deshace al final (rollback):
-- no deja datos en la base.
--
-- Casos (skill supabase-rls + hallazgos de la auditoría de seguridad):
--   1. Un usuario del condominio A no ve ni modifica nada del condominio B
--      (tablas y Storage: comprobantes, evidencias, logos, reportes).
--   2. El rol actividades obtiene 0 filas de movimientos, no ve montos de
--      actividades, ni reportes, ni auditoría; no llama funciones de administrador
--      y solo borra sus actividades en borrador sin dinero vinculado.
--   3. El comité no ve movimientos ni montos de actividades de periodos abiertos.
--   4. Nadie inserta en un periodo cerrado; la vista periodos_estado es de solo lectura.
--   5. Nadie borra ni edita la auditoría; nadie tiene TRUNCATE.
--   6. Reabrir deja el motivo en auditoría; el saldo inicial se encadena solo.
-- =============================================================================
begin;
create extension if not exists pgtap with schema extensions;

select plan(107);

-- -----------------------------------------------------------------------------
-- Preparación (como postgres, sin sesión de usuario = "servidor")
-- -----------------------------------------------------------------------------
set local request.jwt.claims = '';

insert into auth.users (id, email, raw_user_meta_data) values
  ('11111111-1111-4111-8111-111111111111', 'admin.a@prueba.test',       '{"nombre":"Admin A"}'),
  ('22222222-2222-4222-8222-222222222222', 'capturista.a@prueba.test',  '{"nombre":"Capturista A"}'),
  ('33333333-3333-4333-8333-333333333333', 'actividades.a@prueba.test', '{"nombre":"Actividades A"}'),
  ('44444444-4444-4444-8444-444444444444', 'comite.a@prueba.test',      '{"nombre":"Comite A"}'),
  ('55555555-5555-4555-8555-555555555555', 'admin.b@prueba.test',       '{"nombre":"Admin B"}'),
  ('66666666-6666-4666-8666-666666666666', 'exmiembro.a@prueba.test',   '{"nombre":"Exmiembro A"}');

insert into public.condominios (id, nombre) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'Condominio A (prueba)'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'Condominio B (prueba)');

select public.cargar_catalogos_por_defecto('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa');
select public.cargar_catalogos_por_defecto('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb');

insert into public.membresias (user_id, condominio_id, rol) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'administrador'),
  ('22222222-2222-4222-8222-222222222222', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'capturista'),
  ('33333333-3333-4333-8333-333333333333', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'actividades'),
  ('44444444-4444-4444-8444-444444444444', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'comite'),
  ('55555555-5555-4555-8555-555555555555', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'administrador');
-- Miembro desactivado de A: solo el administrador de A debe ver su perfil.
insert into public.membresias (user_id, condominio_id, rol, activo) values
  ('66666666-6666-4666-8666-666666666666', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'capturista', false);

-- Periodos: A septiembre (primer mes, se cerrará), A octubre (abierto), B octubre (abierto).
-- Inserts separados: el trigger del saldo inicial de octubre debe ver septiembre.
insert into public.periodos (id, condominio_id, anio, mes, saldo_inicial) values
  ('a0000000-0000-4000-8000-000000000009', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, 9, 1000.00);
-- El 1500 que se manda se IGNORA: octubre toma el saldo final de septiembre (1000 en este momento).
insert into public.periodos (id, condominio_id, anio, mes, saldo_inicial) values
  ('a0000000-0000-4000-8000-000000000010', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, 10, 1500.00);
insert into public.periodos (id, condominio_id, anio, mes, saldo_inicial) values
  ('b0000000-0000-4000-8000-000000000010', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 2026, 10, 9000.00);

insert into public.movimientos (id, condominio_id, periodo_id, fecha, tipo, descripcion, monto, concepto_ingreso_id, cuenta_egreso_id, creado_por) values
  ('c0000000-0000-4000-8000-0000000000a9', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009',
   '2026-09-10', 'ingreso', 'Cuotas septiembre A', 500.00,
   (select id from public.conceptos_ingreso where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'Cuotas de mantenimiento'),
   null, '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-0000000000a1', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000010',
   '2026-10-23', 'egreso', 'Internet caseta A', 798.00, null,
   (select id from public.cuentas_egreso where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'GASTOS DE OFICINA (Telefono, Internet, Papeleria)'),
   '22222222-2222-4222-8222-222222222222'),
  ('c0000000-0000-4000-8000-0000000000b1', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000010',
   '2026-10-05', 'egreso', 'Vigilancia B', 38000.00, null,
   (select id from public.cuentas_egreso where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb' and nombre = 'VIGILANCIA'),
   '55555555-5555-4555-8555-555555555555');

insert into public.comprobantes (condominio_id, movimiento_id, storage_path) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'c0000000-0000-4000-8000-0000000000a1',
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/c0000000-0000-4000-8000-0000000000a1/factura.pdf'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'c0000000-0000-4000-8000-0000000000b1',
   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/c0000000-0000-4000-8000-0000000000b1/factura.pdf');

-- Actividades de A: septiembre "lista" (admin), octubre borrador del rol actividades,
-- octubre borrador del admin (el rol actividades NO debe verla).
insert into public.actividades (id, condominio_id, periodo_id, fecha, seccion_id, titulo, estado, creado_por) values
  ('d0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', '2026-09-20',
   (select id from public.secciones_actividad where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'Obras y mantenimiento'),
   'Limpieza septiembre', 'lista', '11111111-1111-4111-8111-111111111111'),
  ('d0000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000010', '2026-10-18',
   (select id from public.secciones_actividad where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'Obras y mantenimiento'),
   'Poda octubre', 'borrador', '33333333-3333-4333-8333-333333333333'),
  ('d0000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000010', '2026-10-29',
   (select id from public.secciones_actividad where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'Otros'),
   'Borrador del admin', 'borrador', '11111111-1111-4111-8111-111111111111');

-- Montos: septiembre (lo verá el comité al cerrar) y dos de octubre (abierto).
-- d...02 es un borrador del rol actividades vinculado a dinero (no lo puede borrar).
insert into public.actividades_finanzas (actividad_id, condominio_id, monto_informativo, movimiento_id) values
  ('d0000000-0000-4000-8000-000000000001', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 300.00, 'c0000000-0000-4000-8000-0000000000a9'),
  ('d0000000-0000-4000-8000-000000000003', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 798.00, 'c0000000-0000-4000-8000-0000000000a1'),
  ('d0000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 150.00, null);

-- Vínculo actividad <-> movimiento: mismo mes y condominio (hint movimiento_otro_mes).
-- Se prueba aquí, antes de cerrar septiembre, para que el candado de mes no se adelante.
select throws_like(
  $$update public.actividades_finanzas set movimiento_id = 'c0000000-0000-4000-8000-0000000000a9'
    where actividad_id = 'd0000000-0000-4000-8000-000000000002'$$,
  '%mismo mes y condominio%',
  'No se vincula una actividad de octubre con un movimiento de septiembre'
);
select throws_like(
  $$update public.actividades_finanzas set movimiento_id = 'c0000000-0000-4000-8000-0000000000b1'
    where actividad_id = 'd0000000-0000-4000-8000-000000000002'$$,
  '%mismo mes y condominio%',
  'No se vincula una actividad de A con un movimiento de B'
);
select throws_like(
  $$update public.movimientos set periodo_id = null, fecha = '2026-09-28'
    where id = 'c0000000-0000-4000-8000-0000000000a1'$$,
  '%vinculado a una actividad de otro mes%',
  'Un movimiento vinculado no se cambia a otro mes que el de su actividad'
);
select throws_like(
  $$update public.actividades set periodo_id = null, fecha = '2026-09-28'
    where id = 'd0000000-0000-4000-8000-000000000003'$$,
  '%vinculada a un movimiento de otro mes%',
  'Una actividad vinculada no se cambia a otro mes que el de su movimiento'
);
select lives_ok(
  $$update public.actividades_finanzas set movimiento_id = 'c0000000-0000-4000-8000-0000000000a1'
    where actividad_id = 'd0000000-0000-4000-8000-000000000002'$$,
  'Sí se vincula una actividad con un movimiento del mismo mes'
);
select lives_ok(
  $$update public.actividades_finanzas set movimiento_id = null
    where actividad_id = 'd0000000-0000-4000-8000-000000000002'$$,
  'Desvincular siempre se permite'
);

-- Reporte de septiembre de A (versión 1)
insert into public.reportes (condominio_id, periodo_id, tipo, version, storage_path) values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', 'finanzas', 1,
   'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000009/finanzas-v1.pdf');

-- Archivos en Storage (objetos de prueba, sin contenido)
insert into storage.objects (bucket_id, name, owner) values
  ('comprobantes', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/c0000000-0000-4000-8000-0000000000a1/factura.pdf', '22222222-2222-4222-8222-222222222222'),
  ('comprobantes', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/c0000000-0000-4000-8000-0000000000b1/factura.pdf', '55555555-5555-4555-8555-555555555555'),
  ('logos',        'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/logo.png', '11111111-1111-4111-8111-111111111111'),
  ('logos',        'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/logo.png', '55555555-5555-4555-8555-555555555555'),
  ('reportes',     'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/a0000000-0000-4000-8000-000000000009/finanzas-v1.pdf', '11111111-1111-4111-8111-111111111111'),
  ('reportes',     'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000010/finanzas-v1.pdf', '55555555-5555-4555-8555-555555555555'),
  ('evidencias',   'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/e0000000-0000-4000-8000-0000000000b1/foto.jpg', '55555555-5555-4555-8555-555555555555');

-- Cerrar septiembre de A (directo, como servidor)
update public.periodos set estado = 'cerrado', cerrado_en = now()
where id = 'a0000000-0000-4000-8000-000000000009';

-- Estructura: la tabla actividades no tiene columnas de dinero
select hasnt_column('public', 'actividades', 'monto_informativo', 'actividades no tiene monto_informativo (está en actividades_finanzas)');
select hasnt_column('public', 'actividades', 'movimiento_id',     'actividades no tiene movimiento_id (está en actividades_finanzas)');

-- RLS activado en todas las tablas de public
select is(
  (select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity),
  0,
  'Todas las tablas de public tienen RLS activado'
);

-- Saldo inicial encadenado
select is(
  (select saldo_inicial from public.periodos where id = 'a0000000-0000-4000-8000-000000000010'),
  1000.00::numeric(14,2),
  'El segundo mes toma solo el saldo final del mes anterior (se ignora el valor enviado)'
);
select throws_like(
  $$insert into public.periodos (condominio_id, anio, mes) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, 12)$$,
  '%el siguiente debe ser 11/2026%',
  'No se crea diciembre si el último mes es octubre (hint mes_no_consecutivo)'
);
select throws_like(
  $$insert into public.periodos (condominio_id, anio, mes) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, 8)$$,
  '%El primer mes de este condominio es 09/2026%',
  'No se crea un mes anterior al primero del condominio (hint mes_anterior_al_inicio)'
);
select throws_ok(
  $$insert into public.periodos (condominio_id, anio, mes) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2026, 10)$$,
  '23505', null, 'Un mes repetido lo rechaza la restricción única (no la regla de meses seguidos)'
);

-- Privilegios: periodos_estado solo lectura; nadie tiene TRUNCATE en tablas con dinero
select ok(
  not has_table_privilege('authenticated', 'public.periodos_estado', 'INSERT, UPDATE, DELETE, TRUNCATE'),
  'authenticated no tiene insert/update/delete/truncate en periodos_estado'
);
select ok(
  has_table_privilege('authenticated', 'public.periodos_estado', 'SELECT'),
  'authenticated sí puede leer periodos_estado'
);
select is(
  (select count(*)::int
   from unnest(array['movimientos', 'comprobantes', 'periodos', 'actividades', 'actividades_finanzas',
                     'evidencias', 'auditoria', 'condominios', 'reportes']) as t (tabla)
   cross join unnest(array['anon', 'authenticated', 'service_role']) as r (rol)
   where has_table_privilege(r.rol, 'public.' || t.tabla, 'TRUNCATE')),
  0,
  'Nadie (anon, authenticated, service_role) tiene TRUNCATE en tablas con dinero'
);

-- =============================================================================
-- 1. Aislamiento entre condominios (como admin de A)
-- =============================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

select is((select count(*)::int from public.condominios where id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve el condominio B');
select is((select count(*)::int from public.membresias where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve membresías de B');
select is((select count(*)::int from public.cuentas_egreso where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve cuentas de B');
select is((select count(*)::int from public.conceptos_ingreso where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve conceptos de B');
select is((select count(*)::int from public.secciones_actividad where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve secciones de B');
select is((select count(*)::int from public.periodos where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve periodos de B');
select is((select count(*)::int from public.periodos_estado where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve periodos_estado de B');
select is((select count(*)::int from public.movimientos where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve movimientos de B');
select is((select count(*)::int from public.comprobantes where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve comprobantes de B');
select is((select count(*)::int from public.auditoria where condominio_id = 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb'), 0, 'A no ve auditoría de B');
select is((select count(*)::int from public.perfiles where id = '55555555-5555-4555-8555-555555555555'), 0, 'A no ve el perfil del admin de B');
select is((select count(*)::int from public.perfiles where id = '66666666-6666-4666-8666-666666666666'), 1, 'El administrador de A ve el perfil de un miembro desactivado de A');
select is((select count(*)::int from storage.objects where name like 'bbbbbbbb-%'), 0, 'A no ve archivos de B en Storage');
select is((select count(*)::int from storage.objects where name like 'aaaaaaaa-%'), 3, 'A sí ve sus propios archivos (comprobante, logo y reporte)');
select is((select count(*)::int from storage.objects where bucket_id = 'evidencias' and name like 'bbbbbbbb-%'), 0, 'A no ve evidencias de B');
select is((select count(*)::int from storage.objects where bucket_id = 'logos'      and name like 'bbbbbbbb-%'), 0, 'A no ve el logo de B');
select is((select count(*)::int from storage.objects where bucket_id = 'reportes'   and name like 'bbbbbbbb-%'), 0, 'A no ve reportes de B');

select throws_ok(
  $$insert into public.movimientos (condominio_id, periodo_id, fecha, tipo, descripcion, monto)
    values ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'b0000000-0000-4000-8000-000000000010', '2026-10-06', 'egreso', 'Intruso', 1.00)$$,
  '42501', null, 'A no puede insertar movimientos en B'
);
select lives_ok(
  $$update public.movimientos set descripcion = 'Modificado por A' where id = 'c0000000-0000-4000-8000-0000000000b1'$$,
  'Actualizar un movimiento de B no da error, pero no afecta filas (se comprueba abajo)'
);
select lives_ok(
  $$delete from public.movimientos where id = 'c0000000-0000-4000-8000-0000000000b1'$$,
  'Borrar un movimiento de B no da error, pero no afecta filas (se comprueba abajo)'
);
select throws_ok(
  $$insert into public.membresias (user_id, condominio_id, rol)
    values ('11111111-1111-4111-8111-111111111111', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'administrador')$$,
  '42501', null, 'A no puede darse acceso al condominio B'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('comprobantes', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/c0000000-0000-4000-8000-0000000000b1/intruso.pdf', '11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'A no puede subir archivos a la carpeta de B'
);
select throws_ok(
  $$select public.agregar_miembro('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'admin.a@prueba.test', 'administrador')$$,
  '42501', null, 'A no puede usar agregar_miembro en B'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('evidencias', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/e0000000-0000-4000-8000-0000000000b1/intruso.jpg', '11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'A no puede subir evidencias a la carpeta de B'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('logos', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/intruso.png', '11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'A no puede cambiar el logo de B'
);
select throws_ok(
  $$insert into storage.objects (bucket_id, name, owner)
    values ('reportes', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb/b0000000-0000-4000-8000-000000000010/intruso.pdf', '11111111-1111-4111-8111-111111111111')$$,
  '42501', null, 'A no puede subir reportes a la carpeta de B'
);
select throws_ok(
  $$select public.siguiente_version_reporte('b0000000-0000-4000-8000-000000000010', 'finanzas')$$,
  'P0002', null, 'siguiente_version_reporte sobre un mes de B responde "no encontrado" (no revela que existe)'
);
select throws_ok(
  $$select public.cambiar_estado_periodo('b0000000-0000-4000-8000-000000000010', 'en_revision')$$,
  'P0002', null, 'cambiar_estado_periodo sobre un mes de B responde "no encontrado" (no revela que existe)'
);
select is(public.periodo_abierto('b0000000-0000-4000-8000-000000000010'), false, 'periodo_abierto no revela el estado de un mes de B');

-- Como admin de B: no puede borrar una actividad de A (mes abierto, borrador)
set local request.jwt.claims = '{"sub":"55555555-5555-4555-8555-555555555555","role":"authenticated"}';
select is(public.puede_borrar_actividad('d0000000-0000-4000-8000-000000000003'), false, 'puede_borrar_actividad: false para una actividad de otro condominio');

-- =============================================================================
-- 2. Rol actividades: sin dinero
-- =============================================================================
set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';

select is((select count(*)::int from public.movimientos), 0, 'actividades: 0 filas de movimientos');
select is((select count(*)::int from public.comprobantes), 0, 'actividades: 0 filas de comprobantes');
select is((select count(*)::int from public.actividades_finanzas), 0, 'actividades: 0 filas de montos de actividades');
select is((select count(*)::int from public.periodos), 0, 'actividades: no lee saldos de periodos');
select is((select count(*)::int from public.periodos_estado), 2, 'actividades: sí ve año/mes/estado en periodos_estado');
select is((select count(*)::int from storage.objects where bucket_id = 'comprobantes'), 0, 'actividades: no ve archivos de comprobantes');
select is((select count(*)::int from public.resumen_periodo('a0000000-0000-4000-8000-000000000010')), 0, 'actividades: resumen_periodo no devuelve saldos');
select is(
  (select array_agg(id order by id)::text from public.actividades),
  '{d0000000-0000-4000-8000-000000000001,d0000000-0000-4000-8000-000000000002}',
  'actividades: ve solo las suyas y las que están en "lista"'
);
select is((select count(*)::int from public.reportes), 0, 'actividades: no lee reportes');
select is((select count(*)::int from storage.objects where bucket_id = 'reportes'), 0, 'actividades: no ve archivos de reportes');
select is((select count(*)::int from public.auditoria), 0, 'actividades: no lee la auditoría');
select throws_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000010', 'en_revision')$$,
  '42501', null, 'actividades: no puede cambiar el estado de un mes'
);
select throws_ok(
  $$select public.agregar_miembro('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'actividades.a@prueba.test', 'administrador')$$,
  '42501', null, 'actividades: no puede usar agregar_miembro'
);
select throws_ok(
  $$insert into public.actividades_finanzas (actividad_id, condominio_id, monto_informativo)
    values ('d0000000-0000-4000-8000-000000000002', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 1.00)$$,
  '42501', null, 'actividades: no inserta en actividades_finanzas'
);
select throws_ok(
  $$insert into public.periodos_estado (condominio_id, anio, mes, estado) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2027, 1, 'abierto')$$,
  null::char(5), null, 'actividades: no inserta en periodos_estado'
);
select throws_ok(
  $$update public.periodos_estado set estado = 'abierto' where id = 'a0000000-0000-4000-8000-000000000009'$$,
  null::char(5), null, 'actividades: no actualiza periodos_estado'
);
select throws_ok(
  $$delete from public.periodos_estado where id = 'a0000000-0000-4000-8000-000000000010'$$,
  null::char(5), null, 'actividades: no borra en periodos_estado'
);
select throws_ok(
  $$delete from public.actividades where id = 'd0000000-0000-4000-8000-000000000002'$$,
  'P0001', null, 'actividades: no borra su borrador si está vinculado a dinero'
);
select lives_ok(
  $$insert into public.actividades (id, condominio_id, periodo_id, fecha, seccion_id, titulo)
    values ('d0000000-0000-4000-8000-000000000004', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000010', '2026-10-20',
            (select id from public.secciones_actividad where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' and nombre = 'Otros'),
            'Borrador para borrar')$$,
  'actividades: crea un borrador propio'
);
select is(
  array[public.puede_borrar_actividad('d0000000-0000-4000-8000-000000000002'),
        public.puede_borrar_actividad('d0000000-0000-4000-8000-000000000004')],
  array[false, true],
  'puede_borrar_actividad (rol actividades): false si está vinculada a dinero, true si es su borrador sin dinero'
);
select lives_ok(
  $$delete from public.actividades where id = 'd0000000-0000-4000-8000-000000000004'$$,
  'actividades: borra su borrador sin dinero'
);
select is((select count(*)::int from public.actividades where id = 'd0000000-0000-4000-8000-000000000004'), 0, 'actividades: el borrador propio sí se borró');
select lives_ok(
  $$delete from public.actividades where id = 'd0000000-0000-4000-8000-000000000001'$$,
  'actividades: intentar borrar una actividad "lista" ajena no da error, pero no afecta filas'
);
select is((select count(*)::int from public.actividades where id = 'd0000000-0000-4000-8000-000000000001'), 1, 'actividades: la actividad "lista" ajena sigue ahí');

-- =============================================================================
-- 3. Comité: solo meses cerrados
-- =============================================================================
set local request.jwt.claims = '{"sub":"44444444-4444-4444-8444-444444444444","role":"authenticated"}';

select is((select count(*)::int from public.movimientos where periodo_id = 'a0000000-0000-4000-8000-000000000010'), 0, 'comité: no ve movimientos del mes abierto');
select is((select count(*)::int from public.movimientos where periodo_id = 'a0000000-0000-4000-8000-000000000009'), 1, 'comité: sí ve movimientos del mes cerrado');
select is((select count(*)::int from public.comprobantes), 0, 'comité: no ve comprobantes del mes abierto');
select is(
  (select array_agg(id)::text from public.actividades),
  '{d0000000-0000-4000-8000-000000000001}',
  'comité: solo ve actividades "lista" de meses cerrados'
);
select is(
  (select count(*)::int from public.actividades_finanzas
   where actividad_id in ('d0000000-0000-4000-8000-000000000002', 'd0000000-0000-4000-8000-000000000003')),
  0,
  'comité: no ve montos de actividades de meses abiertos'
);
select is((select count(*)::int from public.actividades_finanzas), 1, 'comité: sí ve el monto de la actividad del mes cerrado');
select is((select count(*)::int from public.reportes), 1, 'comité: ve el reporte del mes cerrado');
select throws_ok(
  $$insert into public.periodos_estado (condominio_id, anio, mes, estado) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2027, 1, 'abierto')$$,
  null::char(5), null, 'comité: no inserta en periodos_estado'
);
select throws_ok(
  $$update public.periodos_estado set estado = 'abierto' where id = 'a0000000-0000-4000-8000-000000000009'$$,
  null::char(5), null, 'comité: no actualiza periodos_estado'
);
select throws_ok(
  $$delete from public.periodos_estado where id = 'a0000000-0000-4000-8000-000000000010'$$,
  null::char(5), null, 'comité: no borra en periodos_estado'
);

-- =============================================================================
-- 4. Nadie inserta en un periodo cerrado; periodos_estado de solo lectura
-- =============================================================================
set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
select throws_ok(
  $$insert into public.movimientos (condominio_id, periodo_id, fecha, tipo, descripcion, monto)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', '2026-09-15', 'egreso', 'Tarde', 10.00)$$,
  'P0001', null, 'capturista: no inserta en mes cerrado'
);
select throws_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000009', 'abierto', 'quiero editar')$$,
  '42501', null, 'capturista: no puede reabrir un mes'
);
select throws_ok(
  $$insert into public.periodos_estado (condominio_id, anio, mes, estado) values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 2027, 1, 'abierto')$$,
  null::char(5), null, 'capturista: no inserta en periodos_estado'
);
select throws_ok(
  $$update public.periodos_estado set estado = 'abierto' where id = 'a0000000-0000-4000-8000-000000000009'$$,
  null::char(5), null, 'capturista: no actualiza periodos_estado (no puede reabrir saltándose la función)'
);
select throws_ok(
  $$delete from public.periodos_estado where id = 'a0000000-0000-4000-8000-000000000010'$$,
  null::char(5), null, 'capturista: no borra en periodos_estado'
);

set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select throws_ok(
  $$insert into public.movimientos (condominio_id, periodo_id, fecha, tipo, descripcion, monto)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', '2026-09-15', 'egreso', 'Tarde', 10.00)$$,
  'P0001', null, 'administrador: no inserta en mes cerrado'
);
select throws_ok(
  $$update public.movimientos set monto = 1.00 where id = 'c0000000-0000-4000-8000-0000000000a9'$$,
  'P0001', null, 'administrador: no edita movimientos de mes cerrado'
);
select throws_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000009', 'abierto', '  ')$$,
  'P0001', null, 'administrador: reabrir sin motivo no se permite'
);
select throws_ok(
  $$update public.periodos set saldo_inicial = 5.00 where id = 'a0000000-0000-4000-8000-000000000010'$$,
  'P0001', null, 'administrador: no escribe a mano el saldo inicial de un mes que no es el primero'
);

set local request.jwt.claims = '{"sub":"33333333-3333-4333-8333-333333333333","role":"authenticated"}';
select throws_ok(
  $$insert into public.actividades (condominio_id, periodo_id, fecha, seccion_id, titulo)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', '2026-09-25',
            (select id from public.secciones_actividad where condominio_id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa' limit 1), 'Tarde')$$,
  'P0001', null, 'actividades: no crea actividades en mes cerrado'
);

-- =============================================================================
-- 5. Auditoría inmutable
-- =============================================================================
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';
select ok((select count(*) from public.auditoria) > 0, 'administrador: sí lee la auditoría de su condominio');
select throws_ok($$update public.auditoria set motivo = 'x'$$, '42501', null, 'administrador: no edita la auditoría');
select throws_ok($$delete from public.auditoria$$, '42501', null, 'administrador: no borra la auditoría');

set local request.jwt.claims = '{"sub":"22222222-2222-4222-8222-222222222222","role":"authenticated"}';
select is((select count(*)::int from public.auditoria), 0, 'capturista: no lee la auditoría');

-- Como postgres / service_role tampoco se puede (trigger)
reset role;
set local request.jwt.claims = '';
select throws_ok($$update public.auditoria set motivo = 'x'$$, '42501', null, 'ni el servidor edita la auditoría');
select throws_ok($$delete from public.auditoria$$, '42501', null, 'ni el servidor borra la auditoría');
select throws_ok(
  $$insert into public.movimientos (condominio_id, periodo_id, fecha, tipo, descripcion, monto)
    values ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'a0000000-0000-4000-8000-000000000009', '2026-09-15', 'egreso', 'Tarde', 10.00)$$,
  'P0001', null, 'ni el servidor inserta en mes cerrado'
);

-- Comprobación de que A no alteró el movimiento de B
select is(
  (select descripcion from public.movimientos where id = 'c0000000-0000-4000-8000-0000000000b1'),
  'Vigilancia B',
  'El movimiento de B sigue intacto (ni editado ni borrado por A)'
);

-- =============================================================================
-- 6. Reabrir con motivo y re-sincronizar el saldo inicial (como admin de A)
--    Septiembre: saldo inicial 1000 + ingreso 500 = 1500. Octubre quedó en 1000.
-- =============================================================================
set local role authenticated;
set local request.jwt.claims = '{"sub":"11111111-1111-4111-8111-111111111111","role":"authenticated"}';

select lives_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000009', 'abierto', 'Corregir factura de vigilancia')$$,
  'administrador: reabre septiembre con motivo'
);
select is(
  (select count(*)::int from public.auditoria
   where tabla = 'periodos'
     and registro_id = 'a0000000-0000-4000-8000-000000000009'
     and motivo = 'Corregir factura de vigilancia'
     and antes ->> 'estado' = 'cerrado'
     and despues ->> 'estado' = 'abierto'),
  1,
  'Reabrir deja el motivo en la auditoría'
);
select throws_like(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000010', 'en_revision')$$,
  '%no coincide con el saldo final del mes anterior%',
  'Octubre no pasa a revisión si su saldo inicial no es el saldo final de septiembre'
);
select lives_ok(
  $$update public.periodos set saldo_banco_cierre = 1500.00 where id = 'a0000000-0000-4000-8000-000000000009'$$,
  'administrador: captura el saldo del banco de septiembre'
);
select lives_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000009', 'en_revision')$$,
  'administrador: envía septiembre a revisión'
);
select lives_ok(
  $$select public.cambiar_estado_periodo('a0000000-0000-4000-8000-000000000009', 'cerrado')$$,
  'administrador: cierra septiembre'
);
select is(
  (select saldo_inicial from public.periodos where id = 'a0000000-0000-4000-8000-000000000010'),
  1500.00::numeric(14,2),
  'Al cerrar septiembre, el saldo inicial de octubre se actualiza solo'
);

-- Signo de la diferencia: saldo calculado − saldo del banco (como diferenciaConciliacion).
-- Octubre: 1500 − 798 = 702 calculado; banco 1000  =>  diferencia −298.
update public.periodos set saldo_banco_cierre = 1000.00 where id = 'a0000000-0000-4000-8000-000000000010';
select is(
  (select diferencia from public.resumen_periodo('a0000000-0000-4000-8000-000000000010')),
  -298.00::numeric(14,2),
  'resumen_periodo: diferencia = saldo calculado − saldo del banco'
);

-- "Es correcto" (revisado_duplicado) se borra solo si cambia el monto.
update public.movimientos set revisado_duplicado = true where id = 'c0000000-0000-4000-8000-0000000000a1';
with u as (
  update public.movimientos m
     set monto = 799.00
    from (select id, revisado_duplicado as antes from public.movimientos
          where id = 'c0000000-0000-4000-8000-0000000000a1') a
   where m.id = a.id
  returning a.antes, m.revisado_duplicado as despues
)
select is(
  array[antes, despues],
  array[true, false],
  'movimientos: marcar "Es correcto" se respeta, y al cambiar el monto se reinicia'
) from u;

select * from finish();
rollback;
