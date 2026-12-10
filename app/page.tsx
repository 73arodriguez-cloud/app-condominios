import { Building } from "lucide-react";

// Pantalla provisional de la Etapa 0. La reemplaza el inicio de sesión / panel.
export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 bg-background px-6 pt-[max(2rem,env(safe-area-inset-top))] pb-[max(2rem,env(safe-area-inset-bottom))] text-center">
      <div className="flex size-20 items-center justify-center rounded-2xl bg-[#1d4ed8]">
        <Building className="size-10 text-white" aria-hidden="true" />
      </div>
      <h1 className="text-3xl font-semibold">Condominios</h1>
      <p className="max-w-sm text-base text-muted-foreground">
        Administración de tu condominio desde el celular. Muy pronto podrás iniciar sesión aquí.
      </p>
    </main>
  );
}
