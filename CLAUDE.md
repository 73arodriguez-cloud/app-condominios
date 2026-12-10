# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# App de Administración de Condominios

Este archivo contiene las reglas permanentes del proyecto.
La especificación funcional completa está en `docs/ESPECIFICACION.md` (roles §3, módulos §4, modelo de datos §5, fuera de alcance §7). Los catálogos iniciales y los casos de prueba con datos reales están en `docs/CATALOGOS.md` (§4). El plan de trabajo por etapas está en `docs/PLAN-DE-ETAPAS.md`; `docs/PROMPTS.md` son los mensajes que Alejandro pega en orden, así que cada petición suele decir "Etapa N, punto X".

## Estado actual y entorno

- **Todavía no hay código** (diciembre 2026): solo documentación, agentes y skills. La Etapa 0 crea el proyecto Next.js. Cuando exista `package.json`, actualiza la sección "Comandos" con los scripts reales.
- La raíz del proyecto es la carpeta `app-condominios/` (donde está este archivo). Si la sesión se abrió en la carpeta de arriba, crea y ejecuta todo dentro de `app-condominios/`.
- Alejandro trabaja en **Windows con PowerShell**. El proyecto ya está fuera de OneDrive (`C:\Poyectos\app-condominios\app-condominios`); no lo regreses a una carpeta sincronizada, porque OneDrive bloquea archivos durante `npm install` y `npm run build`.
- Node.js 26 LTS y Git 2.56 instalados con winget (2026-12-09). La terminal es **PowerShell 5.1** (herramienta `PowerShell`, no `Bash`). Si `node`/`git` no se reconocen en una terminal abierta antes de instalarlos, refrescar el PATH al inicio del comando: `$env:Path = [Environment]::GetEnvironmentVariable('Path','Machine') + ';' + [Environment]::GetEnvironmentVariable('Path','User')`. `claude` no está en el PATH: Claude Code corre desde la app de escritorio.
- No hay Docker: no se puede correr Supabase local; las migraciones van al proyecto de **desarrollo** en la nube.

## Comandos

Scripts reales de `package.json` (PowerShell 5.1: encadenar con `;`, no con `&&`):

- `npm run dev`: servidor local en http://localhost:3000 (Turbopack; el service worker está apagado en desarrollo).
- `npm run build`: `next build --webpack`. Usa webpack porque `@serwist/next` (service worker) es un plugin de webpack; genera `public/sw.js` (ignorado en git). Tailwind se procesa con `postcss.config.mjs` en ambos modos.
- `npm run start`: sirve el build de producción en local (para probar PWA y modo sin conexión).
- `npm run lint`: ESLint.
- `npm test` (= `vitest run`, cálculos financieros en `lib/**/*.test.ts`); una sola: `npx vitest run lib/calculos/saldo.test.ts` o `npx vitest run -t "nombre de la prueba"`.
- `npm run test:e2e` (= `playwright test`, proyectos `celular` 390 × 844 y `computadora`; levanta `npm run dev` si no está corriendo); una sola: `npx playwright test e2e/captura.spec.ts`, o solo celular: `npx playwright test --project=celular`.
- `npm run iconos` (= `node scripts/generar-iconos.mjs`): regenera los íconos PWA en `public/icons/` y `public/apple-touch-icon.png`.
- Supabase CLI: `npx supabase migration new <nombre>`, `npx supabase db push` (solo al proyecto de **desarrollo** sin preguntar), `npx supabase gen types typescript --project-id <id> > lib/supabase/database.types.ts`.

## Quién es el usuario

- Alejandro es el dueño del proyecto. Es administrador profesional de condominios y gerente de RH. **No sabe programar.**
- Habla español (México). **Toda la comunicación con él es en español sencillo**, sin jerga técnica; cuando un término técnico sea inevitable, explícalo en una línea con un ejemplo.
- Antes de cada tarea grande: explica en 3–5 viñetas qué vas a hacer y por qué, y espera su visto bueno.
- Al terminar cada tarea: dile **cómo probarlo él mismo**, primero en el celular y después en la computadora, paso a paso (qué abrir, qué tocar, qué debería ver).
- Si algo requiere que él haga una acción fuera de la terminal (crear una cuenta, copiar una llave de Supabase, configurar Vercel), dale instrucciones numeradas, indicando en qué botón hacer clic.
- Trabaja en pasos pequeños que se puedan probar. Nunca entregues un cambio enorme de una sola vez.

## Equipo de agentes (`.claude/agents/`)

