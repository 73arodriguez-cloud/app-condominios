# Pendientes

La actualiza el director al cerrar cada sesión. Marca `[x]` lo resuelto y anota la respuesta.

## Decisiones que esperan a Alejandro
- [ ] Confirmar la **frecuencia** (mensual, bimestral o eventual) de las 26 cuentas de egreso (`docs/CATALOGOS.md` §1).
- [ ] ¿Se agrega la cuenta **HONORARIOS LEGALES**? (Hoy inflan Gastos de oficina y disparan la alerta de octubre.)
- [ ] ¿Se agrega la cuenta **DEVOLUCIONES DE DEPÓSITOS**? (Hoy van en OTROS.)
- [ ] ¿El comité puede ver los movimientos mientras el mes está **en revisión**, o solo cuando se cierra? (`docs/ESPECIFICACION.md` §3 dice "solo meses publicados"; el flujo de revisión de §4.8 sugiere que los ve en revisión.)

- [ ] **Saldo de octubre (importante):** con los totales del PDF "Detalle de gastos" (saldo inicial 712,147.82 + ingresos 434,003.51 − egresos 854,464.44) el saldo final es **291,686.89**, no 721,686.89. La diferencia es exactamente **430,000.00**: la partida del 31/10 "Retención para el pago de adeudo de vigilancia". ¿Ese dinero salió del banco (saldo real 291,686.89) o sigue en la cuenta? La app hoy lo trata como egreso normal.
- [ ] **Alerta bimestral:** hoy compara el cargo del mes contra el promedio de los meses con cargo de los últimos 12 meses. ¿Así, o por bimestres de calendario (ene-feb, mar-abr…)?
- [ ] Cuenta **mensual** que estuvo en $0 todo el año y este mes trae gasto: ¿debe alertar? (hoy no).
- [ ] Cuenta con **presupuesto $0** que tiene gasto: ¿debe alertar? (hoy no; se trata como "sin presupuesto").
- [ ] Un **ingreso y un egreso** del mismo día, monto y texto: ¿se marcan como posible duplicado? (hoy sí).

## Para arrancar la Etapa 0 (acciones de Alejandro)
- [ ] Instalar Node.js LTS (nodejs.org) y Git (git-scm.com); después cerrar y volver a abrir la app de Claude.
- [ ] Tener listas las cuentas de GitHub, Supabase y Vercel (`LEEME-PRIMERO.md`, paso 1).

## Trabajo que quedó fuera o para después
- [ ] **Comprobar en una conversación nueva** que las skills `supabase-rls`, `dinero-y-calculos`, `pantallas-moviles`, `reportes-pdf` y `pruebas-calidad` llegan precargadas a sus agentes (se les quitó `paths:` el 2026-12-09; la sesión de ese día no recargó el registro). Prueba: preguntar a `especialista-finanzas`, sin herramientas, qué devuelve `aCentavos("1717.4628")` (respuesta esperada: 171746).
