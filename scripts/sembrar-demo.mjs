// =============================================================================
// Siembra datos DEMO (ficticios) en el proyecto de Supabase de DESARROLLO.
//
// Uso (PowerShell, desde la carpeta del proyecto):
//   $env:DEMO_PASSWORD = "una-contraseña-de-prueba"
//   node --env-file=.env.local scripts/sembrar-demo.mjs
//
// Variables de entorno:
//   NEXT_PUBLIC_SUPABASE_URL    (obligatoria)
//   SUPABASE_SERVICE_ROLE_KEY   (obligatoria, NUNCA se imprime)
//   DEMO_PASSWORD               (obligatoria, contraseña de los 4 usuarios demo)
//   SUPABASE_PROJECT_ID_DESARROLLO (obligatoria; id del proyecto de DESARROLLO.
//                                 Lista permitida: si la URL no es de ese proyecto,
//                                 el script se niega a correr)
//
// Crea (si no existen): 4 usuarios demo, "Residencial Los Encinos (DEMO)" con un
// usuario por rol, "Privada Las Palmas (DEMO)" (solo admin@ es miembro, para
// probar el aislamiento), septiembre 2026 cerrado y octubre 2026 abierto,
// movimientos y actividades ficticias. Es idempotente: correrlo dos veces no
// duplica nada.
// =============================================================================

import { createClient } from "@supabase/supabase-js";

// El panel a veces muestra la dirección con /rest/v1/ al final: nos quedamos solo con https://<proyecto>.supabase.co
let URL_SUPABASE = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
try {
  if (URL_SUPABASE) URL_SUPABASE = new URL(URL_SUPABASE).origin;
} catch {
  /* se valida más abajo */
}
const LLAVE_SERVICIO = process.env.SUPABASE_SERVICE_ROLE_KEY;
const PASSWORD_DEMO = process.env.DEMO_PASSWORD;

function fallar(mensaje) {
  console.error(`\n[sembrar-demo] ERROR: ${mensaje}\n`);
  process.exit(1);
}

if (!URL_SUPABASE || !LLAVE_SERVICIO) {
  fallar("Faltan NEXT_PUBLIC_SUPABASE_URL o SUPABASE_SERVICE_ROLE_KEY. Ejecuta con: node --env-file=.env.local scripts/sembrar-demo.mjs");
}
if (!PASSWORD_DEMO || PASSWORD_DEMO.length < 8) {
  fallar("Falta la variable DEMO_PASSWORD (mínimo 8 caracteres) con la contraseña de los usuarios demo.");
}
// Lista permitida: solo corre si la URL pertenece al proyecto de DESARROLLO declarado.
const ID_DESARROLLO = (process.env.SUPABASE_PROJECT_ID_DESARROLLO ?? "").trim().toLowerCase();
if (!ID_DESARROLLO) {
  fallar(
    "Falta la variable SUPABASE_PROJECT_ID_DESARROLLO (el identificador del proyecto de DESARROLLO, " +
      "la parte antes de .supabase.co). Sin ella el script no corre, para no tocar producción por error.",
  );
}
let hostSupabase = "";
try {
  hostSupabase = new URL(URL_SUPABASE).host.toLowerCase();
} catch {
  fallar("NEXT_PUBLIC_SUPABASE_URL no es una dirección web válida.");
}
if (!hostSupabase.startsWith(`${ID_DESARROLLO}.`)) {
  fallar(
    "NEXT_PUBLIC_SUPABASE_URL no pertenece al proyecto de desarrollo indicado en SUPABASE_PROJECT_ID_DESARROLLO. " +
      "Este script solo puede correr contra el proyecto de DESARROLLO.",
  );
}

const sb = createClient(URL_SUPABASE, LLAVE_SERVICIO, {
  auth: { persistSession: false, autoRefreshToken: false },
});

console.log(`[sembrar-demo] Proyecto: ${new URL(URL_SUPABASE).host}`);

/** Lanza un error legible si la respuesta de Supabase trae error. */
function ok({ data, error }, contexto) {
  if (error) {
    throw new Error(`${contexto}: ${error.message}${error.hint ? ` (${error.hint})` : ""}`);
  }
  return data;
}

