# PWA

- `app/manifest.ts`: `name`, `short_name`, `start_url: "/"`, `display: "standalone"`, `background_color`, `theme_color`, `lang: "es-MX"`, íconos 192 y 512 (`purpose: "any"`) y 512 `maskable`.
- Íconos en `public/icons/`. Para iOS: `apple-touch-icon` 180 px y metadatos `appleWebApp` en `app/layout.tsx`.
- Service worker con `@serwist/next`: precache del shell, `NetworkFirst` para páginas, `CacheFirst` para estáticos. **Nunca** cachear respuestas con datos financieros ni URLs firmadas.
- Página `/sin-conexion` amable ("Sin conexión. Lo que ya guardaste está a salvo.") como fallback de navegación.
- `viewport`: `width=device-width, initial-scale=1, viewport-fit=cover`.
- Prueba de instalación: Android (Chrome → menú → Instalar app) e iOS (Safari → Compartir → Agregar a pantalla de inicio). Debe abrir sin barra del navegador.
- Etapa 2, cola sin conexión: IndexedDB para actividades y fotos pendientes, reintento al volver la conexión, indicador visible de "pendiente de subir".
