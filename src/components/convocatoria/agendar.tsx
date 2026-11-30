"use client";

import { useActionState, useState } from "react";
import { agendarConfirmado, type EstadoConvocatoria } from "@/app/areas/[codigo]/convocatoria/acciones";
import { Icono } from "@/components/icono";

export const campo =
  "w-full rounded-lg border border-borde-input bg-pagina px-3 py-2 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

/** Fecha de mañana en Bogotá, AAAA-MM-DD. */
function manana() {
  return new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

/**
 * Crea una reunión de Google Meet. Primero muestra la vista previa (invitados, fecha y
 * descripción) y solo con "Confirmar y crear" se crea el evento y salen las invitaciones.
 */
export function AgendarReunion({
  codigoArea,
  entrevistaId,
  tituloInicial,
  descripcionInicial,
  invitadosIniciales,
  conectado,
}: {
  codigoArea: string;
  entrevistaId: string | null;
  tituloInicial: string;
  descripcionInicial: string;
  invitadosIniciales: string[];
  conectado: boolean;
}) {
  const [estado, accion, creando] = useActionState<EstadoConvocatoria, FormData>(agendarConfirmado.bind(null, codigoArea, entrevistaId), null);
  const [revisar, setRevisar] = useState(false);
  const [d, setD] = useState({
    titulo: tituloInicial,
    descripcion: descripcionInicial,
    fecha: manana(),
    hora: "09:00",
    minutos: "60",
    invitados: invitadosIniciales.join(", "),
  });
  const invitados = d.invitados.split(/[\s,;]+/).filter(Boolean);

  if (!conectado) return <p className="text-sm text-texto-suave">Conecta tu cuenta de Google en la convocatoria del área para crear reuniones de Meet.</p>;
  if (estado?.ok) return <p className="rounded-lg bg-exito-suave px-3 py-2 text-sm break-all text-exito">{estado.ok}</p>;

  if (revisar) {
    return (
      <form action={accion} className="space-y-3">
        {Object.entries(d).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        <input type="hidden" name="confirmado" value="si" />
        <div className="space-y-2 rounded-baldosa border-2 border-primario bg-pagina p-4 text-sm">
          <p className="font-bold text-titulo">Revisa antes de crear la reunión</p>
          <p>
            <strong>Reunión:</strong> {d.titulo}
          </p>
          <p>
            <strong>Cuándo:</strong> {d.fecha} a las {d.hora} (hora de Colombia), {d.minutos} minutos, con enlace de Google Meet
          </p>
          <p>
            <strong>Invitados ({invitados.length}):</strong> {invitados.join(", ")}
          </p>
          <p className="font-bold">Descripción:</p>
          <pre className="max-h-48 overflow-y-auto rounded-lg bg-lavanda p-3 font-sans whitespace-pre-wrap">{d.descripcion}</pre>
          <p className="text-xs text-texto-suave">Al confirmar, Google envía la invitación a cada invitado desde tu calendario.</p>
        </div>
        {estado?.error && <p className="rounded-lg bg-error-suave px-3 py-2 text-sm text-error">{estado.error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRevisar(false)} className="h-11 rounded-full border border-primario px-5 text-sm font-bold text-primario">
            Volver a editar
          </button>
          <button
            type="submit"
            disabled={creando}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
          >
            <Icono nombre="calendar-check" /> {creando ? "Creando…" : "Confirmar y crear"}
          </button>
        </div>
      </form>
    );
  }

  const cambiar = (k: keyof typeof d) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setD({ ...d, [k]: e.target.value });
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Título
        <input value={d.titulo} onChange={cambiar("titulo")} className={campo} />
      </label>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="space-y-1 text-sm font-bold text-titulo">
          Fecha
          <input type="date" value={d.fecha} onChange={cambiar("fecha")} className={campo} />
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Hora (Colombia)
          <input type="time" value={d.hora} onChange={cambiar("hora")} className={campo} />
        </label>
        <label className="space-y-1 text-sm font-bold text-titulo">
          Minutos
          <input type="number" min={15} max={480} step={15} value={d.minutos} onChange={cambiar("minutos")} className={campo} />
        </label>
      </div>
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Invitados (correos separados por coma)
        <input value={d.invitados} onChange={cambiar("invitados")} className={campo} />
      </label>
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Descripción
        <textarea rows={5} value={d.descripcion} onChange={cambiar("descripcion")} className={campo} />
      </label>
      <button
        type="button"
        disabled={!d.titulo.trim() || !invitados.length || !d.fecha || !d.hora}
        onClick={() => setRevisar(true)}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-50"
      >
        Revisar antes de crear <Icono nombre="arrow-right" />
      </button>
    </div>
  );
}