// -----------------------------------------------------------------------------
// Datos ficticios
// -----------------------------------------------------------------------------
const DOMINIO = "demo.condominios.test";
const USUARIOS = [
  { clave: "admin", nombre: "Administración Demo", rol: "administrador" },
  { clave: "capturista", nombre: "Capturista Demo", rol: "capturista" },
  { clave: "actividades", nombre: "Bitácora Demo", rol: "actividades" },
  { clave: "comite", nombre: "Comité Demo", rol: "comite" },
].map((u) => ({ ...u, email: `${u.clave}@${DOMINIO}` }));

const CONDO_PRINCIPAL = { nombre: "Residencial Los Encinos (DEMO)", color: "#1e40af" };
const CONDO_SECUNDARIO = { nombre: "Privada Las Palmas (DEMO)", color: "#047857" };

const CUENTA = {
  ADMIN: "ADMINISTRACION",
  VIGILANCIA: "VIGILANCIA",
  JARDINERIA: "SERVICIO JARDINERIA, LIMPIEZA Y MANTENIMIENTO",
  BASURA: "REC. BASURA",
  POZO: "POZO ENERGIA, PERMISOS, MANTENIMIENTO",
  CAJA_CHICA: "CAJA CHICA",
  CAMARAS: "CAMARAS DE VIGILANCIA INSTALACION Y MANTO",
  OFICINA: "GASTOS DE OFICINA (Telefono, Internet, Papeleria)",
  ALBERCA: "ALBERCA INSUMOS, MANTENIMIENTO, EQUIPOS",
  MATERIALES: "MATERIALES, EQUIPO Y HERRAMIENTAS VARIAS",
  COMISIONES: "COMISIONES BANCARIAS",
};
const CONCEPTO = {
  CUOTAS: "Cuotas de mantenimiento",
  ADELANTADAS: "Cuotas adelantadas",
  ARBOLADA: "Renta de arbolada (áreas comunes)",
  TAGS: "Tags",
  MULTAS: "Multas",
};

const SALDO_INICIAL_SEPTIEMBRE = "650000.00";

const MOVIMIENTOS_SEPTIEMBRE = [
  { fecha: "2026-09-05", tipo: "ingreso", descripcion: "DEPOSITOS CUOTAS SEPTIEMBRE", monto: "180000.00", concepto: CONCEPTO.CUOTAS },
  { fecha: "2026-09-01", tipo: "egreso", descripcion: "PAGO ADMINISTRACION SEPTIEMBRE", monto: "28579.00", cuenta: CUENTA.ADMIN, comprobante: true },
  { fecha: "2026-09-30", tipo: "egreso", descripcion: "VIGILANCIA SEPTIEMBRE", monto: "104000.00", cuenta: CUENTA.VIGILANCIA, comprobante: true },
];

