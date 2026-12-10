# Cómo arrancar este proyecto con Claude Code

Guía para Alejandro. Sigue los pasos en orden; los tres primeros se hacen una sola vez.

## Qué hay en esta carpeta

| Archivo | Para qué sirve |
|---|---|
| `LEEME-PRIMERO.md` | Esta guía |
| `CLAUDE.md` | Las reglas permanentes del proyecto. Claude Code lo lee solo en cada sesión: móvil primero, PWA, seguridad, cómo hablarte |
| `docs/ESPECIFICACION.md` | Qué hace la aplicación, módulo por módulo, roles y base de datos |
| `docs/CATALOGOS.md` | Tus 26 cuentas de gasto, conceptos de ingreso, secciones de actividades y casos de prueba con datos reales |
| `docs/PLAN-DE-ETAPAS.md` | Qué se construye en cada etapa y cómo saber que quedó lista |
| `docs/PROMPTS.md` | Los mensajes que vas a copiar y pegar en Claude Code, en orden |
| `docs/ejemplos/` | Tu Excel y tus dos PDF de octubre. Nunca se suben a internet (ya está indicado en CLAUDE.md) |
| `docs/MANUAL-DE-OPERACION.md` | Cómo trabajar con tu equipo de especialistas y tus comandos (`/nueva-tarea`, `/estado-del-proyecto`…) |
| `docs/BITACORA.md`, `docs/PENDIENTES.md`, `docs/DECISIONES.md` | La memoria del proyecto: qué se hizo, qué falta y qué se decidió |
| `.claude/` | Los especialistas (`agents/`), lo que aprendieron (`skills/`) y los permisos de seguridad |

## Paso 1: Crea tus cuentas (gratis para empezar)

Usa el mismo correo en las tres. En Vercel y Supabase elige **"Continuar con GitHub"** para que queden conectadas.

1. **GitHub** (github.com): aquí se guarda el código. El repositorio será **privado**.
2. **Supabase** (supabase.com): la base de datos, el inicio de sesión y donde se guardan las fotos y facturas. Vas a crear dos proyectos: uno de **desarrollo** y, más adelante, uno de **producción**. Elige la región más cercana a México.
3. **Vercel** (vercel.com): donde vive la aplicación en internet, con su dirección web.

## Paso 2: Instala lo necesario en tu computadora

1. **Claude Code.** La forma más sencilla para ti es la app de escritorio de Claude: entra con tu cuenta y abre la pestaña **Code**. Ya incluye Claude Code. Necesitas un plan de pago de Claude.
2. **Node.js**, versión LTS (nodejs.org): permite ejecutar la aplicación en tu computadora mientras se construye.
3. **Git** (git-scm.com): guarda el historial de cambios y lo sube a GitHub.

Si algo de esto falla, no te preocupes: el Prompt 2 le pide a Claude Code que revise qué falta y te guíe.

## Paso 3: Prepara la carpeta

1. Descomprime este paquete en una carpeta fácil de encontrar, por ejemplo `Documentos/app-condominios`.
2. Copia tus archivos de ejemplo dentro de `docs/ejemplos/`. Ya vienen incluidos; si cambias de condominio de prueba, reemplázalos.
3. En Claude Code, abre esa carpeta como proyecto.

## Paso 4: Empieza

Abre `docs/PROMPTS.md` y pega el **Prompt 1**. A partir de ahí, sigue los prompts uno por uno.

## Cosas importantes que debes saber

**Costos.** Para construir y probar, los planes gratuitos alcanzan. Antes de usarla con tus clientes reales:

- **Vercel:** el plan gratuito (Hobby) es solo para uso personal y no comercial; todo uso comercial requiere el plan Pro o Enterprise. Como administras condominios de forma profesional, al pasar a producción necesitarás **Vercel Pro**.
- **Supabase:** el plan gratuito incluye 0.5 GB de base de datos por proyecto y 1 GB para archivos, y pausa los proyectos que pasan una semana con poca actividad. Con las fotos y facturas de 3 condominios, 1 GB se llena rápido. El plan **Pro** cuesta desde 25 USD al mes, incluye 100 GB de archivos y no pausa los proyectos.

**Tu papel.** No necesitas entender el código. Tu trabajo es:
1. Decir qué quieres en tus palabras.
2. Probar en tu celular cada cosa que Claude termine.
3. Decir qué no te gustó o qué falta.

**Seguridad.** Nunca pegues contraseñas ni llaves en el chat si no te las pide un paso de configuración explicado. Nunca compartas el archivo `.env.local`. Antes de que Claude toque la base de datos de **producción**, te va a pedir confirmación: lee bien antes de decir que sí.

**Si te atoras.** Escribe en Claude Code: "No entendí, explícamelo como si nunca hubiera usado una computadora para programar." Funciona.
