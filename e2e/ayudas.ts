import { expect, type APIRequestContext, type Page } from "@playwright/test";

// Ayudantes de las pruebas de extremo a extremo.
// Usuarios DEMO del proyecto de DESARROLLO (scripts/sembrar-demo.mjs).
// La contraseña NUNCA va en el código: se lee de la variable DEMO_PASSWORD.

export type RolDemo = "admin" | "capturista" | "actividades" | "comite";

export const DOMINIO_DEMO = "demo.condominios.test";
export const CONDO_PRINCIPAL = "Residencial Los Encinos (DEMO)";
export const CONDO_SECUNDARIO = "Privada Las Palmas (DEMO)";

export const TEXTO_SIN_BASE = "La app todavía no está conectada a su base de datos";

export function correoDemo(rol: RolDemo): string {
  return `${rol}@${DOMINIO_DEMO}`;
}

export function contrasenaDemo(): string {
  return process.env.DEMO_PASSWORD ?? "";
}

/**
 * Pregunta al servidor si la app ya está conectada a Supabase.
 * Sin llaves, "/" muestra el aviso "La app todavía no está conectada...";
 * con llaves, "/" redirige a /iniciar-sesion.
 */
export async function appConectada(request: APIRequestContext): Promise<boolean> {
  const respuesta = await request.get("/", { maxRedirects: 0 });
  if (respuesta.status() >= 300 && respuesta.status() < 400) return true;
  const html = await respuesta.text();
  return !html.includes(TEXTO_SIN_BASE);
}

/** Primer segmento de la ruta (el id del condominio), p. ej. /abc-123/actividades → abc-123. */
export function idCondominioDeUrl(url: string): string {
  const [primero] = new URL(url).pathname.split("/").filter(Boolean);
  return primero ?? "";
}

/**
 * Inicia sesión con el usuario demo del rol indicado y deja la página dentro
 * de "Residencial Los Encinos (DEMO)". Devuelve el id de ese condominio.
 * (admin@ tiene dos condominios: en el selector elige Los Encinos.)
 */
export async function entrar(page: Page, rol: RolDemo): Promise<string> {
  await page.goto("/iniciar-sesion");
  await page.getByLabel("Correo").fill(correoDemo(rol));
  await page.getByLabel("Contraseña", { exact: true }).fill(contrasenaDemo());
  await page.getByRole("button", { name: "Entrar" }).click();

  await page.waitForURL((url) => !url.pathname.startsWith("/iniciar-sesion"), { timeout: 30_000 });

  // Varios condominios → selector "Elige un condominio".
  const selector = page.getByRole("heading", { name: "Elige un condominio" });
  const enlaceEncinos = page.getByRole("link", { name: /Los Encinos/ });
  const enRaiz = () => new URL(page.url()).pathname === "/";
  if (enRaiz()) {
    // "/" o redirige a un condominio, o muestra el selector: esperar cualquiera de los dos.
    await expect(async () => {
      if (!enRaiz()) return;
      await expect(selector).toBeVisible({ timeout: 1_000 });
    }).toPass({ timeout: 30_000 });
    if (enRaiz()) {
      await enlaceEncinos.click();
      await page.waitForURL((url) => url.pathname !== "/");
    }
  }

  const id = idCondominioDeUrl(page.url());
  expect(id, "Después de entrar debería estar dentro de un condominio").not.toBe("");
  return id;
}

/** Cierra la sesión borrando las cookies (más rápido que tocar "Salir"). */
export async function salir(page: Page): Promise<void> {
  await page.context().clearCookies();
}

/** Lee el id de un condominio desde el selector de "/" (solo admin@ ve el selector). */
export async function idDeCondominioEnSelector(page: Page, nombre: RegExp): Promise<string> {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Elige un condominio" })).toBeVisible();
  const href = await page.getByRole("link", { name: nombre }).getAttribute("href");
  expect(href, `No se encontró el enlace de ${nombre}`).toBeTruthy();
  return idCondominioDeUrl(new URL(href as string, page.url()).toString());
}

const MESES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];

/** Convierte "Octubre 2026 · Abierto" en { anio: 2026, mes: 10 }. */
export function mesDeEtiqueta(etiqueta: string): { anio: number; mes: number } | null {
  const m = etiqueta.toLowerCase().match(/([a-záéíóú]+)\s+(\d{4})/);
  if (!m) return null;
  const mes = MESES.indexOf(m[1] ?? "") + 1;
  if (mes === 0) return null;
  return { anio: Number(m[2]), mes };
}