// Octubre: incluye el duplicado ficticio (798.00 el 23/10), un egreso sin cuenta
// y egresos sin comprobante (uno con justificación y otro sin ella).
const MOVIMIENTOS_OCTUBRE = [
  { fecha: "2026-10-01", tipo: "ingreso", descripcion: "DEPOSITO CUOTA MANTENIMIENTO A101", monto: "2850.00", concepto: CONCEPTO.CUOTAS, unidad: "A101" },
  { fecha: "2026-10-02", tipo: "ingreso", descripcion: "SPEI CUOTAS OCTUBRE LOTE 1", monto: "96900.00", concepto: CONCEPTO.CUOTAS },
  { fecha: "2026-10-05", tipo: "ingreso", descripcion: "SPEI CUOTAS OCTUBRE LOTE 2", monto: "74100.00", concepto: CONCEPTO.CUOTAS },
  { fecha: "2026-10-09", tipo: "ingreso", descripcion: "PAGO CUOTA ADELANTADA NOVIEMBRE B214", monto: "2850.00", concepto: CONCEPTO.ADELANTADAS, unidad: "B214" },
  { fecha: "2026-10-14", tipo: "ingreso", descripcion: "RENTA AREA COMUN EVENTO FAMILIAR", monto: "3500.00", concepto: CONCEPTO.ARBOLADA, unidad: "C305" },
  { fecha: "2026-10-15", tipo: "ingreso", descripcion: "VENTA TAGS DE ACCESO", monto: "1200.00", concepto: CONCEPTO.TAGS },
  { fecha: "2026-10-20", tipo: "ingreso", descripcion: "MULTA REGLAMENTO D410", monto: "1000.00", concepto: CONCEPTO.MULTAS, unidad: "D410" },
  { fecha: "2026-10-28", tipo: "ingreso", descripcion: "SPEI CUOTAS OCTUBRE LOTE 3", monto: "5700.00", concepto: CONCEPTO.CUOTAS },

  { fecha: "2026-10-01", tipo: "egreso", descripcion: "PAGO ADMINISTRACION OCTUBRE", monto: "28579.00", cuenta: CUENTA.ADMIN, proveedor: "Servicios Administrativos Demo", comprobante: true },
  { fecha: "2026-10-15", tipo: "egreso", descripcion: "VIGILANCIA 1A QUINCENA OCTUBRE", monto: "52000.00", cuenta: CUENTA.VIGILANCIA, proveedor: "Seguridad Privada Demo", comprobante: true },
  { fecha: "2026-10-31", tipo: "egreso", descripcion: "VIGILANCIA 2A QUINCENA OCTUBRE", monto: "52000.00", cuenta: CUENTA.VIGILANCIA, proveedor: "Seguridad Privada Demo", comprobante: true },
  { fecha: "2026-10-15", tipo: "egreso", descripcion: "JARDINERIA Y LIMPIEZA 1A QUINCENA", monto: "29000.00", cuenta: CUENTA.JARDINERIA, comprobante: true },
  { fecha: "2026-10-30", tipo: "egreso", descripcion: "JARDINERIA Y LIMPIEZA 2A QUINCENA", monto: "29000.00", cuenta: CUENTA.JARDINERIA, comprobante: true },
  { fecha: "2026-10-06", tipo: "egreso", descripcion: "RECOLECCION DE BASURA OCTUBRE", monto: "19219.00", cuenta: CUENTA.BASURA, comprobante: true },
  { fecha: "2026-10-10", tipo: "egreso", descripcion: "ENERGIA BOMBEO POZO", monto: "24350.00", cuenta: CUENTA.POZO, comprobante: true },
  { fecha: "2026-10-03", tipo: "egreso", descripcion: "PAPELERIA OFICINA", monto: "399.00", cuenta: CUENTA.OFICINA, comprobante: true },
  { fecha: "2026-10-08", tipo: "egreso", descripcion: "RECARGA TELEFONO CASETA", monto: "450.00", cuenta: CUENTA.OFICINA, comprobante: true },
  { fecha: "2026-10-12", tipo: "egreso", descripcion: "HONORARIOS DESPACHO JURIDICO DEMO", monto: "10000.00", cuenta: CUENTA.OFICINA, comprobante: true },
  { fecha: "2026-10-23", tipo: "egreso", descripcion: "TELCOM DEMO INTERNET CASETA", monto: "798.00", cuenta: CUENTA.OFICINA, referencia: "TD-102326", comprobante: true },
  { fecha: "2026-10-23", tipo: "egreso", descripcion: "TELCOM DEMO INTERNET CASETA", monto: "798.00", cuenta: CUENTA.OFICINA, referencia: "TD-102326", comprobante: true },
  { fecha: "2026-10-31", tipo: "egreso", descripcion: "COMISION POR MANEJO DE CUENTA", monto: "1480.58", cuenta: CUENTA.COMISIONES },
  { fecha: "2026-10-31", tipo: "egreso", descripcion: "IVA COMISION POR MANEJO DE CUENTA", monto: "236.88", cuenta: CUENTA.COMISIONES },
  { fecha: "2026-10-17", tipo: "egreso", descripcion: "REPARACION BOMBA DE ALBERCA", monto: "4640.00", cuenta: CUENTA.ALBERCA, justificacion: "El proveedor entrega la factura la próxima semana." },
  { fecha: "2026-10-19", tipo: "egreso", descripcion: "COMPRA MATERIAL FERRETERIA", monto: "1835.50", cuenta: CUENTA.MATERIALES, comprobante: true },
  { fecha: "2026-10-22", tipo: "egreso", descripcion: "REPOSICION CAJA CHICA", monto: "1000.00", cuenta: CUENTA.CAJA_CHICA, comprobante: true },
  { fecha: "2026-10-27", tipo: "egreso", descripcion: "CARGO SPEI SIN IDENTIFICAR 4471", monto: "3500.00", cuenta: null },
  { fecha: "2026-10-29", tipo: "egreso", descripcion: "MANTENIMIENTO CAMARAS CASETA", monto: "2900.00", cuenta: CUENTA.CAMARAS },
];

// PDF mínimo válido, para simular comprobantes sin usar documentos reales.
const PDF_FICTICIO = Buffer.from(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 100]>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF\n",
  "utf8",
);

