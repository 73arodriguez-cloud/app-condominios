---
name: pantallas-moviles
description: Procedimiento y lista de verificación para construir pantallas móvil primero en Next.js App Router con Tailwind y shadcn/ui, formularios con react-hook-form y zod, Server Actions, subida de fotos y archivos a Storage, y PWA. Usar al crear o modificar cualquier página, componente, formulario o la configuración PWA.
---

# Pantallas móviles

## Procedimiento para una pantalla nueva
1. Confirmar qué roles la ven (`docs/ESPECIFICACION.md` §3) y que la base ya bloquea lo que no deben ver.
2. Ruta en `app/(app)/[condominio]/<modulo>/page.tsx` (Server Component). Cargar datos en el servidor con el cliente de Supabase de `@supabase/ssr`.
3. Interactividad en componentes cliente pequeños (`"use client"` solo ahí).
4. Mutaciones con **Server Action** en `actions.ts` del módulo:
   - Revalidar sesión y rol en el servidor.
   - Validar con el **mismo esquema zod** que usa el formulario (en `lib/validaciones/<modulo>.ts`).
   - Montos con `aCentavos` / `aPesos` de `lib/calculos/`.
   - Devolver `{ ok: true } | { ok: false, error: string }` con mensaje en español para el usuario.
   - `revalidatePath` de la ruta afectada.
5. Maquetar a **390 × 844** primero; después `md:` y `lg:`.
6. Estados: cargando (`loading.tsx` o esqueleto), vacío (texto + acción), error (`error.tsx` amable), éxito (aviso breve).
7. Verificar en el navegador integrado (preset `mobile`, luego `desktop`) antes de reportar.

## Reglas de diseño
- Navegación: barra inferior fija en celular (máx. 5 pestañas según rol), barra lateral en `md:`.
- Botón principal al alcance del pulgar (barra inferior fija o botón flotante), respetando `pb-[env(safe-area-inset-bottom)]`.
- Objetivos táctiles ≥ 44 × 44 px (`min-h-11 min-w-11`). Texto de campos ≥ 16 px (`text-base`) para que iOS no haga zoom.
- Listas y tablas: tarjetas en celular, `<table>` en `md:`.
- Dinero: `inputMode="decimal"`, mostrar con `Intl.NumberFormat('es-MX', ...)`. Fechas: `<input type="date">`.
- Contraste AA. Todo texto en español de México, tuteo cordial, sin jerga ("Guardar", "Tomar foto", "Elegir archivo").
- Íconos de `lucide-react`; componentes de `shadcn/ui` (`npx shadcn@latest add <componente>`).

## Fotos y archivos
- Siempre **dos botones**: "Tomar foto" (`<input type="file" accept="image/*" capture="environment">`) y "Elegir archivo" (`accept="image/*,application/pdf,.xml"`).
- Imágenes: `browser-image-compression` con `maxWidthOrHeight: 1600`, `maxSizeMB: 0.5`, `useWebWorker: true` antes de subir. PDF y XML se suben tal cual (límite razonable, ej. 10 MB, con mensaje claro).
- Ruta en Storage: `{condominio_id}/{tabla}/{id}/{uuid}.{ext}`. Mostrar con URL firmada.
- Mostrar progreso de subida y permitir reintentar.

## Alta rápida de egreso (objetivo < 30 s)
Monto (teclado numérico, enfocado al abrir) → cuenta (las 5 más usadas primero, luego buscador) → foto → Guardar. Lo demás (proveedor, unidad, notas) es opcional y plegado.

## PWA
Ver [pwa.md](pwa.md).
