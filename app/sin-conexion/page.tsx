import type { Metadata } from "next";
import { WifiOff } from "lucide-react";
import { BotonReintentar } from "./boton-reintentar";

export const metadata: Metadata = {
  title: "Sin conexión · Condominios",
};

// Página estática: el service worker la guarda en el celular y la muestra
// cuando no hay señal y la pantalla pedida no está guardada.
export default function SinConexionPage() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-muted">
        <WifiOff className="size-10 text-muted-foreground" aria-hidden="true" />
      </div>
      <div className="flex max-w-sm flex-col gap-2">
        <h1 className="text-2xl font-semibold">Sin conexión</h1>
        <p className="text-base text-muted-foreground">
          Lo que ya guardaste está a salvo. Vuelve a intentarlo cuando tengas señal.
        </p>
      </div>
      <div className="w-full max-w-sm">
        <BotonReintentar />
      </div>
    </main>
  );
}
