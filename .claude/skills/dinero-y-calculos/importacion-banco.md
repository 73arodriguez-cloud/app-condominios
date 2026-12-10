# Importación del estado de cuenta (Etapa 2)

Especificación: `docs/ESPECIFICACION.md` §4.4.

## Flujo
1. **Leer archivo** en el servidor: Excel con SheetJS (`xlsx`), CSV con `papaparse`. Detectar codificación (los bancos mexicanos suelen exportar en Latin-1) y separador.
2. **Mapeo de columnas**: la primera vez el usuario elige fecha, descripción, cargo, abono, referencia. Se guarda en `mapeos_banco` por condominio y banco. Validar el mapeo con zod.
3. **Normalizar cada fila** (función pura):
   - Fecha: aceptar `dd/mm/aaaa`, `dd-mm-aaaa`, número de serie de Excel; zona `America/Mexico_City`.
   - Montos: quitar `$`, comas de miles, espacios; paréntesis o signo menos = negativo. Pasar por `aCentavos`.
   - Abono > 0 → ingreso; cargo > 0 → egreso. Fila con ambos en 0 → descartar y contar.
4. **Huella**: `fecha|monto_centavos|referencia || descripcion_normalizada`. Si la huella ya existe en `movimientos` del condominio → no importar (contar como repetida).
5. **Sugerencia de clasificación**, en orden:
   1. `reglas_clasificacion` (texto contiene patrón, por prioridad).
   2. Historial: movimiento anterior con descripción parecida → misma cuenta.
   3. Sin sugerencia → "sin clasificar".
6. **Unidad/casa**: patrón configurable (por defecto letra + 2–4 dígitos, ej. `C168`, `V129`).
7. **Resultado**: lista para la pantalla de revisión en tarjetas + resumen (`filas_total`, `filas_nuevas`, repetidas, descartadas).
8. Al confirmar, una corrección del usuario puede crear regla nueva ("Siempre que diga TELMEX → Gastos de oficina").

## Pruebas mínimas
- CSV con comas de miles y acentos en Latin-1.
- Excel con fecha como número de serie.
- Archivo importado dos veces → la segunda vez 0 filas nuevas.
- Regla gana sobre historial; historial gana sobre "sin clasificar".
Usar archivos de prueba sintéticos en `lib/importacion/__fixtures__/`, nunca el estado de cuenta real.
