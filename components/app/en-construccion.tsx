import { Construction } from "lucide-react";

/** Pantalla provisional amable para módulos que se construyen en etapas siguientes. */
export function EnConstruccion({
  titulo,
  descripcion,
}: {
  titulo: string;
  descripcion: string;
}) {
  return (
    <div className="flex flex-1 flex-col gap-6 px-4 py-5 md:px-8 md:py-8">
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed px-6 py-10 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-muted">
          <Construction className="size-8 text-muted-foreground" aria-hidden="true" />
        </div>
        <div className="flex max-w-sm flex-col gap-2">
          <p className="text-lg font-medium">En construcción</p>
          <p className="text-base text-muted-foreground">{descripcion}</p>
        </div>
      </div>
    </div>
  );
}
