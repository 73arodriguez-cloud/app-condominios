import { expect, test, type Page } from "@playwright/test";
import { TEXTO_SIN_BASE, appConectada } from "./ayudas";

// Pruebas que funcionan SIN Supabase configurado (sin .env.local).
// Se saltan si la app ya está conectada a su base de datos.

test.skip(
  Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
  "Supabase está configurado (NEXT_PUBLIC_SUPABASE_URL): estas pruebas son para la app sin base de datos.",
);

test.beforeEach(async ({ request }) => {
  // El servidor de desarrollo puede tener .env.local aunque esta terminal no tenga la variable.
  test.skip(await appConectada(request), "El servidor ya está conectado a Supabase.");
});

async function sinDesbordeHorizontal(page: Page) {
  const { ancho, visible } = await page.evaluate(() => ({
    ancho: document.documentElement.scrollWidth,
    visible: window.innerWidth,
  }));
  expect(ancho, "La página no debe deslizarse hacia los lados").toBeLessThanOrEqual(visible);
}

test("el inicio avisa que la app no está conectada a su base de datos", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: TEXTO_SIN_BASE })).toBeVisible();
  await sinDesbordeHorizontal(page);
});

test("iniciar sesión también muestra el aviso amable (sin errores técnicos)", async ({ page }) => {
  await page.goto("/iniciar-sesion");
  await expect(page.getByRole("heading", { name: TEXTO_SIN_BASE })).toBeVisible();
  await sinDesbordeHorizontal(page);
});

test("la pantalla Sin conexión se ve completa y su botón es cómodo para el pulgar", async ({ page }) => {
  await page.goto("/sin-conexion");
  await expect(page.getByRole("heading", { name: "Sin conexión" })).toBeVisible();

  const reintentar = page.getByRole("button", { name: "Reintentar" });
  await expect(reintentar).toBeVisible();
  const caja = await reintentar.boundingBox();
  expect(caja, "El botón Reintentar debe tener tamaño").not.toBeNull();
  expect(caja!.height, "Botón de al menos 44 px de alto").toBeGreaterThanOrEqual(44);
  expect(caja!.width, "Botón de al menos 44 px de ancho").toBeGreaterThanOrEqual(44);

  await sinDesbordeHorizontal(page);
});

test("el manifest permite instalar la app (standalone, español de México, 3 íconos)", async ({ request }) => {
  const respuesta = await request.get("/manifest.webmanifest");
  expect(respuesta.status()).toBe(200);

  const manifest = await respuesta.json();
  expect(manifest.display).toBe("standalone");
  expect(manifest.lang).toBe("es-MX");
  expect(Array.isArray(manifest.icons)).toBe(true);
  expect(manifest.icons).toHaveLength(3);

  const tamanos = manifest.icons.map((i: { sizes: string }) => i.sizes);
  expect(tamanos).toContain("192x192");
  expect(tamanos).toContain("512x512");
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);

  // Los íconos existen de verdad.
  for (const icono of manifest.icons as { src: string }[]) {
    const r = await request.get(icono.src);
    expect(r.status(), `El ícono ${icono.src} debe existir`).toBe(200);
  }
});
