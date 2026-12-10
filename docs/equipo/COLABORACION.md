# Procedimientos de colaboración del equipo

Documento para el director (sesión principal) y los especialistas de `.claude/agents/`. Las reglas generales están en `CLAUDE.md`; los procedimientos técnicos, en `.claude/skills/`.

## 1. Quién es dueño de qué

| Carpeta o archivo | Dueño (edita) | Revisa |
|---|---|---|
| `supabase/migrations/`, `supabase/tests/`, `supabase/seed.sql`, `lib/supabase/` | `arquitecto-datos-seguridad` | `auditor-seguridad` |
| `lib/calculos/`, `lib/importacion/` | `especialista-finanzas` | `probador-qa` |
| `app/` (pantallas), `components/`, `lib/validaciones/`, `app/manifest.ts`, PWA | `desarrollador-movil-pwa` | `probador-qa`, `auditor-seguridad` si hay Server Actions |
| `lib/pdf/`, rutas que generan PDF | `especialista-reportes-pdf` | `probador-qa` |
| `e2e/`, `playwright.config.ts`, `vitest.config.ts` | `probador-qa` | — |
| `package.json`, `.gitignore`, `.env.example`, `next.config.*`, Git, Vercel | `ingeniero-despliegue` | `auditor-seguridad` |
| `CLAUDE.md`, `docs/`, `.claude/` | director | — |

Un especialista que necesita un cambio en algo que no es suyo **no lo edita**: lo pide en su reporte y el director se lo encarga al dueño.

## 2. Cadena de trabajo de una funcionalidad
1. **Director**: entiende el pedido, propone plan a Alejandro, espera visto bueno (skill `nueva-tarea`).
2. **Arquitecto**: esquema, permisos y Storage → entrega el **contrato** (nombres exactos de tablas, columnas, funciones, buckets y qué rol puede qué).
3. **Finanzas**: funciones de cálculo con pruebas → entrega firmas de funciones.
4. **Móvil / PDF**: pantallas y reportes usando el contrato y las funciones; nunca recalculan dinero.
5. **Auditor**: revisa si se tocaron datos, permisos, dinero, llaves o dependencias.
6. **Probador**: verifica en celular y escritorio, corre pruebas, escribe la guía para Alejandro.
7. **Director**: `control-calidad`, entrega a Alejandro, `cerrar-sesion`.

Pasos independientes (por ejemplo, cálculos y una pantalla que no depende de ellos) pueden ir en paralelo si no comparten archivos.

### Límite técnico importante
Los especialistas lanzados desde la sesión principal corren **en segundo plano** y en ese modo Claude Code **no les da terminal** (ni PowerShell ni Bash): solo leen, buscan y escriben archivos. Por eso:
- El **director ejecuta todos los comandos** (npm, npx, git, supabase, pruebas, build) y devuelve los errores al especialista dueño.
- Los encargos dicen explícitamente "sin terminal: el director correrá X".
- El probador revisa en el navegador integrado solo si su sesión tiene esas herramientas; si no, el director hace la revisión visual.

## 3. Formato de encargo (director → especialista)
```
Objetivo: <qué debe quedar funcionando>
Contexto: Etapa N, punto X; secciones de docs a leer
Te toca editar: <carpetas>
Contrato a respetar: <tablas/funciones/nombres>
Terminado cuando: <criterio verificable>
No hagas: <límites específicos>
```

## 4. Formato de reporte (especialista → director)
Cada agente tiene su formato en su archivo, y todos incluyen:
1. Qué cambió (archivos).
2. Evidencia: comandos ejecutados y resultado **real**.
3. Contrato o firmas para los siguientes.
4. Pedidos a otros especialistas (si los hay).
5. Dudas de negocio para Alejandro, en español sencillo.

## 5. Escalamiento
| Situación | Qué hacer |
|---|---|
| Duda de negocio (cuentas, permisos del comité, formato del reporte) | El especialista la reporta; el director pregunta a Alejandro, una a la vez |
| Duda técnica | La decide el especialista dueño; si afecta a otros, el director; se anota en `docs/DECISIONES.md` |
| Hallazgo **Crítico** del auditor | Se detiene la entrega hasta corregirlo |
| Algo toca **producción** | Se detiene; el director pide confirmación explícita a Alejandro |
| Librería fuera del stack | El director explica a Alejandro para qué sirve y pide permiso |
| Dos especialistas necesitan el mismo archivo | Trabajan en secuencia, nunca a la vez |

## 6. Memoria del proyecto
- `docs/BITACORA.md`: qué se hizo en cada sesión y cuál es el siguiente paso.
- `docs/DECISIONES.md`: decisiones técnicas y de negocio con su motivo.
- `docs/PENDIENTES.md`: preguntas abiertas para Alejandro y trabajo que quedó fuera.
Los especialistas leen estos archivos; solo el director los actualiza.