La sesión principal actúa como **director del proyecto**: conversa con Alejandro, pide su visto bueno, reparte el trabajo y le entrega el resultado en español sencillo. Los agentes no pueden preguntarle nada a Alejandro directamente; sus dudas regresan al director en su reporte.

| Agente | Le toca |
|---|---|
| `arquitecto-datos-seguridad` | Migraciones, RLS, Storage, auditoría, seed, tipos |
| `especialista-finanzas` | `lib/calculos/` y `lib/importacion/`: saldos, estado de resultados, alertas, duplicados, importación del banco, con Vitest |
| `desarrollador-movil-pwa` | Pantallas, formularios, Server Actions, cámara/archivos, PWA, gráficas |
| `especialista-reportes-pdf` | PDF de Finanzas y de Actividades, versiones en Storage, Compartir |
| `auditor-seguridad` | Revisión de solo lectura: fugas entre condominios, roles, llaves, datos reales |
| `probador-qa` | lint/build/vitest, Playwright móvil, revisión en navegador, guía de prueba para Alejandro |
| `ingeniero-despliegue` | Herramientas, GitHub, Vercel, proyectos de Supabase, `.env.example` |

Orden habitual de una funcionalidad: arquitecto (esquema y permisos) → finanzas (cálculos) → móvil o PDF (pantallas) → auditor (si tocó datos, dinero o llaves) → probador (antes de decir "terminado"). Dos agentes no editan los mismos archivos a la vez. Un hallazgo **Crítico** del auditor bloquea el commit a `main`. Quién es dueño de cada carpeta, formatos de encargo y reporte, y escalamiento: `docs/equipo/COLABORACION.md`.

### Skills (`.claude/skills/`)
- **Comandos de Alejandro** (flujo del director): `/estado-del-proyecto` al empezar, `/nueva-tarea` para cualquier pedido, `/control-calidad` antes de decir "terminado" (obligatorio), `/cerrar-sesion` al terminar. Manual para él: `docs/MANUAL-DE-OPERACION.md`.
- **Conocimiento** (vienen precargadas en cada agente vía `skills:`; no les pongas `paths:`, porque las skills con `paths` no se precargan en subagentes): `supabase-rls`, `dinero-y-calculos`, `pantallas-moviles`, `reportes-pdf`, `pruebas-calidad`, `despliegue-ambientes`, `hablar-con-alejandro`.
- Si cambia una regla técnica, se actualiza la skill correspondiente, no se duplica aquí.

### Memoria del proyecto
`docs/BITACORA.md` (qué se hizo y qué sigue), `docs/DECISIONES.md` (qué se decidió y por qué) y `docs/PENDIENTES.md` (preguntas para Alejandro). Léelos al empezar; solo el director los actualiza, con `/cerrar-sesion`.

## Producto en una frase

Aplicación web **PWA, pensada primero para celular**, donde cada condominio tiene su espacio independiente para registrar ingresos y egresos con evidencia, llevar una bitácora de actividades con fotos, analizar tendencias contra el presupuesto e historial, y generar el reporte mensual en PDF con el logo del condominio, que el comité revisa antes de su publicación.

## Stack (no cambiar sin preguntar)

| Capa | Tecnología |
|---|---|
| Framework | Next.js (App Router) + TypeScript estricto |
| Estilos / UI | Tailwind CSS + shadcn/ui, íconos lucide-react |
| Base de datos, login y archivos | Supabase (Postgres, Auth, Storage, Row Level Security) con `@supabase/ssr` |
| Hosting | Vercel (conectado al repositorio de GitHub; cada push a `main` despliega) |
| PWA | `@serwist/next` (service worker), `app/manifest.ts` |
| Formularios / validación | react-hook-form + zod |
| Gráficas | Recharts |
| PDF | `@react-pdf/renderer` generado en el servidor (Route Handler) |
| Importar Excel/CSV del banco | SheetJS (`xlsx`) y `papaparse` |
| Fotos | `browser-image-compression` antes de subir |
| Fechas | `date-fns` con locale `es`, zona horaria `America/Mexico_City` |
| Pruebas | Vitest para cálculos financieros; Playwright para flujos críticos en viewport móvil |

## Regla #1: móvil primero y PWA obligatoria

