import { PlugZap } from "lucide-react";

// Se muestra mientras no estén pegadas las llaves de Supabase (.env.local / Vercel).
// Es estática: no lee cookies ni datos.
export function SinConfiguracion() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-6 bg-background px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex size-20 items-center justify-center rounded-full bg-amber-100">
        <PlugZap className="size-10 text-amber-800" aria-hidden="true" />
      </div>
      <div className="flex max-w-md flex-col gap-3">
        <h1 className="text-2xl font-semibold text-balance">
          La app todavía no está conectada a su base de datos
        </h1>
        <p className="text-base text-muted-foreground">
          La pantalla funciona, pero aún no sabe dónde guardar la información. Falta
          pegar las llaves de Supabase (el servicio donde viven los datos, el inicio de
          sesión y las fotos).
        </p>
        <div className="rounded-xl bg-muted p-4 text-left text-base">
          <p className="font-medium">Qué falta:</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5">
            <li>
              En tu computadora: copia <code className="font-mono text-sm">.env.example</code>{" "}
              como <code className="font-mono text-sm">.env.local</code> y pega ahí las llaves.
            </li>
            <li>En Vercel: agrégalas en Settings → Environment Variables.</li>
            <li>Vuelve a abrir la app.</li>
          </ol>
        </div>
        <p className="text-sm text-muted-foreground">
          Nunca pegues las llaves en un chat ni en un correo.
        </p>
      </div>
    </main>
  );
}
