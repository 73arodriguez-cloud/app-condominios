---
name: control-calidad
description: Controles de calidad obligatorios antes de decir terminado, hacer commit a main, pasar de etapa o publicar en producción. Usar al cerrar cualquier tarea que cambió código, base de datos o configuración.
argument-hint: "[tarea o etapa a revisar]"
---

# Control de calidad

Alcance: $ARGUMENTS (si está vacío, los cambios desde el último commit: `git status` y `git diff`).

Marca cada punto con ✅, ❌ o "no aplica (motivo)". **Un solo ❌ en un punto obligatorio detiene la entrega.**

## Puerta 1. Construcción (obligatoria si hay código)
- [ ] `npm run lint` sin errores.
- [ ] `npm run build` sin errores.
- [ ] `npx vitest run` pasa.
Si aún no existe `package.json` (antes de la Etapa 0), marcar "no aplica".

## Puerta 2. Dinero (obligatoria si se tocó `lib/calculos`, `lib/importacion`, montos o reportes)
- [ ] Los casos de `docs/CATALOGOS.md` §4 tienen prueba y pasan.
- [ ] No hay sumas de montos fuera de `lib/calculos/`.
- [ ] Saldo final de octubre 2026 = 721,686.89 (cuando ya haya datos cargados).

## Puerta 3. Seguridad (obligatoria si se tocó `supabase/`, Server Actions, Route Handlers, Storage, `.env*` o dependencias)
- [ ] Delegar a `auditor-seguridad` con el alcance concreto. Sin hallazgos **Críticos** abiertos.
- [ ] `npx supabase test db` pasa (pruebas de RLS), si ya existen.
- [ ] `git status` no muestra `.env.local`, `docs/ejemplos/` ni archivos con datos reales.

## Puerta 4. Experiencia móvil (obligatoria si se tocó `app/` o `components/`)
- [ ] Delegar a `probador-qa`: revisión en viewport 390 × 844 y en escritorio.
- [ ] `npx playwright test` pasa en los flujos afectados, si ya existen.
- [ ] Textos visibles en español; botones ≥ 44 px; campos de dinero con teclado numérico.

## Puerta 5. Documentación (siempre)
- [ ] `docs/DECISIONES.md` tiene las decisiones técnicas nuevas.
- [ ] `docs/PENDIENTES.md` actualizado (preguntas a Alejandro, cosas que quedaron fuera).
- [ ] Si cambiaron comandos, estructura o reglas: `CLAUDE.md` actualizado.
- [ ] `.env.example` al día si hay variables nuevas.

## Puerta 6. Producción (solo si se va a publicar en producción)
- [ ] Alejandro confirmó explícitamente en el chat **esta** publicación.
- [ ] Migraciones probadas antes en desarrollo.

## Resultado
Tabla corta con cada puerta y su estado, evidencia (comando y resultado) y, si algo falló, quién lo corrige. Al final, una línea para Alejandro: "Listo para que lo pruebes" o "Todavía no: falta X".
