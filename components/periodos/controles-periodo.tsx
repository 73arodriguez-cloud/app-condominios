"use client";

import { useState, useTransition, type FormEvent, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { CalendarPlus, LoaderCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { claseCampo } from "@/components/movimientos/clases";
import {
  abrirMes,
  cambiarEstadoPeriodo,
  guardarSaldoBanco,
  guardarSaldoInicial,
} from "@/app/(app)/[condominio]/periodos/actions";
import { campoMonto } from "@/lib/validaciones/movimientos";

const SIN_SENAL = "No pudimos conectar. Revisa tu señal e inténtalo de nuevo.";
const validarSaldo = campoMonto({ permitirNegativo: true, permitirCero: true });

function AvisoError({ mensaje }: { mensaje: string | null }) {
  if (!mensaje) return null;
  return (
    <p role="alert" className="rounded-lg bg-destructive/10 px-3 py-2 text-base text-destructive">
      {mensaje}
    </p>
  );
}

function CampoDinero({
  id,
  etiqueta,
  valor,
  onCambio,
  error,
  ayuda,
}: {
  id: string;
  etiqueta: string;
  valor: string;
  onCambio: (v: string) => void;
  error?: string | null;
  ayuda?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-base font-medium">
        {etiqueta}
      </label>
      <div className="relative">
        <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-lg text-muted-foreground">
          $
        </span>
        <input
          id={id}
          type="text"
          inputMode="decimal"
          autoComplete="off"
          placeholder="0.00"
          value={valor}
          onChange={(e) => onCambio(e.currentTarget.value)}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : ayuda ? `${id}-ayuda` : undefined}
          className={cn(claseCampo, "pl-8 text-lg tabular-nums")}
        />
      </div>
      {error ? (
        <p id={`${id}-error`} className="text-sm text-destructive">
          {error}
        </p>
      ) : ayuda ? (
        <p id={`${id}-ayuda`} className="text-sm text-muted-foreground">
          {ayuda}
        </p>
      ) : null}
    </div>
  );
}

/** Botón "Abrir mes" con confirmación. El primer mes pide mes y saldo inicial. */
export function BotonAbrirMes({
  condominioId,
  primero,
  mesSugerido,
  etiquetaMes,
  saldoInicialTexto,
}: {
  condominioId: string;
  primero: boolean;
  /** "AAAA-MM" */
  mesSugerido: string;
  etiquetaMes: string;
  saldoInicialTexto: string | null;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [mes, setMes] = useState(mesSugerido);
  const [saldo, setSaldo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [errorSaldo, setErrorSaldo] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function confirmar() {
    setError(null);
    setErrorSaldo(null);
    if (primero) {
      const r = validarSaldo.safeParse(saldo);
      if (!r.success) {
        setErrorSaldo(r.error.issues[0]?.message ?? "Escribe el saldo inicial.");
        return;
      }
    }
    iniciar(async () => {
      const r = await abrirMes(condominioId, { mes, saldoInicial: saldo }).catch(() => null);
      if (!r || !r.ok) {
        setError(r?.error ?? SIN_SENAL);
        if (r && !r.ok && r.campos?.saldoInicial) setErrorSaldo(r.campos.saldoInicial);
        return;
      }
      setAbierto(false);
      toast.success("Mes abierto. Ya se pueden registrar movimientos.");
      router.push(`/${condominioId}/periodos/${r.datos.id}`);
    });
  }

  return (
    <>
      <Button type="button" onClick={() => setAbierto(true)} className="h-12 w-full gap-2 text-base md:w-auto md:px-6">
        <CalendarPlus className="size-5" aria-hidden="true" />
        {primero ? "Abrir el primer mes" : `Abrir ${etiquetaMes}`}
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
        <DialogContent showCloseButton={false} className="gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">{primero ? "Abrir el primer mes" : `¿Abrir ${etiquetaMes}?`}</DialogTitle>
            <DialogDescription className="text-base">
              {primero
                ? "Elige el mes con el que empiezas y escribe el saldo con el que inició según el estado de cuenta."
                : `El saldo inicial será ${saldoInicialTexto ?? "el saldo final del mes anterior"}, que es el saldo final del mes anterior.`}
            </DialogDescription>
          </DialogHeader>
          {primero ? (
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <label htmlFor="mes-inicial" className="text-base font-medium">
                  Mes
                </label>
                <input
                  id="mes-inicial"
                  type="month"
                  value={mes}
                  onChange={(e) => setMes(e.currentTarget.value)}
                  className={claseCampo}
                />
              </div>
              <CampoDinero
                id="saldo-inicial"
                etiqueta="Saldo inicial"
                valor={saldo}
                onCambio={setSaldo}
                error={errorSaldo}
                ayuda="Solo se escribe en el primer mes; después se calcula solo."
              />
            </div>
          ) : null}
          <AvisoError mensaje={error} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAbierto(false)}
              disabled={pendiente}
              className="h-12 text-base"
            >
              Cancelar
            </Button>
            <Button type="button" onClick={confirmar} disabled={pendiente} className="h-12 gap-2 text-base">
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              Abrir mes
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/** Captura del saldo del estado de cuenta al cierre. */
export function FormularioSaldoBanco({
  condominioId,
  periodoId,
  valorInicial,
}: {
  condominioId: string;
  periodoId: string;
  valorInicial: string;
}) {
  const router = useRouter();
  const [saldo, setSaldo] = useState(valorInicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const r = validarSaldo.safeParse(saldo);
    if (!r.success) {
      setError(r.error.issues[0]?.message ?? "Escribe el saldo.");
      return;
    }
    iniciar(async () => {
      const res = await guardarSaldoBanco(condominioId, periodoId, { saldo }).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        return;
      }
      toast.success("Saldo del estado de cuenta guardado");
      router.refresh();
    });
  }

  return (
    <form onSubmit={guardar} noValidate className="flex flex-col gap-3">
      <CampoDinero
        id="saldo-banco"
        etiqueta="Saldo del estado de cuenta al cierre"
        valor={saldo}
        onCambio={setSaldo}
        error={error}
        ayuda="Cópialo del estado de cuenta del banco, al último día del mes."
      />
      <Button type="submit" disabled={pendiente} className="h-12 gap-2 text-base md:w-auto md:self-start md:px-8">
        {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
        Guardar saldo
      </Button>
    </form>
  );
}

/** Saldo inicial: igualarlo al mes anterior o (primer mes) escribirlo. */
export function ControlSaldoInicial({
  condominioId,
  periodoId,
  primero,
  valorInicial,
  textoBoton,
}: {
  condominioId: string;
  periodoId: string;
  primero: boolean;
  valorInicial: string;
  textoBoton: string;
}) {
  const router = useRouter();
  const [saldo, setSaldo] = useState(valorInicial);
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();

  function guardar() {
    setError(null);
    if (primero) {
      const r = validarSaldo.safeParse(saldo);
      if (!r.success) {
        setError(r.error.issues[0]?.message ?? "Escribe el saldo.");
        return;
      }
    }
    iniciar(async () => {
      const res = await guardarSaldoInicial(condominioId, periodoId, { saldo }).catch(() => null);
      if (!res || !res.ok) {
        setError(res?.error ?? SIN_SENAL);
        return;
      }
      toast.success("Saldo inicial actualizado");
      router.refresh();
    });
  }

  return (
    <div className="flex flex-col gap-3">
      {primero ? (
        <CampoDinero id="saldo-inicial-mes" etiqueta="Saldo inicial" valor={saldo} onCambio={setSaldo} error={error} />
      ) : (
        <AvisoError mensaje={error} />
      )}
      <Button
        type="button"
        variant="outline"
        onClick={guardar}
        disabled={pendiente}
        className="h-12 gap-2 bg-background text-base md:w-auto md:self-start md:px-6"
      >
        {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
        {textoBoton}
      </Button>
    </div>
  );
}

type Accion = "en_revision" | "cerrado" | "regresar" | "reabrir";

const TEXTO: Record<Accion, { boton: string; titulo: string; descripcion: string; confirmar: string }> = {
  en_revision: {
    boton: "Enviar a revisión",
    titulo: "¿Enviar el mes a revisión?",
    descripcion: "Mientras esté en revisión, el capturista ya no podrá modificar movimientos; solo tú.",
    confirmar: "Sí, enviar",
  },
  cerrado: {
    boton: "Aprobar y cerrar",
    titulo: "¿Aprobar y cerrar el mes?",
    descripcion: "Un mes cerrado no se puede modificar. El comité podrá ver sus movimientos.",
    confirmar: "Sí, cerrar",
  },
  regresar: {
    boton: "Regresar a captura",
    titulo: "¿Regresar el mes a captura?",
    descripcion: "El mes vuelve a quedar abierto para corregir movimientos.",
    confirmar: "Sí, regresar",
  },
  reabrir: {
    boton: "Reabrir mes",
    titulo: "¿Reabrir el mes cerrado?",
    descripcion: "Escribe el motivo. Quedará registrado en la auditoría.",
    confirmar: "Sí, reabrir",
  },
};

/** Botón de cambio de estado con confirmación (y motivo cuando aplica). */
export function BotonCambioEstado({
  condominioId,
  periodoId,
  accion,
  deshabilitado,
  advertencias = [],
  principal,
}: {
  condominioId: string;
  periodoId: string;
  accion: Accion;
  deshabilitado?: boolean;
  advertencias?: string[];
  principal?: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pendiente, iniciar] = useTransition();
  const texto = TEXTO[accion];
  const pideMotivo = accion === "reabrir" || accion === "regresar";
  const motivoObligatorio = accion === "reabrir";

  function confirmar() {
    setError(null);
    if (motivoObligatorio && !motivo.trim()) {
      setError("Escribe el motivo para reabrir el mes.");
      return;
    }
    const nuevo = accion === "regresar" || accion === "reabrir" ? "abierto" : accion;
    iniciar(async () => {
      const r = await cambiarEstadoPeriodo(condominioId, periodoId, nuevo, { motivo }).catch(() => null);
      if (!r || !r.ok) {
        setError(r?.error ?? SIN_SENAL);
        return;
      }
      setAbierto(false);
      setMotivo("");
      toast.success(
        accion === "en_revision"
          ? "Mes enviado a revisión"
          : accion === "cerrado"
            ? "Mes aprobado y cerrado"
            : "El mes quedó abierto otra vez",
      );
      router.refresh();
    });
  }

  let contenidoExtra: ReactNode = null;
  if (advertencias.length > 0) {
    contenidoExtra = (
      <ul className="flex flex-col gap-1 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-950 ring-1 ring-amber-300">
        {advertencias.map((a) => (
          <li key={a}>{a}</li>
        ))}
      </ul>
    );
  }

  return (
    <>
      <Button
        type="button"
        variant={principal ? "default" : "outline"}
        disabled={deshabilitado}
        onClick={() => setAbierto(true)}
        className={cn("h-12 flex-1 text-base md:flex-none md:px-6", !principal && "bg-background")}
      >
        {texto.boton}
      </Button>
      <Dialog open={abierto} onOpenChange={(v) => !pendiente && setAbierto(v)}>
        <DialogContent showCloseButton={false} className="gap-4">
          <DialogHeader>
            <DialogTitle className="text-lg">{texto.titulo}</DialogTitle>
            <DialogDescription className="text-base">{texto.descripcion}</DialogDescription>
          </DialogHeader>
          {contenidoExtra}
          {pideMotivo ? (
            <div className="flex flex-col gap-2">
              <label htmlFor={`motivo-${accion}`} className="text-base font-medium">
                Motivo {motivoObligatorio ? "" : "(opcional)"}
              </label>
              <textarea
                id={`motivo-${accion}`}
                rows={3}
                maxLength={500}
                value={motivo}
                onChange={(e) => setMotivo(e.currentTarget.value)}
                className={cn(claseCampo, "h-auto py-2")}
                placeholder="Ej. Faltó registrar un pago del banco"
              />
            </div>
          ) : null}
          <AvisoError mensaje={error} />
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setAbierto(false)}
              disabled={pendiente}
              className="h-12 text-base"
            >
              Cancelar
            </Button>
            <Button type="button" onClick={confirmar} disabled={pendiente} className="h-12 gap-2 text-base">
              {pendiente ? <LoaderCircle className="size-5 animate-spin" aria-hidden="true" /> : null}
              {texto.confirmar}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
