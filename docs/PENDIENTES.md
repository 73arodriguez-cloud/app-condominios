# Pendientes

La actualiza el director al cerrar cada sesión. Marca `[x]` lo resuelto y anota la respuesta.

## Decisiones que esperan a Alejandro
- [ ] Confirmar la **frecuencia** (mensual, bimestral o eventual) de las 26 cuentas de egreso (`docs/CATALOGOS.md` §1).
- [ ] ¿Se agrega la cuenta **HONORARIOS LEGALES**? (Hoy inflan Gastos de oficina y disparan la alerta de octubre.)
- [ ] ¿Se agrega la cuenta **DEVOLUCIONES DE DEPÓSITOS**? (Hoy van en OTROS.)
- [ ] ¿El comité puede ver los movimientos mientras el mes está **en revisión**, o solo cuando se cierra? (`docs/ESPECIFICACION.md` §3 dice "solo meses publicados"; el flujo de revisión de §4.8 sugiere que los ve en revisión.)

- [x] ~~Saldo de octubre~~ → Resuelto 2026-12-09: los 430,000 siguen en la cuenta; no se capturan como egreso. Saldo real 721,686.89 (DECISIONES #16).
- [ ] **Alerta bimestral:** hoy compara el cargo del mes contra el promedio de los meses con cargo de los últimos 12 meses. ¿Así, o por bimestres de calendario (ene-feb, mar-abr…)?
- [ ] Cuenta **mensual** que estuvo en $0 todo el año y este mes trae gasto: ¿debe alertar? (hoy no).
- [ ] Cuenta con **presupuesto $0** que tiene gasto: ¿debe alertar? (hoy no; se trata como "sin presupuesto").
- [ ] Un **ingreso y un egreso** del mismo día, monto y texto: ¿se marcan como posible duplicado? (hoy sí).

- [ ] **Rol actividades:** ¿puede ver las actividades marcadas "lista" de un mes que todavía está abierto, o solo las de meses cerrados? (hoy: sí las ve).
- [ ] ¿Solo Alejandro será administrador, o habrá otros administradores? (un administrador puede crear condominios nuevos).

- [ ] **Comité y mes en revisión:** ¿el comité debe ver los números del mes mientras está "en revisión" (para aprobarlo), o solo cuando ya está cerrado? (hoy: solo cerrado). Afecta la Etapa 3.

## Para la Etapa 3 (segunda auditoría 2026-12-10)
- I-A: el comité debe ver SOLO la versión final del PDF (marcarla al cerrar el mes y servir el archivo guardado, no regenerarlo).
- M-c: activar "Secure password change" en Supabase o limitar `crear-contrasena` a justo después del enlace del correo.

- Archivos huérfanos: al eliminar un movimiento/actividad completo, sus archivos quedan en Storage (las políticas exigen que el registro exista). Hacer limpieza del lado del servidor (arquitecto).
- Re-auditar los triggers nuevos de M-e/M-f (`revisar_vinculo_actividad_movimiento` y meses consecutivos).

## Hallazgos de seguridad menores por atender (auditoría 2026-12-09)
- M4 mensajes de "no existe cuenta con ese correo" revelan qué correos tienen cuenta; M7 limpiar cachés del celular al cerrar sesión; M8 declarar `server-only`, encabezados CSP; M9 límite de intentos de login por IP de Vercel (considerar captcha); M2 comité ve todas las versiones del PDF (definir "final" en Etapa 3).

## Para arrancar la Etapa 0 (acciones de Alejandro)
- [ ] Instalar Node.js LTS (nodejs.org) y Git (git-scm.com); después cerrar y volver a abrir la app de Claude.
- [ ] Tener listas las cuentas de GitHub, Supabase y Vercel (`LEEME-PRIMERO.md`, paso 1).

## Trabajo que quedó fuera o para después
- [ ] **Comprobar en una conversación nueva** que las skills `supabase-rls`, `dinero-y-calculos`, `pantallas-moviles`, `reportes-pdf` y `pruebas-calidad` llegan precargadas a sus agentes (se les quitó `paths:` el 2026-12-09; la sesión de ese día no recargó el registro). Prueba: preguntar a `especialista-finanzas`, sin herramientas, qué devuelve `aCentavos("1717.4628")` (respuesta esperada: 171746).
