# Prompts para Claude Code, en orden

Copia y pega cada prompt en Claude Code **uno a la vez**. Espera a que termine, prueba lo que hizo y después pasa al siguiente.

**Atajo recomendado:** puedes anteponer `/nueva-tarea` a cualquiera de estos prompts para que el director siga el procedimiento completo (plan, especialistas, control de calidad y bitácora). Al abrir una conversación nueva, empieza con `/estado-del-proyecto`. Detalles en `docs/MANUAL-DE-OPERACION.md`.

**Consejos:**
- Antes de un prompt grande, activa el **modo plan** (en la terminal, presiona `Shift + Tab` hasta que diga "plan mode"; en la app de escritorio, elige "Plan" en el selector de modo). Así Claude te explica qué va a hacer antes de tocar archivos.
- Cuando termines una tarea y vayas a empezar otra distinta, escribe `/clear` para empezar con la conversación limpia. El archivo CLAUDE.md se vuelve a leer solo.
- Si algo no funciona, pega el error tal cual y escribe: "Esto salió al probar X. Explícame qué pasó y arréglalo."

---

## Prompt 1: Que Claude entienda el proyecto (no escribe código)

```
Lee CLAUDE.md y todos los archivos de la carpeta docs/, incluidos los ejemplos de docs/ejemplos/.
Explícame en español sencillo, en máximo 15 viñetas, qué entendiste de la aplicación.
Después hazme las preguntas que necesites para empezar la Etapa 0, una por una.
No escribas código todavía.
```

## Prompt 2: Etapa 0, cimientos

```
Vamos a hacer la Etapa 0 de docs/PLAN-DE-ETAPAS.md.
Primero revisa que tenga instalado lo necesario (Node.js, Git) y dime qué falta.
Luego crea el proyecto con el stack de CLAUDE.md, con PWA y diseño pensado primero para celular.
Guíame paso a paso para crear el proyecto de Supabase de desarrollo, el repositorio privado en GitHub y el proyecto en Vercel: dime exactamente qué botones tocar y qué datos copiar.
Al final quiero abrir la URL de Vercel en mi celular, instalarla como app e iniciar sesión.
```

## Prompt 3: Base de datos y seguridad

```
Etapa 1, punto 1: diseña el esquema base según docs/ESPECIFICACION.md §5 con migraciones de Supabase y RLS en todas las tablas, aplicando la matriz de permisos del §3.
Antes de crear nada, explícame las tablas en palabras simples.
Agrega pruebas que demuestren que un usuario con rol "actividades" NO puede leer montos, y que un usuario de un condominio NO puede ver los datos de otro.
Carga los catálogos de docs/CATALOGOS.md como datos de prueba.
```

## Prompt 4: Configuración del condominio y usuarios

```
Etapa 1, puntos 2 y 3: pantalla de configuración del condominio (logo, color, catálogos editables con frecuencia) e invitación de usuarios por correo con rol.
Diseña primero para celular. Cuando termines, dime cómo probarlo desde mi teléfono.
```

## Prompt 5: Periodos y captura de movimientos

```
Etapa 1, puntos 4, 5 y 6: periodos mensuales, captura de ingresos y egresos con comprobante (cámara o archivo), detección de duplicados y validaciones para enviar a revisión.
La captura de un egreso desde el celular debe tomar menos de 30 segundos: monto, cuenta, foto y guardar.
Usa los casos de prueba de docs/CATALOGOS.md §4.
```

## Prompt 6: Bitácora de actividades

```
Etapa 1, punto 7: bitácora de actividades con secciones, fotos desde la cámara o archivos existentes, pie de foto y orden.
El rol "actividades" solo ve esta parte de la app.
```

## Prompt 7: Estado de resultados y PDF

```
Etapa 1, puntos 8 y 9: estado de resultados mensual y anual con el formato de la hoja Consolidado del Excel de ejemplo, y los dos PDF (Finanzas y Actividades) con el logo del condominio, parecidos a los PDF de docs/ejemplos/.
Agrega el botón "Compartir" para mandarlos a WhatsApp desde el celular.
Comprueba que con los datos de octubre 2026 el saldo final dé 721,686.89.
```

## Prompt 8: Revisión de la Etapa 1

```
Revisa toda la Etapa 1 como si fueras un auditor: seguridad (RLS), cálculos, experiencia en celular y errores.
Dame una lista de problemas ordenada por importancia y corrige los críticos.
Luego dame una guía de prueba para que yo y una persona de mi equipo usemos la app una semana con un condominio real.
```

Para las etapas 2 y 3, sigue el mismo patrón: "Vamos a hacer la Etapa N, punto X de docs/PLAN-DE-ETAPAS.md".
