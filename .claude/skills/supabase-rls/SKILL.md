---
name: supabase-rls
description: Procedimiento para cambios de base de datos en Supabase con aislamiento por condominio. Usar al crear o revisar migraciones, tablas, políticas RLS, funciones SQL, triggers de auditoría, buckets o políticas de Storage, seed.sql o tipos generados.
---

# Base de datos y seguridad con Supabase

## Procedimiento para cualquier cambio de esquema
1. Leer las migraciones existentes en `supabase/migrations/` para no duplicar nombres ni romper dependencias.
2. Crear migración nueva: `npx supabase migration new <verbo_objeto>` (ej. `crear_movimientos`, `agregar_frecuencia_cuentas`). **Nunca** editar una migración ya aplicada.
3. En la misma migración: tabla + `alter table ... enable row level security` + políticas + índices + trigger de auditoría si maneja dinero. Una tabla jamás queda sin RLS ni un instante.
4. Aplicar solo a **desarrollo**: `npx supabase db push`. Antes, confirmar que el proyecto enlazado es el de desarrollo (`npx supabase projects list`, el enlazado aparece marcado). Si es producción: detenerse y reportar.
5. Regenerar tipos: `npx supabase gen types typescript --project-id <id_desarrollo> > lib/supabase/database.types.ts`.
6. Correr las pruebas de RLS (ver abajo) y reportar resultado real.
7. Registrar decisiones no obvias en `docs/DECISIONES.md`.

## Patrones obligatorios

### Funciones auxiliares (una sola vez, en la migración base)
```sql
create or replace function public.mis_condominios(roles public.rol[] default null)
returns setof uuid
language sql stable security definer set search_path = public as $$
  select condominio_id from membresias
  where user_id = auth.uid() and activo
    and (roles is null or rol = any(roles));
$$;

create or replace function public.tiene_rol(p_condominio uuid, roles public.rol[])
returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from membresias
    where user_id = auth.uid() and condominio_id = p_condominio
      and activo and rol = any(roles));
$$;
```
- `security definer` siempre con `set search_path` fijo.
- Revocar ejecución pública de funciones que no deban llamarse desde el cliente.

### Política típica de tabla de negocio
```sql
create policy "leer_movimientos" on movimientos for select to authenticated
  using (tiene_rol(condominio_id, '{administrador,capturista}')
     or (tiene_rol(condominio_id, '{comite}') and periodo_publicado(periodo_id)));
create policy "escribir_movimientos" on movimientos for insert to authenticated
  with check (tiene_rol(condominio_id, '{administrador,capturista}')
          and periodo_abierto(periodo_id));
```
- Separar políticas por operación (`select`, `insert`, `update`, `delete`); `update` lleva `using` **y** `with check`.
- Nunca `using (true)`. Nunca confiar en un `condominio_id` que no se valide contra `membresias`.
- Tablas hijas (`comprobantes`, `evidencias`) llevan su propio `condominio_id` y su propia política; no dependen solo del padre.

### Rol `actividades` y dinero
- No tiene política de `select` en `movimientos`, `comprobantes`, `presupuestos`, `historico_mensual`, `reportes` (finanzas), `importaciones`.
- En `actividades`, los campos `monto_informativo` y `movimiento_id` no deben llegarle: exponer al rol `actividades` una vista `actividades_publicas` con `security_invoker = true` sin esas columnas, o revocar privilegios de columna. Documentar la opción elegida en `docs/DECISIONES.md`.

### Periodos cerrados
- Trigger `before insert or update or delete` en tablas con `periodo_id` que lance error si el periodo está `cerrado`.
- Reabrir solo por `administrador`, con `motivo` obligatorio que se guarda en `auditoria`.

### Auditoría
- Trigger genérico `after insert or update or delete` que escribe en `auditoria` (`usuario_id = auth.uid()`, `tabla`, `registro_id`, `accion`, `antes`, `despues`).
- `auditoria`: solo `select` para `administrador`; nadie puede `update` ni `delete`.

### Storage
- Buckets privados: `comprobantes`, `evidencias`, `logos`, `reportes`.
- Ruta: `{condominio_id}/{tabla}/{id}/{archivo}`. Política sobre `storage.objects` usando `(storage.foldername(name))[1]::uuid` contra `tiene_rol(...)`.
- Mismos roles que la tabla dueña (comprobantes = roles con dinero).
- Archivos al cliente solo con URL firmada de vida corta (ej. 1 hora).

### Tipos de datos
- Dinero `numeric(14,2)` con `check (monto > 0)`. Fechas `date`; marcas de tiempo `timestamptz default now()`.
- Enums de Postgres para roles y estados de `docs/ESPECIFICACION.md` §5.
- Llaves primarias `uuid default gen_random_uuid()`.
- Catálogos se desactivan (`activo = false`), no se borran.

## Pruebas de RLS
Archivo(s) en `supabase/tests/` (pgTAP, `npx supabase test db`) que, como mínimo, comprueben:
1. Usuario del condominio A no ve ni modifica nada del condominio B (cada tabla y Storage).
2. Rol `actividades` obtiene 0 filas de `movimientos` y no ve montos de actividades.
3. Comité no ve movimientos de periodos abiertos.
4. Nadie inserta en un periodo cerrado.
5. Nadie borra ni edita `auditoria`.

## Seed
`supabase/seed.sql` con un condominio de prueba, usuarios de prueba por rol y catálogos de `docs/CATALOGOS.md`. Sin nombres ni datos personales reales de condóminos.
