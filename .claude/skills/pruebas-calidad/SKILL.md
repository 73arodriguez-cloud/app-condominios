---
name: pruebas-calidad
description: Cómo probar la app (Vitest, Playwright en viewport móvil 390x844, revisión manual en el navegador integrado) y cómo redactar la guía de prueba para Alejandro. Usar al escribir pruebas, al verificar una pantalla o flujo terminado, o al preparar la entrega de una etapa.
---

# Pruebas y calidad

## Niveles
| Nivel | Herramienta | Qué cubre | Comando |
|---|---|---|---|
| Cálculos | Vitest | `lib/calculos`, `lib/importacion`, esquemas zod | `npx vitest run` |
| Permisos | pgTAP (Supabase) | RLS y Storage por rol y condominio | `npx supabase test db` |
| Flujos | Playwright | recorridos completos en celular | `npx playwright test` |
| Revisión | Navegador integrado | lo que una prueba no ve: comodidad, textos, diseño | manual |
| Estática | ESLint + TypeScript | errores de código | `npm run lint`, `npm run build` |

## Playwright
- `playwright.config.ts` con proyecto principal `celular` (`viewport: { width: 390, height: 844 }`, `isMobile: true`, `hasTouch: true`, `locale: "es-MX"`, `timezoneId: "America/Mexico_City"`) y proyecto secundario `computadora`.
- Pruebas en `e2e/<flujo>.spec.ts`. Seleccionar elementos por rol y texto visible en español (`getByRole('button', { name: 'Guardar' })`), no por clases.
- Usuarios de prueba del seed (uno por rol) en el proyecto de **desarrollo**. Las credenciales de prueba viven en `.env.test.local` (no versionado); nunca en el código ni en reportes.
- Subidas de archivo con imágenes sintéticas de `e2e/fixtures/`.
- Flujos críticos mínimos: iniciar sesión; alta rápida de egreso con comprobante; actividad con foto; rol `actividades` no ve dinero; enviar mes a revisión con validaciones; generar y descargar PDF.

## Revisión manual en el navegador integrado
1. `npm run dev` en segundo plano; abrir `http://localhost:3000`.
2. Viewport `mobile`. Revisar: nada cortado ni con scroll horizontal, botones ≥ 44 px, teclado numérico en montos, textos en español sin errores, estados vacío/carga/error.
3. Viewport `desktop`: la versión amplia se ve ordenada.
4. Al terminar, volver el viewport a `desktop`.

## Regla de oro
Nunca reportar "pasa" sin haberlo ejecutado en esta sesión. Si algo no se pudo correr (faltan herramientas, llaves, datos), decirlo y por qué.

## Guía de prueba para Alejandro (formato)
```
### Cómo probarlo
**En tu celular**
1. Abre <URL> (o la app instalada).
2. Toca "<botón>".
3. Deberías ver: <resultado concreto, con un número o texto>.
**En la computadora**
1. ...
**Si algo no sale así**, mándame una captura de pantalla y dime en qué paso te quedaste.
```
