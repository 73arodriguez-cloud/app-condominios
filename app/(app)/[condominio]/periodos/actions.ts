"use server";

import { revalidatePath } from "next/cache";
import { aCentavos, aPesos, claveMes, formatoMXN, nombrePeriodo, sumarMeses } from "@/lib/calculos";
import { permisoAccion } from "@/lib/auth/permiso-accion";
import {
  obtenerPeriodos,
  periodoAnteriorDe,
  saldoFinalDePeriodo,
  type EstadoPeriodo,
} from "@/lib/movimientos/consultas";
import { createClient } from "@/lib/supabase/server";
import { mensajeErrorBase, MENSAJE_SIN_SENAL } from "@/lib/supabase/errores";
import {
  erroresDeCampos,
  esquemaAbrirMes,
  esquemaId,
  esquemaMotivo,
  esquemaSaldoBanco,
  campoMonto,
  type Resultado,
} from "@/lib/validaciones/movimientos";

// Solo el administrador gestiona los meses (§3). El estado SOLO cambia con la
// función cambiar_estado_periodo de la base, que vuelve a validar todo.

const SOLO_ADMIN = ["administrador"] as const;

function refrescar(condominioId: string) {
  revalidatePath(`/${condominioId}`, "layout");
}

/** Pesos exactos para `numeric(14,2)` (Number del texto exacto de aPesos). */
const pesos = (centavos: number) => Number(aPesos(centavos));

/**
 * Abre el siguiente mes. El saldo inicial es el saldo final del mes anterior;
 * solo el primer mes del condominio se captura a mano.
 */
export async function abrirMes(
  condominioId: string,
  datos: { mes: string; saldoInicial: string },
): Promise<Resultado<{ id: string }>> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;

  const validado = esquemaAbrirMes.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa los datos.", campos: erroresDeCampos(validado.error) };
  }
  const [anio, mes] = validado.data.mes.split("-").map(Number) as [number, number];

  try {
    const periodos = await obtenerPeriodos(condominioId);
    let saldoInicial: number;

    const ultimo = periodos[0];
    if (!ultimo) {
      const saldo = campoMonto({ permitirNegativo: true, permitirCero: true }).safeParse(
        validado.data.saldoInicial,
      );
      if (!saldo.success) {
        return {
          ok: false,
          error: "Escribe el saldo inicial del primer mes.",
          campos: { saldoInicial: saldo.error.issues[0]?.message ?? "Escribe el saldo inicial." },
        };
      }
      saldoInicial = aCentavos(saldo.data, { permitirNegativo: true });
    } else {
      const siguiente = sumarMeses(ultimo, 1);
      if (claveMes(siguiente) !== claveMes({ anio, mes })) {
        return {
          ok: false,
          error: `El siguiente mes que se puede abrir es ${nombrePeriodo(siguiente)}.`,
        };
      }
      saldoInicial = await saldoFinalDePeriodo(condominioId, ultimo);
    }

    const supabase = await createClient();
    const { data, error } = await supabase
      .from("periodos")
      .insert({ condominio_id: condominioId, anio, mes, saldo_inicial: pesos(saldoInicial) })
      .select("id")
      .single();
    if (error || !data) {
      if (error?.code === "23505") return { ok: false, error: "Ese mes ya estaba abierto." };
      return { ok: false, error: mensajeErrorBase(error, "No pudimos abrir el mes.") };
    }
    refrescar(condominioId);
    return { ok: true, datos: { id: data.id } };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Saldo del estado de cuenta al cierre (para conciliar). */
export async function guardarSaldoBanco(
  condominioId: string,
  periodoId: string,
  datos: { saldo: string },
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(periodoId).success) return { ok: false, error: "No encontramos ese mes." };

  const validado = esquemaSaldoBanco.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: "Revisa el saldo.", campos: erroresDeCampos(validado.error) };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("periodos")
      .update({ saldo_banco_cierre: pesos(aCentavos(validado.data.saldo, { permitirNegativo: true })) })
      .eq("id", periodoId)
      .eq("condominio_id", condominioId)
      .select("id")
      .maybeSingle();
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    if (!data) return { ok: false, error: "Ese mes ya está cerrado o no existe." };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/**
 * Saldo inicial del mes:
 * - Si hay mes anterior: se iguala a su saldo final (se ignora `saldo`).
 * - Si es el primer mes: se guarda el saldo escrito.
 */