// -----------------------------------------------------------------------------
// Ayudantes
// -----------------------------------------------------------------------------
async function buscarUsuarioPorCorreo(email) {
  const porPagina = 1000;
  for (let pagina = 1; ; pagina++) {
    const data = ok(await sb.auth.admin.listUsers({ page: pagina, perPage: porPagina }), "Listar usuarios");
    const encontrado = data.users.find((u) => (u.email ?? "").toLowerCase() === email.toLowerCase());
    if (encontrado) return encontrado;
    if (data.users.length < porPagina) return null;
  }
}

async function asegurarUsuario({ email, nombre }) {
  const existente = await buscarUsuarioPorCorreo(email);
  if (existente) {
    ok(
      await sb.auth.admin.updateUserById(existente.id, { password: PASSWORD_DEMO, user_metadata: { nombre } }),
      `Actualizar usuario ${email}`,
    );
    return existente.id;
  }
  const data = ok(
    await sb.auth.admin.createUser({
      email,
      password: PASSWORD_DEMO,
      email_confirm: true,
      user_metadata: { nombre },
    }),
    `Crear usuario ${email}`,
  );
  console.log(`  + usuario ${email}`);
  return data.user.id;
}

async function asegurarCondominio({ nombre, color }, adminId) {
  const filas = ok(
    await sb.from("condominios").select("id").eq("nombre", nombre).limit(1),
    `Buscar condominio ${nombre}`,
  );
  if (filas.length > 0) return filas[0].id;
  const id = ok(
    await sb.rpc("crear_condominio", { p_nombre: nombre, p_color: color, p_administrador: adminId }),
    `Crear condominio ${nombre}`,
  );
  console.log(`  + condominio ${nombre}`);
  return id;
}

async function asegurarMiembro(condominioId, email, rol) {
  ok(
    await sb.rpc("agregar_miembro", { p_condominio: condominioId, p_correo: email, p_rol: rol }),
    `Agregar ${email} como ${rol}`,
  );
}

async function asegurarPeriodo(condominioId, anio, mes, saldoInicial) {
  const filas = ok(
    await sb.from("periodos").select("*").eq("condominio_id", condominioId).eq("anio", anio).eq("mes", mes).limit(1),
    `Buscar periodo ${mes}/${anio}`,
  );
  if (filas.length > 0) return filas[0];
  const fila = ok(
    await sb
      .from("periodos")
      .insert({ condominio_id: condominioId, anio, mes, saldo_inicial: saldoInicial })
      .select("*")
      .single(),
    `Crear periodo ${mes}/${anio}`,
  );
  console.log(`  + periodo ${String(mes).padStart(2, "0")}/${anio}`);
  return fila;
}

async function catalogos(condominioId) {
  const cuentas = ok(
    await sb.from("cuentas_egreso").select("id, nombre").eq("condominio_id", condominioId),
    "Leer cuentas",
  );
  const conceptos = ok(
    await sb.from("conceptos_ingreso").select("id, nombre").eq("condominio_id", condominioId),
    "Leer conceptos",
  );
  const secciones = ok(
    await sb.from("secciones_actividad").select("id, nombre").eq("condominio_id", condominioId),
    "Leer secciones",
  );
  const mapa = (filas) => Object.fromEntries(filas.map((f) => [f.nombre, f.id]));
  return { cuentas: mapa(cuentas), conceptos: mapa(conceptos), secciones: mapa(secciones) };
}

async function contarMovimientos(periodoId) {
  const { count, error } = await sb
    .from("movimientos")
    .select("id", { count: "exact", head: true })
    .eq("periodo_id", periodoId);
  if (error) throw new Error(`Contar movimientos: ${error.message}`);
  return count ?? 0;
}

