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
