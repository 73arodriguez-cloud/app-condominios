import { expect, test, type Page } from "@playwright/test";
import {
  CONDO_SECUNDARIO,
  appConectada,
  contrasenaDemo,
  correoDemo,
  entrar,
  idDeCondominioEnSelector,
  mesDeEtiqueta,
  salir,
} from "./ayudas";

// Flujos críticos de la Etapa 1 CON la base DEMO del proyecto de DESARROLLO
// (scripts/sembrar-demo.mjs). Nunca contra producción ni con datos reales.
//
// Requisitos:
//   - DEMO_PASSWORD: contraseña de los 4 usuarios demo (no se escribe en el código).
//   - El servidor conectado a Supabase de desarrollo (.env.local) y, de preferencia,
//     NEXT_PUBLIC_SUPABASE_URL también en esta terminal.

test.skip(!process.env.DEMO_PASSWORD, "Falta DEMO_PASSWORD (contraseña de los usuarios demo).");

test.beforeEach(async ({ request }) => {
  if (process.env.NEXT_PUBLIC_SUPABASE_URL) return;
  test.skip(
    !(await appConectada(request)),
    "Falta NEXT_PUBLIC_SUPABASE_URL y el servidor no está conectado a Supabase.",
  );
});

/** Todo el texto visible de la página. */
async function textoVisible(page: Page): Promise<string> {
  return page.locator("body").innerText();
}

test.describe("inicio de sesión", () => {
  test("con contraseña incorrecta muestra un mensaje claro", async ({ page }) => {
    await page.goto("/iniciar-sesion");
    await page.getByLabel("Correo").fill(correoDemo("admin"));
    await page.getByLabel("Contraseña", { exact: true }).fill(`${contrasenaDemo()}-incorrecta`);
    await page.getByRole("button", { name: "Entrar" }).click();

    // (No se usa getByRole("alert"): Next también tiene un anunciador de rutas con ese rol.)
    await expect(page.getByText("Correo o contraseña incorrectos")).toBeVisible();
    await expect(page).toHaveURL(/\/iniciar-sesion/);
  });

  test("el administrador entra, ve su saludo y la barra inferior", async ({ page }, testInfo) => {
    await entrar(page, "admin");

    await expect(page.getByRole("heading", { name: /^Hola/ })).toBeVisible();
    await expect(page.getByText("Entraste como")).toContainText("Administrador");

    const nav = page
      .getByRole("navigation", { name: "Navegación principal" })
      .filter({ visible: true });
    await expect(nav).toHaveCount(1);

    if (testInfo.project.name === "celular") {
      // Barra inferior: exactamente 5 pestañas, en este orden.
      await expect(nav.getByRole("link")).toHaveText([
        "Inicio",
        "Movimientos",
        "Actividades",
        "Reportes",
        "Más",
      ]);
      for (const enlace of await nav.getByRole("link").all()) {
        const caja = await enlace.boundingBox();
        expect(caja!.height, "Pestaña de al menos 44 px").toBeGreaterThanOrEqual(44);
      }
    } else {
      // Computadora: barra lateral con los destinos principales y de administración.
      for (const nombre of ["Inicio", "Movimientos", "Actividades", "Reportes", "Configuración", "Usuarios", "Periodos"]) {
        await expect(nav.getByRole("link", { name: nombre, exact: true })).toBeVisible();
      }
    }
  });
});

