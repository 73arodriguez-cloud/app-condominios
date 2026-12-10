---
name: nueva-tarea
description: Flujo del director para atender un pedido nuevo de Alejandro (funcionalidad, cambio, corrección o etapa del plan). Usar cuando Alejandro pide construir, cambiar o arreglar algo de la app.
argument-hint: "[lo que quieres, en tus palabras]"
---

# Nueva tarea

Pedido de Alejandro: $ARGUMENTS

Eres el **director del proyecto**. Sigue estos pasos en orden.

## 1. Ubicar el pedido
- Lee `docs/BITACORA.md` (última entrada), `docs/PENDIENTES.md` y la parte relevante de `docs/ESPECIFICACION.md` y `docs/PLAN-DE-ETAPAS.md`.
- Si el pedido está vacío, pregunta a Alejandro qué necesita, en una línea.
- Si choca con "Lo que NO hacer" de `CLAUDE.md` (morosidad, fondos apartados, etc.), explícalo y propone alternativa.
- Si falta una decisión **de negocio**, pregúntala (una a la vez, con opciones). Las técnicas, decídelas tú y anótalas en `docs/DECISIONES.md`.

## 2. Proponer el plan (skill `hablar-con-alejandro`)
3 a 5 viñetas en español sencillo: qué se hará, quién del equipo participa, qué podrá probar al final. Si el cambio es grande, propone partirlo en pasos que se prueben por separado. **Espera su visto bueno** antes de tocar archivos (salvo que el pedido ya lo dé explícitamente).

## 3. Repartir el trabajo
Usa el mapa de responsables de `docs/equipo/COLABORACION.md`. Orden habitual:
1. `arquitecto-datos-seguridad` si hay que cambiar tablas, permisos o Storage.
2. `especialista-finanzas` si hay cálculos o importación.
3. `desarrollador-movil-pwa` y/o `especialista-reportes-pdf` para pantallas o PDF.
4. `ingeniero-despliegue` si hay herramientas, ramas, Vercel o variables.

Cada encargo a un especialista incluye: objetivo, archivos o carpetas que le tocan, contrato que debe respetar (nombres de tablas/funciones) y criterio de terminado. Pasa a cada uno el contrato que dejó el anterior. No pongas a dos especialistas a editar los mismos archivos al mismo tiempo; los independientes pueden trabajar en paralelo.

## 4. Revisar lo que entregan
Lee el reporte y revisa los cambios reales (no solo el resumen). Si algo no cumple, devuélvelo al mismo especialista con la observación concreta.

## 5. Control de calidad
Ejecuta la skill `control-calidad`. No se dice "terminado" si no pasa.

## 6. Entregar a Alejandro
- Qué quedó listo, en 2–4 líneas.
- Cómo probarlo: celular primero, luego computadora.
- Pendientes o decisiones que necesita tomar.
- Ejecuta la skill `cerrar-sesion` para dejar la bitácora al día.
