import type { Metadata } from "next";
import { Suspense } from "react";
import { EsqueletoPagina } from "@/components/app/esqueletos";
import { ControlesMiembro } from "@/components/usuarios/controles-miembro";
import { InvitarPersona } from "@/components/usuarios/invitar-persona";
import { esRol, NOMBRE_ROL, ROLES, type Rol } from "@/lib/auth/roles";
import { exigirRol } from "@/lib/auth/sesion";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Usuarios · Condominios" };

type Props = { params: Promise<{ condominio: string }> };

export default function UsuariosPage({ params }: Props) {
  return (
    <Suspense fallback={<EsqueletoPagina />}>
      <Usuarios params={params} />
    </Suspense>
  );
}

type Miembro = {
  id: string;
  userId: string;
  nombre: string;
  correo: string | null;
  rol: Rol;
  activo: boolean;
};

async function Usuarios({ params }: Props) {
  const { condominio } = await params;
  // Solo el administrador (§3). RLS de membresias también lo exige.
  const { usuario } = await exigirRol(condominio, ["administrador"]);

  const supabase = await createClient();
  const { data: membresias, error } = await supabase
    .from("membresias")
    .select("id, user_id, rol, activo, creado_en")
    .eq("condominio_id", condominio)
    .order("creado_en", { ascending: true });
  if (error) throw new Error("No pudimos cargar las personas del condominio.");

  const ids = (membresias ?? []).map((m) => m.user_id);
  const { data: perfiles } = ids.length
    ? await supabase.from("perfiles").select("id, nombre, correo").in("id", ids)
    : { data: [] as { id: string; nombre: string; correo: string | null }[] };
  const perfilPorId = new Map((perfiles ?? []).map((p) => [p.id, p]));

  const miembros: Miembro[] = (membresias ?? []).flatMap((m) => {
    if (!esRol(m.rol)) return [];
    const perfil = perfilPorId.get(m.user_id);
    return [
      {
        id: m.id,
        userId: m.user_id,
        // Los perfiles de personas sin acceso no se pueden leer (RLS): se muestra un texto genérico.
        nombre: perfil?.nombre?.trim() || perfil?.correo?.split("@")[0] || "Persona sin acceso",
        correo: perfil?.correo ?? null,
        rol: m.rol,
        activo: m.activo,
      },
    ];
  });

  // Activos primero, luego por rol (administradores arriba) y nombre.
  miembros.sort(
    (a, b) =>
      Number(b.activo) - Number(a.activo) ||
      ROLES.indexOf(a.rol) - ROLES.indexOf(b.rol) ||
      a.nombre.localeCompare(b.nombre, "es-MX"),
  );
  const activos = miembros.filter((m) => m.activo).length;

  return (
    <div className="flex flex-col gap-5 px-4 py-5 pb-24 md:px-8 md:py-8">
      <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
        <div className="flex flex-col gap-1">
          <h1 className="text-2xl font-semibold">Usuarios</h1>
          <p className="text-base text-muted-foreground">
            {activos === 1 ? "1 persona con acceso" : `${activos} personas con acceso`}. Cada quien ve solo lo de
            su rol.
          </p>
        </div>
        <InvitarPersona condominioId={condominio} />
      </div>

      <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {miembros.map((m) => {
          const soyYo = m.userId === usuario.id;
          return (
            <li
              key={m.id}
              className={cn(
                "flex flex-col gap-3 rounded-2xl bg-card p-4 ring-1 ring-foreground/10",
                !m.activo && "bg-muted/40",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div className="flex min-w-0 flex-col">
                  <p className="truncate text-lg font-medium">
                    {m.nombre}
                    {soyYo ? <span className="text-base font-normal text-muted-foreground"> (tú)</span> : null}
                  </p>
                  {m.correo ? <p className="truncate text-base text-muted-foreground">{m.correo}</p> : null}
                </div>
                <span
                  className={cn(
                    "shrink-0 rounded-full px-2.5 py-0.5 text-sm font-medium",
                    m.activo ? "bg-emerald-100 text-emerald-900" : "bg-muted text-muted-foreground",
                  )}
                >
                  {m.activo ? "Con acceso" : "Sin acceso"}
                </span>
              </div>

              {soyYo ? (
                <p className="text-base">
                  Rol: <span className="font-medium">{NOMBRE_ROL[m.rol]}</span>
                </p>
              ) : (
                <ControlesMiembro
                  condominioId={condominio}
                  membresiaId={m.id}
                  nombre={m.nombre}
                  rol={m.rol}
                  activo={m.activo}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