test.describe("movimientos", () => {
  test("el administrador captura un egreso de 123.45 sin comprobante y lo ve en la lista", async ({ page }) => {
    const condominio = await entrar(page, "admin");

    // Buscar un mes abierto en el selector de Movimientos (en el demo: octubre 2026).
    await page.goto(`/${condominio}/movimientos`);
    await expect(page.getByRole("heading", { name: "Movimientos" })).toBeVisible();
    const opciones = await page.locator("main select").first().locator("option").allTextContents();
    const abierto = opciones.map((t) => t.trim()).find((t) => /abierto/i.test(t));
    test.skip(!abierto, "No hay ningún mes abierto en el condominio demo.");
    const mes = mesDeEtiqueta(abierto!);
    expect(mes, `No se entendió el mes "${abierto}"`).not.toBeNull();
    const fecha = `${mes!.anio}-${String(mes!.mes).padStart(2, "0")}-15`;

    const descripcion = `PRUEBA E2E ${Date.now()}`;

    await page.goto(`/${condominio}/movimientos/nuevo`);
    await expect(page.getByRole("heading", { name: "Nuevo movimiento" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Egreso (gasto)" })).toHaveAttribute("aria-pressed", "true");

    const monto = page.getByLabel("Monto");
    await expect(monto).toHaveAttribute("inputmode", "decimal");
    await monto.fill("123.45");
    await page.getByLabel("Fecha").fill(fecha);

    await page.getByText("Más datos (opcional)").click();
    await page.getByLabel("Descripción").fill(descripcion);

    await page.getByRole("button", { name: "Guardar" }).click();

    await page.waitForURL((url) => url.pathname === `/${condominio}/movimientos`, { timeout: 30_000 });
    await expect(page.getByText("Egreso guardado")).toBeVisible();

    // Celular: tarjeta (li). Computadora: renglón de tabla (tr). Solo cuenta el visible.
    const renglon = page.locator("li, tr").filter({ hasText: descripcion }).filter({ visible: true }).first();
    await expect(renglon).toBeVisible();
    await expect(renglon).toContainText("$123.45");
  });
});

test.describe("permisos por rol", () => {
  test("el rol actividades no puede entrar a Movimientos y nunca ve dinero", async ({ page }) => {
    const condominio = await entrar(page, "actividades");
    await expect(page).toHaveURL(new RegExp(`/${condominio}/actividades$`));

    // Pedir Movimientos directamente lo regresa a Actividades.
    await page.goto(`/${condominio}/movimientos`);
    await page.waitForURL(new RegExp(`/${condominio}/actividades$`));
    await expect(page.getByRole("heading", { name: "Actividades" })).toBeVisible();
    expect(await textoVisible(page), "Actividades no debe mostrar montos").not.toContain("$");

    // Tampoco el Inicio con saldos.
    await page.goto(`/${condominio}`);
    await page.waitForURL(new RegExp(`/${condominio}/actividades$`));

    // Barra de navegación: sin Movimientos ni Reportes.
    const nav = page.getByRole("navigation", { name: "Navegación principal" }).filter({ visible: true });
    await expect(nav.getByRole("link", { name: "Movimientos" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "Reportes" })).toHaveCount(0);

    // Detalle de una actividad (si hay alguna visible).
    const tarjetas = page.locator("main a[href*='/actividades/']").filter({ visible: true });
    const enlaces = await tarjetas.evaluateAll((as) =>
      as.map((a) => a.getAttribute("href") ?? "").filter((h) => /\/actividades\/[0-9a-f-]{36}$/i.test(h)),
    );
    if (enlaces.length > 0) {
      await page.goto(enlaces[0]);
      await expect(page.getByRole("heading").first()).toBeVisible();
      expect(await textoVisible(page), "El detalle de actividad no debe mostrar montos").not.toContain("$");
    }

    // Pantalla "Más".
    await page.goto(`/${condominio}/mas`);
    await expect(page.locator("main")).toBeVisible();
    expect(await textoVisible(page), "Más no debe mostrar montos").not.toContain("$");
  });

  test("el comité no ve el botón para crear actividades", async ({ page }) => {
    const condominio = await entrar(page, "comite");
    await page.goto(`/${condominio}/actividades`);
    await expect(page.getByRole("heading", { name: "Actividades" })).toBeVisible();

    await expect(page.getByRole("link", { name: "Nueva actividad" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Registrar la primera" })).toHaveCount(0);
    await expect(page.locator(`a[href$='/${condominio}/actividades/nueva']`)).toHaveCount(0);
  });

  test("la capturista no puede abrir otro condominio aunque tenga la dirección", async ({ page }) => {
    // 1) Como admin@ (miembro de los dos), leer la dirección de Privada Las Palmas.
    await entrar(page, "admin");
    const palmas = await idDeCondominioEnSelector(page, /Las Palmas/);
    expect(palmas).not.toBe("");
    await salir(page);

    // 2) Como capturista@ (solo Los Encinos), abrir esa dirección.
    const propio = await entrar(page, "capturista");
    expect(propio).not.toBe(palmas);

    await page.goto(`/${palmas}`);
    await expect(page.getByRole("heading", { name: "No encontramos esta pantalla" })).toBeVisible();
    await expect(page.getByText(CONDO_SECUNDARIO)).toHaveCount(0);

    await page.goto(`/${palmas}/movimientos`);
    await expect(page.getByRole("heading", { name: "No encontramos esta pantalla" })).toBeVisible();
    expect(await textoVisible(page)).not.toContain("PALMAS");
  });
});

test.describe("reportes PDF", () => {
  // Generar el PDF puede tardar unos segundos en el servidor.
  test.describe.configure({ timeout: 120_000 });

  test("el PDF de finanzas abre para el administrador y se niega al rol actividades", async ({ page }) => {
    const condominio = await entrar(page, "admin");

    await page.goto(`/${condominio}/reportes`);
    await expect(page.getByRole("heading", { name: "Reportes" })).toBeVisible();
    const opciones = page.getByLabel("Mes del reporte").locator("option");
    const lista = await opciones.evaluateAll((os) =>
      os.map((o) => ({ id: (o as HTMLOptionElement).value, texto: o.textContent ?? "" })),
    );
    // De preferencia un mes cerrado (el demo trae septiembre 2026 cerrado).
    const elegido = lista.find((o) => /cerrado/i.test(o.texto)) ?? lista[0];
    test.skip(!elegido, "El condominio demo no tiene meses.");

    const url = `/api/reportes/${condominio}/${elegido!.id}/finanzas`;

    // Nota: cada vez que el administrador abre el PDF se guarda una versión nueva
    // en el proyecto de desarrollo (comportamiento esperado de la app).
    const comoAdmin = await page.request.get(url, { timeout: 90_000 });
    expect(comoAdmin.status(), await comoAdmin.text().catch(() => "")).toBe(200);
    expect(comoAdmin.headers()["content-type"]).toContain("application/pdf");
    const cuerpo = await comoAdmin.body();
    expect(cuerpo.subarray(0, 5).toString("latin1")).toBe("%PDF-");

    await salir(page);
    const condominioActividades = await entrar(page, "actividades");
    expect(condominioActividades).toBe(condominio);

    const comoActividades = await page.request.get(url);
    expect(comoActividades.status()).toBe(403);
    expect(comoActividades.headers()["content-type"]).not.toContain("application/pdf");
  });
});
