# Decisiones del proyecto

Cada decisión con su motivo, para no volver a discutirla. Formato: número, fecha, decisión, motivo, quién decidió. Las nuevas van al final.

| # | Fecha | Decisión | Motivo | Decidió |
|--:|---|---|---|---|
| 1 | 2026-12 | Stack: Next.js + Supabase + Vercel, PWA (ver `CLAUDE.md`) | Una sola base para celular y computadora, sin tiendas de apps, costos bajos al inicio | Alejandro |
| 2 | 2026-12 | Un solo proyecto de Supabase con aislamiento por `condominio_id` y RLS | Más simple de mantener que una base por condominio; la seguridad la impone la base | Alejandro |
| 3 | 2026-12 | Sin morosidad, cobranza, fondos apartados ni CFDI | Se llevan en otra aplicación o no aplican (`docs/ESPECIFICACION.md` §7) | Alejandro |
| 4 | 2026-12-09 | Equipo de 7 especialistas con un director que coordina; los especialistas no hablan directo con Alejandro | Alejandro tiene un solo interlocutor y los especialistas se enfocan en su área | Director |
| 5 | 2026-12-09 | El dinero se maneja en centavos enteros en TypeScript y `numeric(14,2)` en Postgres | Evita errores de redondeo (ej. 1,717.4628) | Director |
| 6 | 2026-12-09 | El rol `actividades` lee actividades a través de una vista sin montos (o permisos por columna); la opción final la documenta el arquitecto | La regla de no ver dinero debe cumplirse en la base, no en la pantalla | Director |
| 7 | 2026-12-09 | Gráfica de tendencia del PDF con dibujo propio de react-pdf, no con Recharts | Recharts no funciona dentro de react-pdf | Director |
| 8 | 2026-12-09 | Claude no puede leer `.env` ni `.env*.local` (regla en `.claude/settings.json`) | Las llaves secretas nunca pasan por la conversación | Director |
| 9 | 2026-12-10 | El dinero de una actividad (`monto_informativo`, `movimiento_id`) vive en una tabla aparte, `actividades_finanzas`, sin política de lectura para el rol `actividades`. La tabla `actividades` no tiene columnas de dinero | Es la opción más robusta: un `select *` nunca puede filtrar montos. Los permisos por columna no distinguen roles de la app (todos entran como `authenticated`) y una vista `security_invoker` dejaría la tabla original legible | Arquitecto de datos |
| 10 | 2026-12-10 | El comité ve movimientos, comprobantes, reportes y montos de actividades SOLO de meses `cerrado` | Decisión del director; el flujo de revisión con observaciones (Etapa 3) podría requerir abrirlo a `en_revision` con una migración nueva | Director |
| 11 | 2026-12-10 | El estado del mes solo cambia con la función `cambiar_estado_periodo` (las columnas `estado`, `cerrado_por`, `cerrado_en` no se pueden escribir directamente). Para enviar a revisión o cerrar, la base valida: cero movimientos sin clasificar y saldo calculado = saldo del banco. Reabrir exige motivo y queda en `auditoria` | La regla de negocio no depende de que la pantalla la respete | Arquitecto de datos |
| 12 | 2026-12-10 | Candado de mes: `cerrado` bloquea cambios en movimientos, comprobantes, actividades, evidencias y montos de actividades para todos (incluido el servidor); `en_revision` solo deja corregir al administrador | §4.2: un mes cerrado no se edita | Arquitecto de datos |
| 13 | 2026-12-10 | El rol `actividades` no lee la tabla `periodos` (tiene saldos); usa la vista `periodos_estado` (id, año, mes, estado) | Necesita elegir el mes de la actividad sin ver dinero | Arquitecto de datos |
| 14 | 2026-12-10 | Llaves foráneas compuestas `(id, condominio_id)` entre tablas hijas y padres | La base impide ligar un comprobante, cuenta o sección de otro condominio aunque el código se equivoque | Arquitecto de datos |
| 16 | 2026-12-09 | Las "retenciones" (dinero que se aparta pero sigue en el banco, como los 430,000 de vigilancia de oct-2026) **no se capturan como egreso**. Solo es egreso lo que sale del banco. Saldo de octubre 2026 = 721,686.89 | Así el saldo de la app cuadra con el estado de cuenta, y se respeta la regla de no manejar fondos apartados | Alejandro |
| 15 | 2026-12-10 | Un usuario con sesión solo puede crear condominios si ya es administrador de alguno; el primer condominio lo crea el servidor (script o service role) | Evita que cualquier cuenta registrada cree condominios | Arquitecto de datos |