export async function guardarSaldoInicial(
  condominioId: string,
  periodoId: string,
  datos: { saldo?: string },
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(periodoId).success) return { ok: false, error: "No encontramos ese mes." };

  try {
    const periodos = await obtenerPeriodos(condominioId);
    const periodo = periodos.find((p) => p.id === periodoId);
    if (!periodo) return { ok: false, error: "No encontramos ese mes." };
    if (periodo.estado === "cerrado") return { ok: false, error: "Ese mes está cerrado. Reábrelo para cambiarlo." };

    const anterior = periodoAnteriorDe(periodos, periodo);
    let saldo: number;
    if (anterior) {
      saldo = await saldoFinalDePeriodo(condominioId, anterior);
    } else {
      const validado = esquemaSaldoBanco.safeParse({ saldo: datos.saldo ?? "" });
      if (!validado.success) {
        return { ok: false, error: "Revisa el saldo.", campos: { saldo: validado.error.issues[0]?.message } };
      }
      saldo = aCentavos(validado.data.saldo, { permitirNegativo: true });
    }

    const supabase = await createClient();
    const { error } = await supabase
      .from("periodos")
      .update({ saldo_inicial: pesos(saldo) })
      .eq("id", periodoId)
      .eq("condominio_id", condominioId);
    if (error) return { ok: false, error: mensajeErrorBase(error) };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}

/** Cambia el estado con la función de la base (que valida de nuevo). */
export async function cambiarEstadoPeriodo(
  condominioId: string,
  periodoId: string,
  nuevoEstado: EstadoPeriodo,
  datos: { motivo: string } = { motivo: "" },
): Promise<Resultado> {
  const permiso = await permisoAccion(condominioId, SOLO_ADMIN);
  if (!permiso.ok) return permiso;
  if (!esquemaId.safeParse(periodoId).success) return { ok: false, error: "No encontramos ese mes." };
  if (!["abierto", "en_revision", "cerrado"].includes(nuevoEstado)) {
    return { ok: false, error: "Ese cambio de estado no está permitido." };
  }
  const validado = esquemaMotivo.safeParse(datos);
  if (!validado.success) {
    return { ok: false, error: validado.error.issues[0]?.message ?? "Revisa el motivo." };
  }

  try {
    const periodos = await obtenerPeriodos(condominioId);
    const periodo = periodos.find((p) => p.id === periodoId);
    if (!periodo) return { ok: false, error: "No encontramos ese mes." };

    if (periodo.estado === "cerrado" && nuevoEstado === "abierto" && !validado.data.motivo) {
      return { ok: false, error: "Para reabrir un mes cerrado escribe el motivo." };
    }

    // El saldo inicial debe seguir siendo el saldo final del mes anterior
    // (pudo cambiar si se corrigió el mes anterior después de abrir este).
    if (nuevoEstado === "en_revision" || nuevoEstado === "cerrado") {
      const anterior = periodoAnteriorDe(periodos, periodo);
      if (anterior) {
        const esperado = await saldoFinalDePeriodo(condominioId, anterior);
        if (esperado !== periodo.saldoInicial) {
          return {
            ok: false,
            error: `El saldo inicial (${formatoMXN(periodo.saldoInicial)}) no coincide con el saldo final de ${nombrePeriodo(anterior)} (${formatoMXN(esperado)}). Toca “Actualizar saldo inicial”.`,
          };
        }
      }
    }

    const supabase = await createClient();
    const { error } = await supabase.rpc("cambiar_estado_periodo", {
      p_periodo: periodoId,
      p_nuevo_estado: nuevoEstado,
      p_motivo: validado.data.motivo || undefined,
    });
    if (error) return { ok: false, error: mensajeErrorBase(error, "No pudimos cambiar el estado del mes.") };
    refrescar(condominioId);
    return { ok: true };
  } catch {
    return { ok: false, error: MENSAJE_SIN_SENAL };
  }
}
