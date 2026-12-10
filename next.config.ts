import { randomUUID } from "node:crypto";
import type { NextConfig } from "next";
import withSerwistInit from "@serwist/next";

// Versión de la página "Sin conexión" guardada en el celular. En Vercel usa el
// commit desplegado; en local, un valor nuevo en cada build.
const revision = process.env.VERCEL_GIT_COMMIT_SHA ?? randomUUID();

// @serwist/next es un plugin de webpack: por eso `npm run build` usa
// `next build --webpack`. En desarrollo (`next dev`, Turbopack) queda apagado.
const withSerwist = withSerwistInit({
  swSrc: "app/sw.ts",
  swDest: "public/sw.js",
  disable: process.env.NODE_ENV === "development",
  // No recargar la página sola al volver la señal: se perdería un formulario a medio llenar.
  reloadOnOnline: false,
  cacheOnNavigation: false,
  additionalPrecacheEntries: [
    { url: "/sin-conexion", revision },
    { url: "/manifest.webmanifest", revision },
  ],
});

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  // Tailwind se procesa con PostCSS (postcss.config.mjs), que funciona igual en
  // Turbopack (dev) y en webpack (build).
  turbopack: {},
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
        ],
      },
    ];
  },
};

export default withSerwist(nextConfig);
