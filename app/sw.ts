// Service worker de la app (lo empaqueta @serwist/next en `npm run build`).
//
// Reglas:
// - /api, /auth y todo lo que no sea de nuestro dominio (Supabase, URLs firmadas
//   de Storage) va SIEMPRE a la red y nunca se guarda en el celular.
// - Páginas: NetworkFirst, pero solo se guardan las respuestas públicas. Las páginas
//   con datos del usuario (Next las marca `private` / `no-store`) no se guardan.
// - Estáticos (/_next/static, íconos, fuentes): CacheFirst.
// - Sin señal y sin copia guardada: se muestra /sin-conexion.
import type { PrecacheEntry, SerwistGlobalConfig, SerwistPlugin } from "serwist";
import { CacheFirst, ExpirationPlugin, NetworkFirst, NetworkOnly, Serwist } from "serwist";

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}

declare const self: ServiceWorkerGlobalScope;

/** Solo deja guardar respuestas 200 que no sean privadas ni `no-store`. */
const soloRespuestasPublicas: SerwistPlugin = {
  cacheWillUpdate: async ({ response }) => {
    if (!response || response.status !== 200) return null;
    const cacheControl = response.headers.get("Cache-Control") ?? "";
    if (/no-store|private/i.test(cacheControl)) return null;
    return response;
  },
};

const esRutaSoloRed = (pathname: string) =>
  pathname.startsWith("/api/") || pathname === "/api" || pathname.startsWith("/auth/");

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [
    // 1. Nunca cachear: otros dominios (Supabase, Storage firmado, etc.).
    {
      matcher: ({ sameOrigin }) => !sameOrigin,
      handler: new NetworkOnly(),
    },
    // 2. Nunca cachear: rutas de API y de inicio de sesión.
    {
      matcher: ({ url }) => esRutaSoloRed(url.pathname),
      handler: new NetworkOnly(),
    },
    // 3. Estáticos con nombre único por versión: CacheFirst.
    {
      matcher: ({ url }) => url.pathname.startsWith("/_next/static/"),
      handler: new CacheFirst({
        cacheName: "estaticos-next",
        plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
    },
    // 4. Íconos, imágenes de /public y fuentes: CacheFirst.
    {
      matcher: ({ url }) =>
        /\.(?:png|jpg|jpeg|svg|gif|webp|ico|woff2?|ttf|otf)$/i.test(url.pathname) &&
        !url.pathname.startsWith("/_next/image"),
      handler: new CacheFirst({
        cacheName: "estaticos-publicos",
        plugins: [new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 60 * 60 * 24 * 30 })],
      }),
    },
    // 5. Navegación entre pantallas (datos RSC de Next): NetworkFirst, solo públicas.
    {
      matcher: ({ request }) => request.headers.get("RSC") === "1",
      handler: new NetworkFirst({
        cacheName: "paginas-rsc",
        networkTimeoutSeconds: 10,
        plugins: [
          soloRespuestasPublicas,
          new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 }),
        ],
      }),
    },
    // 6. Páginas completas (HTML): NetworkFirst, solo públicas. Si falla → /sin-conexion.
    {
      matcher: ({ request }) => request.mode === "navigate" || request.destination === "document",
      handler: new NetworkFirst({
        cacheName: "paginas",
        networkTimeoutSeconds: 10,
        plugins: [
          soloRespuestasPublicas,
          new ExpirationPlugin({ maxEntries: 50, maxAgeSeconds: 60 * 60 * 24 }),
        ],
      }),
    },
  ],
  fallbacks: {
    entries: [
      {
        url: "/sin-conexion",
        matcher: ({ request }) => request.destination === "document",
      },
    ],
  },
});

serwist.addEventListeners();
