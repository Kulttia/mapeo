"use client";

import { useActionState } from "react";
import { Icono } from "@/components/icono";
import { TIPOS_DOCUMENTO } from "@/lib/documentos/tipos";
import { subir, type EstadoDocumento } from "./acciones";

const campo =
  "h-11 w-full rounded-lg border border-borde-input bg-pagina px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

export function FormularioDocumento({ codigo }: { codigo: string }) {
  const [estado, accion, subiendo] = useActionState<EstadoDocumento, FormData>(subir.bind(null, codigo), null);
  return (
    <form action={accion} className="space-y-4 rounded-media bg-lavanda p-5">
      <p className="flex items-center gap-2 font-bold text-titulo">
        <Icono nombre="file-alt" className="text-primario" /> Subir documento
      </p>
      <p className="text-sm text-texto-suave">
        PDF, Word (.docx) o texto (.txt), hasta 4 MB. Se guardan el archivo y su texto; el archivo queda para descargar en
        el repositorio del área. La IA cruza el texto con lo que dice la gente y marca las diferencias como brechas, sin
        decidir cuál tiene razón.
      </p>
      <div className="grid gap-3 md:grid-cols-2">
        <label className="space-y-1 text-sm font-bold text-titulo">
          Archivo
          <input name="archivo" type="file" required accept=".pdf,.docx,.txt,.md" className={`${campo} py-2`} />
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Título
          <input name="titulo" maxLength={160} placeholder="Si lo dejas vacío, se usa el nombre del archivo" className={campo} />
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Tipo
          <select name="tipo" required defaultValue="manual" className={campo}>
            {Object.entries(TIPOS_DOCUMENTO).map(([v, t]) => (
              <option key={v} value={v}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Vigente desde (opcional)
          <input name="vigenteDesde" type="date" className={campo} />
        </label>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <input name="clave" type="password" required autoComplete="off" placeholder="Clave del piloto" aria-label="Clave del piloto" className={`${campo} min-w-0 flex-1 sm:max-w-xs`} />
        <button
          type="submit"
          disabled={subiendo}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
        >
          {subiendo && <span className="size-4 animate-spin rounded-full border-2 border-white border-t-transparent" />}
          {subiendo ? "Leyendo…" : "Subir"}
        </button>
      </div>
      {estado?.error && <p className="rounded-lg bg-error-suave px-3 py-2 text-sm text-error">{estado.error}</p>}
      {estado?.ok && <p className="rounded-lg bg-exito-suave px-3 py-2 text-sm text-exito">{estado.ok}</p>}
    </form>
  );
}
