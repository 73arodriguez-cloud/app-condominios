// Traduce los errores de Supabase (base de datos y archivos) a mensajes en
// español para el usuario. Sin secretos: se usa en el servidor y en el navegador.

type ErrorSupabase = {
  code?: string | null;
  hint?: string | null;
  message?: string | null;
  details?: string | null;
  statusCode?: string | number | null;
};

const POR_PISTA: Record<string, string | null> = {
  // null = el mensaje de la base ya es claro y trae datos útiles (mes, montos).
  periodo_cerrado: "Ese mes ya está cerrado y no se puede modificar. Solo el administrador puede reabrirlo.",
  periodo_en_revision: "Ese mes está en revisión del comité: solo el administrador puede corregirlo.",
  periodo_no_existe: null,
  fecha_fuera_de_periodo: "La fecha no corresponde al mes del movimiento. Revisa la fecha.",
  sin_clasificar: null,
  falta_saldo_banco: "Primero captura el saldo del estado de cuenta al cierre del mes.",
  saldo_no_cuadra: null,
  motivo_obligatorio: "Para reabrir un mes cerrado escribe el motivo.",
  transicion_invalida: "Ese cambio de estado no está permitido para este mes.",
  saldo_inicial_automatico:
    "El saldo inicial de este mes se toma solo del saldo final del mes anterior; no se puede escribir a mano.",
  saldo_inicial_no_coincide:
    "El saldo inicial no coincide con el saldo final del mes anterior. Revisa el mes anterior antes de seguir.",
  siguiente_mes_cerrado:
    "El mes siguiente ya está cerrado, así que este no se puede cambiar. Primero hay que reabrir el mes siguiente.",
  falta_mes_anterior: "Primero hay que abrir el mes anterior; los meses se abren en orden.",
  // Meses seguidos: el mensaje de la base dice cuál es el primer mes o cuál sigue.
  mes_anterior_al_inicio: null,
  mes_no_consecutivo: null,
  movimiento_otro_mes: null,
  actividad_vinculada:
    "Esta actividad ya está ligada al dinero del condominio. Pide al administrador que la borre.",
};

export const MENSAJE_SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";

function esErrorDeRed(mensaje: string): boolean {
  return /failed to fetch|fetch failed|network|load failed|timeout|ECONN|ENOTFOUND/i.test(mensaje);
}

/** Mensaje en español para un error de la base de datos (PostgREST / RPC). */
export function mensajeErrorBase(
  error: ErrorSupabase | null | undefined,
  porDefecto = "No pudimos guardar el cambio. Inténtalo de nuevo.",
): string {
  if (!error) return porDefecto;
  const mensaje = error.message ?? "";
  const pista = error.hint ?? "";

  if (pista && pista in POR_PISTA) {
    return POR_PISTA[pista] ?? (mensaje || porDefecto);
  }

  switch (error.code) {
    case "P0001":
    case "P0002":
      // Errores lanzados a propósito por la base: ya vienen en español.
      return mensaje || porDefecto;
    case "42501":
      return "No tienes permiso para hacer esto en este condominio o en este mes.";
    case "23505":
      return "Ese registro ya existe.";
    case "23503":
      return "La cuenta o el concepto elegido ya no existe. Elige otro.";
    case "23514":
      return "Algún dato no es válido. Revisa el monto y la descripción.";
    case "PGRST116":
      return "No encontramos ese registro. Puede que alguien lo haya borrado.";
  }

  if (/row-level security|permission denied/i.test(mensaje)) {
    return "No tienes permiso para hacer esto en este condominio o en este mes.";
  }
  if (esErrorDeRed(mensaje)) return MENSAJE_SIN_SENAL;
  return porDefecto;
}

/** Mensaje en español para un error al subir o borrar un archivo en Storage. */
export function mensajeErrorArchivo(
  error: ErrorSupabase | null | undefined,
  porDefecto = "No pudimos subir el archivo. Inténtalo de nuevo.",
): string {
  if (!error) return porDefecto;
  const mensaje = error.message ?? "";
  const estado = String(error.statusCode ?? "");
  if (/row-level security|unauthorized|permission/i.test(mensaje) || estado === "403") {
    return "No se pudo guardar el archivo: el mes está cerrado o no tienes permiso.";
  }
  if (/maximum allowed size|too large|payload/i.test(mensaje) || estado === "413") {
    return "El archivo pesa más de 10 MB. Toma la foto de nuevo o elige un archivo más ligero.";
  }
  if (/mime|content type|invalid_mime_type/i.test(mensaje) || estado === "415") {
    return "Ese tipo de archivo no se acepta. Usa una foto, un PDF o un XML.";
  }
  if (/already exists|duplicate/i.test(mensaje) || estado === "409") {
    return "Ese archivo ya se había subido.";
  }
  if (esErrorDeRed(mensaje)) return MENSAJE_SIN_SENAL;
  return porDefecto;
}
