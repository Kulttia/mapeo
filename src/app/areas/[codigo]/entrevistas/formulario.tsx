"use client";

import { useActionState } from "react";
import { Icono } from "@/components/icono";
import { nuevaEntrevista, type EstadoAnalista } from "./acciones";

type Opcion = { id: string; nombre: string };

const campo =
  "h-11 w-full rounded-lg border border-borde-input bg-pagina px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

export function FormularioEntrevista({ codigoArea, cargos, procesos }: { codigoArea: string; cargos: Opcion[]; procesos: Opcion[] }) {
  const [estado, accion, enviando] = useActionState<EstadoAnalista, FormData>(nuevaEntrevista.bind(null, codigoArea), null);

  return (
    <form action={accion} className="space-y-4 rounded-media bg-lavanda p-5">
      <p className="flex items-center gap-2 font-bold text-titulo">
        <Icono nombre="user-plus" className="text-primario" /> Nueva entrevista
      </p>
      <p className="text-sm text-texto-suave">
        La IA propone un guion según el cargo, el proceso, el glosario y lo que ya se sabe del levantamiento. Lo revisas y
        lo ajustas antes de compartir el enlace. Tarda menos de un minuto.
      </p>
      <div className="grid gap-3 md:grid-cols-3">
        <label className="space-y-1 text-sm font-bold text-titulo">
          Persona
          <input name="nombre" required maxLength={120} placeholder="Nombre de la persona" className={campo} />
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Cargo
          <select name="cargoId" required defaultValue="" className={campo}>
            <option value="" disabled>
              Elige el cargo
            </option>
            {cargos.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Proceso
          <select name="procesoId" required defaultValue="" className={campo}>
            <option value="" disabled>
              Elige el proceso
            </option>
            {procesos.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <label htmlFor="clave-entrevista" className="sr-only">
          Clave del piloto
        </label>
        <input
          id="clave-entrevista"
          name="clave"
          type="password"
          required
          autoComplete="off"
          placeholder="Clave del piloto"
          className={`${campo} min-w-0 flex-1 sm:max-w-xs`}
        />
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
        >
          {enviando && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {enviando ? "Preparando el guion…" : "Crear y proponer guion"}
        </button>
      </div>
      {estado?.error && <p className="rounded-lg bg-error-suave px-3 py-2 text-sm text-error">{estado.error}</p>}
    </form>
  );
}
