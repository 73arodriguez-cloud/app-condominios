---
name: despliegue-ambientes
description: Procedimiento para herramientas, Git, GitHub, Vercel, variables de entorno y los dos proyectos de Supabase (desarrollo y producción). Usar al instalar herramientas, crear el proyecto base, hacer commits o ramas, configurar Vercel o .env, o preparar el paso a producción.
---

# Despliegue y ambientes

## Ambientes
| Ambiente | Supabase | Vercel | Quién lo toca |
|---|---|---|---|
| Local | proyecto **desarrollo** | `npm run dev` | el equipo libremente |
| Vista previa | proyecto **desarrollo** | URL de rama | el equipo libremente |
| Producción | proyecto **producción** | `main` | **solo con confirmación explícita de Alejandro** en el chat |

Antes de cualquier comando de Supabase CLI, confirmar a qué proyecto está enlazado. Si es producción y Alejandro no lo autorizó en este mismo pedido: detenerse.

## Herramientas (Windows, PowerShell)
- Comprobar: `node --version` (LTS), `git --version`, `npx supabase --version`.
- Si faltan: indicar a Alejandro que descargue el instalador oficial (nodejs.org LTS, git-scm.com) con las opciones por defecto, y que **cierre y vuelva a abrir** la app de Claude para que se reconozcan.
- PowerShell 5.1: no usar `&&`; encadenar con `;` y `if ($?) { ... }`.

## Proyecto base (Etapa 0)
- `npx create-next-app@latest . --ts --tailwind --eslint --app --use-npm` (sin carpeta `src/`, alias `@/*`).
- Después: shadcn/ui, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Serwist, y el resto del stack **solo cuando se necesite**.
- Actualizar la sección "Comandos" de `CLAUDE.md` con los scripts reales de `package.json`.

## Variables de entorno
- `.env.example` (versionado, sin valores): `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `SUPABASE_PROJECT_ID=`.
- `.env.local` (nunca versionado): Alejandro pega ahí los valores. Claude no lee este archivo (bloqueado en `.claude/settings.json`); para saber si existe: `Test-Path .env.local`.
- Solo las variables `NEXT_PUBLIC_*` llegan al navegador. `SUPABASE_SERVICE_ROLE_KEY` nunca lleva ese prefijo.
- En Vercel: variables de Desarrollo/Vista previa apuntan a Supabase desarrollo; Producción a Supabase producción.

## Git
- Repositorio **privado**. Antes del primer commit: `git status` y confirmar que no aparecen `.env.local`, `docs/ejemplos/`, `node_modules/`.
- Commits pequeños, mensaje en español que diga qué cambió para el usuario: `Agrega captura rápida de egresos con foto`.
- `main` = producción. Cambios grandes en rama `etapa-N/<tema>`; Vercel crea una URL de vista previa para probar en el celular.
- Prohibido: `git push --force`, saltar hooks, reescribir historia publicada.
- Hacer commit o push solo cuando el director lo indique, después de pasar `/control-calidad`.

## Instrucciones para Alejandro fuera de la terminal
Numeradas, un paso por línea, con el texto exacto del botón entre comillas, qué copiar y **dónde pegarlo** (nunca una llave secreta en el chat). Ejemplo:
1. Entra a supabase.com y abre el proyecto "condominios-dev".
2. En el menú de la izquierda toca "Project Settings" y luego "API".
3. Copia el valor de "Project URL" y pégalo en `.env.local` después de `NEXT_PUBLIC_SUPABASE_URL=`.

## Paso a producción (Etapa 3)
Lista para confirmar con Alejandro antes de ejecutar: plan Vercel Pro, plan Supabase Pro, proyecto de producción creado, migraciones aplicadas, variables cargadas, primer usuario administrador, respaldo verificado. Cada punto que toque producción se confirma por separado.
