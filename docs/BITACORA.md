# Bitácora del proyecto

Registro de cada sesión de trabajo, la más reciente arriba. La actualiza el director con la skill `cerrar-sesion`; para retomar, escribe `/estado-del-proyecto`.

## Entradas

### 2026-12-10 — Base de datos conectada y app probada con datos ficticios
- **Hecho:** Alejandro creó `condominios-dev` (ref `mwpelzkyekjroaqzzzpl`, us-east-2) y pegó llaves. `supabase login` + `link` hechos. `db push --remote`: 6 migraciones aplicadas. Tipos regenerados con `gen types`. Datos demo sembrados (4 usuarios `*@demo.condominios.test`, Los Encinos + Las Palmas, sep cerrado / oct abierto).
- **Verificado:** 107/107 pruebas pgTAP pasan (corridas con `npx supabase db query --remote -f` porque `test db` exige Docker; ver nota abajo). 14/14 Playwright con datos (celular y computadora). Capturas a 390 px de todas las pantallas sin errores. PDF Finanzas y Actividades revisados (saldo oct demo $623,335.04 = pantalla). lint, 75 Vitest y build pasan.
- **Errores encontrados y corregidos:** (1) la URL pegada traía `/rest/v1/` → `normalizarUrlSupabase` en `lib/supabase/config.ts` y en el script demo; (2) aviso de Next "Date.now() while prerendering" en todas las pantallas → `await io()` en `lib/supabase/server.ts`; (3) PDF Actividades con hojas encogidas → quitar `wrap={false}` de `<Page>` (anotado en skill reportes-pdf).
- **Cómo correr pgTAP sin Docker:** copiar `supabase/tests/rls.test.sql` cambiando `select * from finish();` por `select num_failed() as fallan, (select string_agg(f,' | ') from finish() f) as resumen;` y ejecutar `npx supabase db query --remote --yes -f <copia>` (todo en transacción con rollback).
- **Advisors de Supabase:** solo avisos esperados (vista `periodos_estado` definer de solo lectura; funciones definer con chequeo de membresía).
- **Siguiente:** GitHub privado + Vercel para abrirla en el celular (ingeniero-despliegue + pasos de Alejandro); plantillas de correo (`docs/guias/PLANTILLAS-CORREO-SUPABASE.md`); decisiones pendientes; Etapa 2.

### 2026-12-09 — Construcción Etapas 0 y 1 (EN CURSO)
- **Etapa:** 0 (cimientos) y 1 (lo esencial)
- **Hecho hasta ahora:** Node 26 y Git instalados (winget, con permiso de Alejandro). Proyecto Next.js 16.5 creado en la raíz con todas las librerías del stack, shadcn/ui, Supabase CLI, Vitest, Playwright + chromium, git init. Descubierto: los agentes en segundo plano no tienen terminal → el director ejecuta comandos.
- **Listo y guardado (2 commits):** PWA instalable + íconos + página sin conexión; cálculos de dinero con 75 pruebas que pasan; inicio de sesión, navegación por rol y páginas provisionales; 6 migraciones con RLS, Storage, auditoría, script `scripts/sembrar-demo.mjs` (aún no aplicadas: falta Supabase). lint y build pasan.
- **Commit 60a5e2c:** captura de movimientos con foto, periodos (abrir/revisión/cerrar/reabrir), Inicio con datos, PDF Finanzas y Actividades + Compartir, correcciones de la auditoría (C1 vista periodos_estado, registro cerrado, saldo inicial encadenado, sin TRUNCATE, script demo con lista permitida). lint, 75 pruebas y build pasan. Migraciones y pgTAP (94) SIN ejecutar todavía.
- **Commit 86f85ee (2026-12-10):** bitácora de actividades con fotos, configuración + logo + catálogos, usuarios e invitación por correo, crear contraseña / olvidé contraseña (`app/auth/confirm`), crear otro condominio, RPC puede_borrar_actividad, admin ve perfiles inactivos. lint, 75 pruebas y build pasan. Revisado en navegador (celular): pantalla "sin conexión a base de datos" y "Sin conexión".
- **Commits 28d6a89 y e229ddc:** pruebas Playwright (8 sin base PASAN; 7 con base demo escritas, sin correr). Segunda auditoría: 0 críticos; se corrigieron M-a (ver PDF ya no guarda versión), M-b (NEXT_PUBLIC_SITE_URL), M-d (paginación), M-e (meses consecutivos), M-f (vínculo mismo mes), M-g (borrar fila antes que archivo). lint, 75 pruebas y build pasan.
- **BLOQUEADO EN:** Alejandro crea Supabase de desarrollo y pega llaves. Siguiente: `npx supabase login` + `link` (lo hace él), `npx supabase db push`, `npx supabase test db` (requiere Docker: si no, revisar con el auditor y probar a mano), `gen types`, `node --env-file=.env.local scripts/sembrar-demo.mjs`, `npx playwright test e2e/flujos.spec.ts`, revisión visual en navegador con usuarios demo, después GitHub + Vercel.
- **Guías para Alejandro:** `docs/guias/CONFIGURAR-SUPABASE.md` y `docs/guias/PLANTILLAS-CORREO-SUPABASE.md`.
- **Después:** con Supabase listo → db push, test db, gen types, sembrar demo, probador QA en navegador, re-auditoría.
- **Falta que Alejandro:** cree el proyecto Supabase de desarrollo (`docs/guias/CONFIGURAR-SUPABASE.md`). Después el director corre `supabase db push` y `node --env-file=.env.local scripts/sembrar-demo.mjs`.
- **Decisiones de Alejandro:** avanzar sin esperar Supabase; él creará el proyecto de desarrollo y pegará las llaves en `.env.local`.
- **Siguiente paso si se corta la sesión:** revisar qué existe en `lib/calculos/`, `supabase/migrations/`, `app/`; correr `npm run build` y `npm test`; continuar con pantallas (desarrollador-movil-pwa).

### 2026-12-09 — Capacitación del equipo
- **Etapa:** preparación (antes de la Etapa 0)
- **Qué se hizo:** se crearon 7 especialistas (`.claude/agents/`), 11 skills (`.claude/skills/`), el manual de operación, los procedimientos de colaboración, los controles de calidad y esta bitácora. Permisos del proyecto que impiden leer las llaves secretas y forzar cambios en GitHub.
- **Especialistas que participaron:** director.
- **Control de calidad:** no aplica (sin código todavía).
- **Verificación:** los 7 agentes responden y conocen su rol y `docs/equipo/COLABORACION.md`; las skills sin `paths` (`despliegue-ambientes`, `hablar-con-alejandro`) llegan precargadas; las otras 5 se corrigieron y falta confirmarlas en una sesión nueva (ver `docs/PENDIENTES.md`). `/estado-del-proyecto` funciona. Las reglas de `.claude/settings.json` quedaron activas.
- **Probado por Alejandro:** pendiente.
- **Siguiente paso:** instalar Node.js y Git, y luego `/nueva-tarea Etapa 0 de docs/PLAN-DE-ETAPAS.md`.

### 2026-12-09 — Creación del equipo
- **Etapa:** preparación
- **Qué se hizo:** se definieron los 7 especialistas y su colaboración; se mejoró `CLAUDE.md`.
- **Especialistas que participaron:** director.
- **Control de calidad:** no aplica.
- **Probado por Alejandro:** no.
- **Siguiente paso:** capacitar al equipo.