async function insertarMovimientos(condominioId, periodo, lista, cat, autorId) {
  for (const m of lista) {
    const cuentaId = m.cuenta ? cat.cuentas[m.cuenta] : null;
    const conceptoId = m.concepto ? cat.conceptos[m.concepto] : null;
    if (m.cuenta && !cuentaId) throw new Error(`No existe la cuenta "${m.cuenta}"`);
    if (m.concepto && !conceptoId) throw new Error(`No existe el concepto "${m.concepto}"`);

    const fila = ok(
      await sb
        .from("movimientos")
        .insert({
          condominio_id: condominioId,
          periodo_id: periodo.id,
          fecha: m.fecha,
          tipo: m.tipo,
          descripcion: m.descripcion,
          monto: m.monto,
          concepto_ingreso_id: m.tipo === "ingreso" ? conceptoId : null,
          cuenta_egreso_id: m.tipo === "egreso" ? cuentaId : null,
          unidad: m.unidad ?? null,
          proveedor: m.proveedor ?? null,
          referencia: m.referencia ?? null,
          justificacion_sin_comprobante: m.justificacion ?? null,
          origen: "manual",
          creado_por: autorId,
        })
        .select("id")
        .single(),
      `Insertar movimiento "${m.descripcion}"`,
    );

    if (m.comprobante) {
      const ruta = `${condominioId}/${fila.id}/comprobante-demo.pdf`;
      ok(
        await sb.storage.from("comprobantes").upload(ruta, PDF_FICTICIO, { contentType: "application/pdf", upsert: true }),
        `Subir comprobante de "${m.descripcion}"`,
      );
      ok(
        await sb.from("comprobantes").insert({
          condominio_id: condominioId,
          movimiento_id: fila.id,
          storage_path: ruta,
          tipo: "factura",
          nombre_archivo: "comprobante-demo.pdf",
          tipo_contenido: "application/pdf",
          tamano_bytes: PDF_FICTICIO.length,
          subido_por: autorId,
        }),
        `Registrar comprobante de "${m.descripcion}"`,
      );
    }
  }
  console.log(`  + ${lista.length} movimientos en ${String(periodo.mes).padStart(2, "0")}/${periodo.anio}`);
}

async function asegurarActividad(condominioId, periodo, a, cat) {
  const filas = ok(
    await sb.from("actividades").select("id").eq("condominio_id", condominioId).eq("titulo", a.titulo).limit(1),
    `Buscar actividad "${a.titulo}"`,
  );
  if (filas.length > 0) return filas[0].id;
  const seccionId = cat.secciones[a.seccion];
  if (!seccionId) throw new Error(`No existe la sección "${a.seccion}"`);
  const fila = ok(
    await sb
      .from("actividades")
      .insert({
        condominio_id: condominioId,
        periodo_id: periodo.id,
        fecha: a.fecha,
        seccion_id: seccionId,
        titulo: a.titulo,
        descripcion: a.descripcion,
        estado: a.estado,
        creado_por: a.autorId,
      })
      .select("id")
      .single(),
    `Crear actividad "${a.titulo}"`,
  );
  if (a.monto) {
    ok(
      await sb.from("actividades_finanzas").insert({
        actividad_id: fila.id,
        condominio_id: condominioId,
        monto_informativo: a.monto,
        movimiento_id: a.movimientoId ?? null,
      }),
      `Monto de actividad "${a.titulo}"`,
    );
  }
  console.log(`  + actividad "${a.titulo}"`);
  return fila.id;
}

const aTexto = (n) => (Math.round(Number(n) * 100) / 100).toFixed(2);

