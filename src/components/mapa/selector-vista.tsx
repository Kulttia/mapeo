import Link from "next/link";
import { Icono } from "@/components/icono";

/** Cambia entre la vista de flujo y la vista 3D del mapa de un área. */
export function SelectorVista({ codigo, actual }: { codigo: string; actual: "flujo" | "3d" }) {
  const opciones = [
    { id: "flujo", texto: "Flujo", icono: "sitemap", href: `/areas/${codigo}` },
    { id: "3d", texto: "3D", icono: "building", href: `/areas/${codigo}/3d` },
  ] as const;
  return (
    <nav aria-label="Vista del mapa" className="inline-flex rounded-full border border-borde-input bg-pagina p-1">
      {opciones.map((o) => {
        const activa = o.id === actual;
        return (
          <Link
            key={o.id}
            href={o.href}
            aria-current={activa ? "page" : undefined}
            className={`inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-sm font-bold ${
              activa ? "bg-primario text-white" : "text-primario hover:bg-primario-suave"
            }`}
          >
            <Icono nombre={o.icono} /> {o.texto}
          </Link>
        );
      })}
    </nav>
  );
}