- **Diseña y prueba primero en 390 × 844 px (celular).** La versión de computadora es una mejora progresiva (`md:` y `lg:`), nunca al revés.
- Navegación móvil: barra inferior con máximo 5 pestañas, según el rol. En computadora: barra lateral.
- Objetivos táctiles de al menos 44 × 44 px. Acciones principales con el pulgar (botón flotante o barra inferior fija).
- Tablas: en celular se muestran como **tarjetas**; en computadora, como tabla.
- Campos de dinero: `inputMode="decimal"`. Campos de fecha: selector nativo.
- Cámara: `<input type="file" accept="image/*" capture="environment">` para tomar foto en el momento, **y además** la opción de elegir archivos existentes (galería, PDF de factura, XML).
- Comprimir imágenes en el navegador antes de subir (máx. ~1600 px de lado y ~500 KB).
- PWA: instalable en Android y en iOS (Agregar a pantalla de inicio), `display: standalone`, íconos de 192 y 512 px más maskable, `theme_color`, pantalla "Sin conexión" amigable y caché del shell de la app.
- Respetar el área segura de iPhone (`env(safe-area-inset-*)`).
- Toda pantalla nueva se verifica en viewport móvil antes de darla por terminada.

## Regla #2: seguridad y separación de condominios

- Un solo proyecto de Supabase con **aislamiento por `condominio_id`**. Cada tabla de negocio lleva `condominio_id`.
- **Row Level Security activado en TODAS las tablas**, sin excepción. Las políticas se basan en la tabla `membresias (user_id, condominio_id, rol)`.
- Roles: `administrador`, `capturista`, `actividades`, `comite`. Matriz de permisos en `docs/ESPECIFICACION.md` §3. **El rol `actividades` nunca puede leer montos ni movimientos**: hay que aplicarlo en RLS, no solo en la interfaz.
- Storage: buckets **privados** (`comprobantes`, `evidencias`, `logos`, `reportes`), con ruta `{condominio_id}/...` y políticas de Storage por ruta. Los archivos se muestran con URLs firmadas.
- La `service_role key` solo se usa en el servidor y nunca se expone al cliente. Las llaves van en `.env.local`, que **jamás** se sube a git. Mantener `.env.example` actualizado sin valores reales.
- Toda mutación financiera queda en `auditoria` (quién, cuándo, antes y después).

## Regla #3: dinero y cálculos

- Montos en Postgres como `numeric(14,2)`; en TypeScript, manejar como centavos enteros o con una librería decimal. **Nunca** sumar flotantes sin redondear.
- Formato de moneda: `Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })`.
- Saldo final = saldo inicial + ingresos − egresos. El saldo inicial de un mes es el saldo final del mes anterior.
- Los cálculos del estado de resultados, los promedios y las alertas viven en funciones puras con pruebas en Vitest. Los números del documento de ejemplo (`docs/ejemplos/`) sirven como casos de prueba.

## Base de datos

- Cambios de esquema **solo con migraciones** de Supabase CLI (`supabase/migrations/`), nunca editando a mano en el panel.
- Hay dos proyectos de Supabase: **desarrollo** (para pruebas) y **producción**. Nunca ejecutes migraciones, borrados o cargas de datos en producción sin pedir confirmación explícita a Alejandro.
- Generar tipos con `supabase gen types typescript` después de cada migración.
- Datos de prueba realistas en `supabase/seed.sql`, a partir de `docs/CATALOGOS.md`.

## Convenciones de código

- Nombres de tablas y columnas en español, en `snake_case` (`cuentas_egreso`, `monto`). Código en inglés o español, pero consistente dentro de cada archivo. **Todo el texto visible para el usuario va en español.**
- Estructura: `app/(auth)`, `app/(app)/[condominio]/...`, `components/`, `lib/` (supabase, cálculos, pdf, importación), `supabase/`.
- Preferir Server Components y Server Actions. Validar con zod en el servidor aunque también se valide en el cliente.
- Antes de decir "terminado": `npm run lint`, `npm run build` y las pruebas pasan.

## Git y despliegue

- Repositorio **privado** en GitHub.
- Commits pequeños con mensaje en español que diga qué cambió para el usuario.
- `main` = lo que está en producción en Vercel. Para cambios grandes, usar una rama: Vercel genera una URL de vista previa que Alejandro puede abrir en su celular.
- `docs/ejemplos/` contiene datos reales de un condominio: está en `.gitignore` y **nunca** se sube.

## Lo que NO hacer

- No agregar módulo de morosidad o cobranza (Alejandro usa otra aplicación para eso).
- No manejar "fondos apartados" ni retenciones: todo es ingreso o egreso.
- No instalar librerías nuevas fuera del stack sin explicar para qué sirven y pedir permiso.
- No borrar datos ni archivos de usuarios sin confirmación.
