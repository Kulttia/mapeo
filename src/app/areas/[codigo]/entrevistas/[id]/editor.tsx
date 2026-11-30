"use client";

import { useActionState, useState } from "react";
import { Icono } from "@/components/icono";
import type { GuionEntrevista } from "@/db/schema";
import { guardarGuion, type EstadoAnalista } from "../acciones";

const campo =
  "w-full rounded-lg border border-borde-input bg-pagina px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

export function CopiarEnlace({ enlace }: { enlace: string }) {
  const [copiado, setCopiado] = useState(false);
  return (
    <div className="flex flex-wrap items-center gap-2">
      <input readOnly value={enlace} aria-label="Enlace de la entrevista" className={`${campo} h-11 min-w-0 flex-1 font-mono`} />
      <button
        type="button"
        onClick={async () => {
          await navigator.clipboard.writeText(enlace);
          setCopiado(true);
          setTimeout(() => setCopiado(false), 2000);
        }}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-5 text-sm font-bold text-white hover:bg-primario-hover"
      >
        <Icono nombre={copiado ? "check" : "copy"} /> {copiado ? "Copiado" : "Copiar"}
      </button>
      <a
        href={enlace}
        target="_blank"
        rel="noreferrer"
        className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave"
      >
        <Icono nombre="external-link-alt" /> Ver como la persona
      </a>
    </div>
  );
}

export function EditorGuion({ id, guion }: { id: string; guion: GuionEntrevista }) {
  const [estado, accion, guardando] = useActionState<EstadoAnalista, FormData>(guardarGuion.bind(null, id), null);
  const [preguntas, setPreguntas] = useState(guion.preguntas.map((p, i) => ({ ...p, clave: i })));
  const [siguiente, setSiguiente] = useState(guion.preguntas.length);

  return (
    <form action={accion} className="space-y-4 rounded-media border border-borde p-5">
      <p className="text-sm text-texto-suave">
        Propuesta de la IA. Ajústala antes de compartir el enlace: Map la usa como mapa, no como cuestionario, y no la
        puede cambiar la persona.
      </p>
      <input type="hidden" name="cargo" value={guion.cargo} />
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Propósito (Map lo dice al saludar)
        <textarea name="proposito" defaultValue={guion.proposito} rows={2} required className={campo} />
      </label>
      <ol className="space-y-3">
        {preguntas.map((p, i) => (
          <li key={p.clave} className="flex gap-3 rounded-baldosa bg-baldosa p-3">
            <span className="mt-2 text-sm font-bold text-primario">{i + 1}</span>
            <div className="flex-1 space-y-2">
              <input name="tema" defaultValue={p.tema} aria-label={`Tema ${i + 1}`} placeholder="Tema" className={`${campo} font-bold`} />
              <textarea name="pregunta" defaultValue={p.pregunta} aria-label={`Pregunta ${i + 1}`} rows={2} className={campo} />
            </div>
            <button
              type="button"
              aria-label={`Quitar pregunta ${i + 1}`}
              onClick={() => setPreguntas((ps) => ps.filter((x) => x.clave !== p.clave))}
              className="grid size-9 place-items-center self-start rounded-full text-texto-suave hover:bg-lavanda hover:text-error"
            >
              <Icono nombre="trash-alt" />
            </button>
          </li>
        ))}
      </ol>
      <button
        type="button"
        onClick={() => {
          setPreguntas((ps) => [...ps, { tema: "", pregunta: "", clave: siguiente }]);
          setSiguiente((n) => n + 1);
        }}
        className="inline-flex items-center gap-2 text-sm font-bold text-primario hover:text-primario-hover"
      >
        <Icono nombre="plus-circle" /> Agregar pregunta
      </button>
      <div className="flex flex-wrap items-center gap-2 border-t border-borde pt-4">
        <input
          name="clave"
          type="password"
          required
          autoComplete="off"
          placeholder="Clave del piloto"
          aria-label="Clave del piloto"
          className={`${campo} h-11 min-w-0 flex-1 sm:max-w-xs`}
        />
        <button
          type="submit"
          disabled={guardando}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
        >
          {guardando ? "Guardando…" : "Guardar guion"}
        </button>
        {estado?.ok && <span className="text-sm font-medium text-exito">{estado.ok}</span>}
      </div>
      {estado?.error && <p className="rounded-lg bg-error-suave px-3 py-2 text-sm text-error">{estado.error}</p>}
    </form>
  );
}
