# Catálogos iniciales

Tomados de `Ingresos_Egresos_2026 - excel.xlsx` (hoja Consolidado). Se cargan como valores por defecto al crear un condominio y cada condominio los puede editar.

La **frecuencia** es una sugerencia basada en el comportamiento de enero a octubre de 2026. **Alejandro debe confirmarla.**

## 1. Cuentas de egreso (26)

| # | Cuenta | Frecuencia sugerida | Observación de 2026 |
|--:|---|---|---|
| 1 | ADMINISTRACION | mensual | Fijo de ~28,579 |
| 2 | VIGILANCIA | mensual | Pago quincenal; ~104,000 al mes |
| 3 | SERVICIO JARDINERIA, LIMPIEZA Y MANTENIMIENTO | mensual | Pago quincenal; ~58,000 al mes |
| 4 | REC. BASURA | mensual | Fijo de ~19,219 |
| 5 | PODA ARBOLES Y PALMERAS - PLANTAS ORNATO | eventual | Solo en agosto |
| 6 | POZO ENERGIA, PERMISOS, MANTENIMIENTO | mensual | Variable, de 18,000 a 100,000 |
| 7 | PLANTA TRATADORA ENERGIA, PERMISOS, MANTTO | eventual | Análisis semestral más reparaciones |
| 8 | ENERGIA ELECTRICA LUMINARIAS Y AREAS COMUNES | bimestral | Ene, mar, may, jul y sep |
| 9 | LUZ CASA CLUB Y CASETA | eventual | Ene y jul |
| 10 | CAJA CHICA | eventual | |
| 11 | SISTEMA CONTROL DE ACCESO / TAGS / QR | eventual | |
| 12 | CERCO ELECTRICO MANTENIMIENTO | eventual | Sin movimiento en 2026 |
| 13 | CAMARAS DE VIGILANCIA INSTALACION Y MANTO | eventual | |
| 14 | GASTOS DE OFICINA (Telefono, Internet, Papeleria) | mensual | |
| 15 | MANTENIMIENTO GENERAL EQUIPO E INSTALACIONES | mensual | Muy variable |
| 16 | PINTURA DE INSTALACIONES | eventual | |
| 17 | MANTO SISTEMA RIEGO, FERTILIZANTES Y PLAGAS | eventual | |
| 18 | ALBERCA INSUMOS, MANTENIMIENTO, EQUIPOS | eventual | Muy variable, de 464 a 278,000 |
| 19 | MATERIALES, EQUIPO Y HERRAMIENTAS VARIAS | mensual | |
| 20 | PROYECTOS 1 | eventual | Se puede renombrar |
| 21 | MANTO SISTEMA ELECTRICO Y LUMINARIAS | eventual | |
| 22 | CASA CLUB MANTO, MOBILIARIO, EQUIPO, DECORACION | eventual | |
| 23 | OTROS | eventual | |
| 24 | PROYECTOS 2 | eventual | Se puede renombrar |
| 25 | COMISIONES BANCARIAS | mensual | Incluye IVA de comisiones |
| 26 | IMPUESTOS SAT | eventual | |

**Cuentas nuevas sugeridas (pendientes de que Alejandro las apruebe):**
- HONORARIOS LEGALES: hoy van en Gastos de oficina y la inflan.
- DEVOLUCIONES DE DEPÓSITOS: devoluciones de depósitos de obra y de arbolada, que hoy van en OTROS.

## 2. Conceptos de ingreso

| # | Concepto |
|--:|---|
| 1 | Cuotas de mantenimiento |
| 2 | Cuotas adelantadas |
| 3 | Cuotas extraordinarias |
| 4 | Recuperación de cartera de morosidad |
| 5 | Renta de arbolada (áreas comunes) |
| 6 | Depósitos de reservación arbolada |
| 7 | Tags |
| 8 | Multas |
| 9 | Reparación de daños |
| 10 | Depósito en garantía construcciones |
| 11 | Otros ingresos |

## 3. Secciones de la bitácora de actividades

Tomadas de "Actividades - octubre 2026.pdf":

1. Obras y mantenimiento (ej. desazolve en calle Venadero)
2. Acciones administrativas ante adeudos (ej. suspensiones de suministro de agua)
3. Seguimiento a peticiones (ej. petición de vecinos, solicitud de vados al municipio)
4. Proyectos y acuerdos con terceros (ej. construcción de plaza comercial y compensación)
5. Recuperación de cartera vencida (resumen que se adjunta desde la otra aplicación)
6. Otros

## 4. Casos de prueba con datos reales (octubre 2026)

- Comisiones bancarias de octubre: 1,480.58 + 236.88 (IVA) = **1,717.46** (el Excel muestra 1,717.4628 por redondeo: la app debe guardar 2 decimales).
- Gastos de oficina de octubre: 399 + 450 + 10,000 + 798 + 798 = **12,445.00**.
- OTROS de octubre: 500 + 5,000 + 1,000 + 3,500 = **10,000.00**.
- Alerta esperada: Gastos de oficina de octubre (12,445) contra su promedio de enero a septiembre (~5,314) → **+134%**: debe alertar. Si los 10,000 de abogados se mueven a HONORARIOS LEGALES, ya no alerta.
- Duplicado esperado: Telmex 798.00 dos veces el 23/10/2026.
