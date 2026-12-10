-- =============================================================================
-- Datos de prueba para la base LOCAL (se ejecuta con `npx supabase db reset`).
-- Sin nombres ni datos personales reales.
--
-- Aquí solo se crean el condominio demo con sus catálogos (docs/CATALOGOS.md) y
-- los meses de septiembre y octubre de 2026. Los usuarios demo (uno por rol),
-- los movimientos y las actividades los crea el script:
--   node --env-file=.env.local scripts/sembrar-demo.mjs
-- (así ninguna contraseña queda escrita en un archivo del repositorio).
-- Idempotente: se puede correr varias veces.
-- =============================================================================

do $$
declare
  v_condominio uuid;
begin
  select id into v_condominio
  from public.condominios
  where nombre = 'Residencial Los Encinos (DEMO)'
  limit 1;

  if v_condominio is null then
    -- Desde aquí es_servidor() = true: se permite crear sin administrador.
    v_condominio := public.crear_condominio('Residencial Los Encinos (DEMO)', '#1e40af', null);
  else
    perform public.cargar_catalogos_por_defecto(v_condominio);
  end if;

  insert into public.periodos (condominio_id, anio, mes, saldo_inicial)
  values (v_condominio, 2026, 9, 650000.00),
         (v_condominio, 2026, 10, 0)
  on conflict (condominio_id, anio, mes) do nothing;
end;
$$;
