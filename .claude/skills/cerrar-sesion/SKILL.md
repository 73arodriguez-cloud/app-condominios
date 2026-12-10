---
name: cerrar-sesion
description: Deja registro de lo hecho para que la siguiente sesión continúe sin empezar de cero. Usar al terminar una tarea o cuando Alejandro dice que va a cerrar, que terminamos por hoy, o antes de usar /clear.
---

# Cerrar sesión

1. Agrega **al inicio** de la sección "Entradas" de `docs/BITACORA.md` una entrada con este formato (fecha real de hoy):
   ```
   ### AAAA-MM-DD — <título corto>
   - **Etapa:** N, puntos X
   - **Qué se hizo:** ... (lo que Alejandro puede ver o usar)
   - **Especialistas que participaron:** ...
   - **Control de calidad:** pasó / no pasó (qué falló) / no aplica
   - **Probado por Alejandro:** sí / no / pendiente
   - **Siguiente paso:** ... (redactado para pegarlo en /nueva-tarea)
   ```
2. Actualiza `docs/PENDIENTES.md`: marca lo resuelto, agrega preguntas nuevas para Alejandro y trabajo que quedó fuera.
3. Si hubo decisiones técnicas, confirma que estén en `docs/DECISIONES.md`.
4. Si cambió algo permanente (comandos reales, estructura, reglas), actualiza `CLAUDE.md`.
5. Dile a Alejandro en 2–3 líneas qué quedó anotado y que, para continuar en otra sesión, escriba `/estado-del-proyecto`.

No hagas commit desde aquí salvo que Alejandro lo haya pedido.