// -----------------------------------------------------------------------------
// Principal
// -----------------------------------------------------------------------------
async function main() {
  console.log("[sembrar-demo] Usuarios");
  const ids = {};
  for (const u of USUARIOS) ids[u.clave] = await asegurarUsuario(u);

  console.log("[sembrar-demo] Condominios y roles");
  const encinos = await asegurarCondominio(CONDO_PRINCIPAL, ids.admin);
  for (const u of USUARIOS) await asegurarMiembro(encinos, u.email, u.rol);
  const palmas = await asegurarCondominio(CONDO_SECUNDARIO, ids.admin);
  await asegurarMiembro(palmas, USUARIOS[0].email, "administrador");

  const cat = await catalogos(encinos);

  console.log("[sembrar-demo] Septiembre 2026 (cerrado)");
  let septiembre = await asegurarPeriodo(encinos, 2026, 9, SALDO_INICIAL_SEPTIEMBRE);
  if (septiembre.estado !== "cerrado") {
    if (septiembre.estado === "abierto" && (await contarMovimientos(septiembre.id)) === 0) {
      await insertarMovimientos(encinos, septiembre, MOVIMIENTOS_SEPTIEMBRE, cat, ids.capturista);
      await asegurarActividad(
        encinos,
        septiembre,
        {
          titulo: "Limpieza general de áreas comunes (DEMO)",
          descripcion: "Jornada de limpieza en caseta, casa club y andadores.",
          fecha: "2026-09-20",
          seccion: "Obras y mantenimiento",
          estado: "lista",
          autorId: ids.admin,
        },
        cat,
      );
    }
    const [resumen] = ok(await sb.rpc("resumen_periodo", { p_periodo: septiembre.id }), "Resumen de septiembre");
    ok(
      await sb.from("periodos").update({ saldo_banco_cierre: aTexto(resumen.saldo_final) }).eq("id", septiembre.id),
      "Saldo del banco de septiembre",
    );
    if (septiembre.estado === "abierto") {
      ok(
        await sb.rpc("cambiar_estado_periodo", { p_periodo: septiembre.id, p_nuevo_estado: "en_revision" }),
        "Enviar septiembre a revisión",
      );
    }
    septiembre = ok(
      await sb.rpc("cambiar_estado_periodo", { p_periodo: septiembre.id, p_nuevo_estado: "cerrado" }),
      "Cerrar septiembre",
    );
    console.log("  + septiembre cerrado");
  }

  console.log("[sembrar-demo] Octubre 2026 (abierto)");
  const saldoFinalSeptiembre = aTexto(
    ok(await sb.rpc("resumen_periodo", { p_periodo: septiembre.id }), "Resumen de septiembre")[0].saldo_final,
  );
  // El saldo inicial de octubre lo pone la base (saldo final de septiembre) y se
  // re-sincroniza al cerrar septiembre; esto solo es una red de seguridad.
  const octubre = await asegurarPeriodo(encinos, 2026, 10, saldoFinalSeptiembre);
  if (octubre.estado === "abierto" && aTexto(octubre.saldo_inicial) !== saldoFinalSeptiembre) {
    ok(
      await sb.from("periodos").update({ saldo_inicial: saldoFinalSeptiembre }).eq("id", octubre.id),
      "Saldo inicial de octubre",
    );
  }

  if ((await contarMovimientos(octubre.id)) === 0 && octubre.estado === "abierto") {
    await insertarMovimientos(encinos, octubre, MOVIMIENTOS_OCTUBRE, cat, ids.capturista);
  }

  if (octubre.estado === "abierto") {
    const camaras = ok(
      await sb
        .from("movimientos")
        .select("id")
        .eq("periodo_id", octubre.id)
        .eq("descripcion", "MANTENIMIENTO CAMARAS CASETA")
        .limit(1),
      "Buscar egreso de cámaras",
    );
    const actividadesOctubre = [
      {
        titulo: "Mantenimiento de cámaras en caseta (DEMO)",
        descripcion: "Limpieza de lentes y ajuste de dos cámaras de la caseta principal.",
        fecha: "2026-10-29",
        seccion: "Obras y mantenimiento",
        estado: "lista",
        autorId: ids.admin,
        monto: "2900.00",
        movimientoId: camaras[0]?.id ?? null,
      },
      {
        titulo: "Poda de setos en área de juegos (DEMO)",
        descripcion: "Poda y retiro de ramas secas junto a los juegos infantiles.",
        fecha: "2026-10-18",
        seccion: "Obras y mantenimiento",
        estado: "borrador",
        autorId: ids.actividades,
      },
      {
        titulo: "Respuesta a solicitud de reductores de velocidad (DEMO)",
        descripcion: "Se entregó al municipio la solicitud firmada por los vecinos de la calle 3.",
        fecha: "2026-10-24",
        seccion: "Seguimiento a peticiones",
        estado: "lista",
        autorId: ids.actividades,
      },
    ];
    for (const a of actividadesOctubre) await asegurarActividad(encinos, octubre, a, cat);
  }

  console.log("[sembrar-demo] Segundo condominio (aislamiento)");
  const catPalmas = await catalogos(palmas);
  const octubrePalmas = await asegurarPeriodo(palmas, 2026, 10, "120000.00");
  if ((await contarMovimientos(octubrePalmas.id)) === 0 && octubrePalmas.estado === "abierto") {
    await insertarMovimientos(
      palmas,
      octubrePalmas,
      [
        { fecha: "2026-10-03", tipo: "ingreso", descripcion: "CUOTAS OCTUBRE PALMAS", monto: "45000.00", concepto: CONCEPTO.CUOTAS },
        { fecha: "2026-10-15", tipo: "egreso", descripcion: "VIGILANCIA OCTUBRE PALMAS", monto: "38000.00", cuenta: CUENTA.VIGILANCIA },
      ],
      catPalmas,
      ids.admin,
    );
  }

  console.log("\n[sembrar-demo] Listo. Usuarios demo (contraseña = DEMO_PASSWORD):");
  for (const u of USUARIOS) console.log(`  - ${u.email}  (${u.rol})`);
}

main().catch((e) => {
  fallar(e instanceof Error ? e.message : String(e));
});
