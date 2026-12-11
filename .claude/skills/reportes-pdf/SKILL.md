---
name: reportes-pdf
description: Procedimiento para generar los PDF del reporte mensual (Finanzas carta vertical y Actividades 16:9) con @react-pdf/renderer en el servidor, con logo y color del condominio, peso menor a 10 MB, versiones en Storage y botón Compartir. Usar al crear o modificar plantillas en lib/pdf o rutas que generan PDF.
---

# Reportes PDF

## Arquitectura
- Plantillas en `lib/pdf/finanzas/` y `lib/pdf/actividades/` (componentes de `@react-pdf/renderer`).
- Generación en Route Handler (`app/api/reportes/[periodo]/pdf/route.ts`) con `export const runtime = "nodejs"`. Verificar sesión y rol antes de generar.
- Los datos llegan ya calculados desde `lib/calculos/` (estado de resultados, totales). La plantilla **no suma nada**.
- Guardar el resultado en bucket `reportes`: `{condominio_id}/{anio}-{mes}/v{version}-finanzas.pdf` (y `-actividades.pdf`). Nunca sobrescribir una versión: incrementar.
- Entregar con URL firmada.

## Finanzas (carta vertical, `size="LETTER"`)
1. Portada: logo, nombre del condominio, "Reporte financiero", mes y año, color principal como franja.
2. Resumen: saldo inicial, ingresos, total, egresos, saldo final (igual que "Detalle de gastos").
3. Ingresos por concepto.
4. Tabla de egresos: fecha, concepto, monto, cuenta; encabezado repetido en cada página (`fixed`), filas sin partirse (`wrap={false}`).
- **Nunca pongas `wrap={false}` en `<Page>`**: en @react-pdf/renderer 4.9 eso hace que la hoja se encoja a la altura de su contenido (la portada sale como una tira). Úsalo solo en `<View>` (filas, tarjetas).
5. Tendencia de 12 meses: dibujar con primitivas `Svg` de react-pdf (Recharts no funciona dentro de react-pdf).
6. Pie de página con número de página ("Página 1 de N").

## Actividades (16:9, `size={[960, 540]}` en puntos, horizontal)
- Portada, una o más páginas por sección (título, descripción, fotos en cuadrícula 2×2 o 3×2 con pie), página final "Gracias".
- Fotos: usar la versión comprimida; si una foto supera ~300 KB, redimensionar en el servidor antes de incrustar.

## Reglas
- Fuentes: registrar una fuente con acentos y ñ (`Font.register`) y probar "Señalización, administración, jardinería".
- Moneda `es-MX`/MXN; fechas en español ("octubre de 2026").
- Peso objetivo < 10 MB por PDF; reportar el peso real.
- Logo ausente → portada solo con nombre, sin romper.
- Comité: solo descarga reportes aprobados. Rol `actividades`: nunca recibe el PDF de Finanzas.

## Compartir
- Celular: `navigator.share({ files: [archivo] })` si `navigator.canShare` lo permite (WhatsApp aparece en la hoja de compartir).
- Si no se puede: botón "Descargar".

## Verificación
- Con los datos de octubre 2026, el saldo final del PDF dice **$721,686.89**.
- Comparar visualmente contra `docs/ejemplos/` (solo referencia local; nunca copiarlos a `public/` ni al repositorio).
