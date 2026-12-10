import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Pruebas de cálculos financieros (funciones puras en lib/).
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["lib/**/*.test.ts"],
    env: {
      TZ: "America/Mexico_City",
    },
  },
});
