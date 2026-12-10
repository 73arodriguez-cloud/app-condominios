---
name: dinero-y-calculos
description: Reglas y procedimiento para cualquier cálculo de dinero de la app (saldos, estado de resultados, promedios, presupuesto contra real, alertas de desviación por frecuencia, duplicados) y para importar estados de cuenta del banco. Usar al escribir o revisar código en lib/calculos o lib/importacion, o al mostrar montos.
---

# Dinero y cálculos

## Principios
- Toda la lógica de dinero vive en funciones **puras** en `lib/calculos/` (sin base de datos, sin red, sin `Date.now()` implícito: la fecha entra como parámetro). Pantallas y PDF solo llaman a estas funciones.
- Representación interna: **centavos enteros** (`number` entero, tipo `Centavos`). Conversión única:
  - `aCentavos("1717.4628")` → redondeo a 2 decimales con "half up" → `171746`.
  - `aPesos(171746)` → `"1717.46"` (string para Postgres `numeric`).
- Nunca `0.1 + 0.2`. Nunca `parseFloat` directo sobre montos sin pasar por `aCentavos`.
- Porcentajes como razón (`0.40`), redondear solo al mostrar.
- Formato: `new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })`. Fechas: `date-fns` locale `es`, zona `America/Mexico_City` (un movimiento del 31 a las 23:30 en México pertenece al mes 31, no al siguiente).

## Fórmulas
- Saldo final = saldo inicial + Σ ingresos − Σ egresos.
- Saldo inicial del mes N = saldo final del mes N−1 (solo el primer mes se captura).
- Diferencia de conciliación = saldo calculado − saldo del estado de cuenta; para enviar a revisión debe ser 0.
- Estado de resultados: mismo orden que la hoja "Consolidado" (saldo inicial, ingresos por concepto en orden del catálogo, total ingresos, egresos por cuenta en orden del catálogo, total egresos, saldo final). Mensual y acumulado del año.

## Alertas (umbral `u`, por defecto 0.40)
| Frecuencia | Referencia | Alerta si |
|---|---|---|
| mensual | promedio de los últimos 12 meses **anteriores** (sin el mes actual) | gasto del mes > promedio × (1 + u) |
| bimestral | promedio de los bimestres anteriores, contando **solo meses con cargo** | gasto del bimestre > promedio × (1 + u) |
| eventual | presupuesto anual | acumulado del año > presupuesto anual |
| todas | presupuesto acumulado al mes | acumulado > presupuesto acumulado × (1 + u) |
- Sin historial suficiente (0 meses de referencia): no alertar por promedio, solo por presupuesto.
- Cada alerta devuelve: cuenta, monto, referencia, % de desviación, tipo de regla.

## Duplicados
- Candidato si: misma fecha **y** mismo monto **y** descripción parecida (normalizar: minúsculas, sin acentos, sin espacios dobles; parecido = una contiene a la otra o similitud ≥ 0.8).
- Se marca para revisión, nunca se borra automáticamente.

## Casos de prueba obligatorios (Vitest)
De `docs/CATALOGOS.md` §4 y `docs/PLAN-DE-ETAPAS.md`:
- Comisiones bancarias octubre: 1,480.58 + 236.88 = **1,717.46**; y 1,717.4628 se guarda como 1,717.46.
- Gastos de oficina octubre: 399 + 450 + 10,000 + 798 + 798 = **12,445.00**.
- OTROS octubre: 500 + 5,000 + 1,000 + 3,500 = **10,000.00**.
- Alerta: Gastos de oficina 12,445 vs promedio ene–sep ~5,314 → **+134%**, alerta. Sin los 10,000 de abogados → no alerta.
- Duplicado: Telmex 798.00 dos veces el 23/10/2026.
- Saldo final de octubre 2026 = **721,686.89**.
Ubicación: junto al código (`lib/calculos/saldo.test.ts`). Correr: `npx vitest run lib/calculos`.
Usar solo montos, fechas y cuentas de los ejemplos; **nunca** nombres de condóminos ni números de casa reales en las pruebas.

## Importación del banco (Etapa 2)
Ver [importacion-banco.md](importacion-banco.md).
