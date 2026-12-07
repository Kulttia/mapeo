"use client";

import { useActionState, useState } from "react";
import { Icono } from "@/components/icono";
import { crearIcs } from "@/lib/entrevista/calendario";
import { pausarEntrevista, retomarEntrevista, type EstadoEntrevista } from "./acciones";

const campo =
  "h-11 w-full rounded-lg border border-borde-input bg-pagina px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

/** Fecha de mañana en Bogotá, AAAA-MM-DD. */
function manana() {
  return new Date(Date.now() + 86_400_000).toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
}

/** Descarga un recordatorio .ics para que la persona lo agregue a su propio calendario. */
function descargarRecordatorio(token: string, proceso: string, inicio: Date) {
  const url = `${window.location.origin}/entrevista/${token}`;
  const ics = crearIcs({
    titulo: "Seguir la entrevista con Map",
    descripcion: `Conversación sobre ${proceso}. Vuelve al mismo enlace y sigue donde ibas.`,
    inicio,
    minutos: 45,
    url,
    uid: `${token}-${inicio.getTime()}`,
  });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar;charset=utf-8" }));
  a.download = "seguir-entrevista-map.ics";
  a.click();
  URL.revokeObjectURL(a.href);
}

/**
 * Panel para pausar: la persona puede seguir después (con fecha opcional para el recordatorio)
 * o terminar ya, en cuyo caso Map cierra con el resumen de lo conversado.
 */
export function PanelPausa({ token, alTerminar, alCerrar }: { token: string; alTerminar: () => void; alCerrar: () => void }) {
  const [estado, accion, pausando] = useActionState<EstadoEntrevista, FormData>(pausarEntrevista.bind(null, token), null);
  const [conFecha, setConFecha] = useState(false);

  return (
    <div className="space-y-4 rounded-media border-2 border-primario bg-pagina p-5">
      <div className="flex items-start gap-3">
        <p className="flex-1 font-bold text-titulo">¿Necesitas irte? No hay problema.</p>
        <button type="button" onClick={alCerrar} aria-label="Cerrar" className="grid size-8 place-items-center rounded-full text-texto-suave hover:bg-lavanda">
          <Icono nombre="times" />
        </button>
      </div>
      <form action={accion} className="space-y-3 rounded-baldosa bg-lavanda p-4">
        <p className="text-sm font-bold text-titulo">Seguir después</p>
        <p className="text-sm text-texto-suave">Lo que llevamos queda guardado. Vuelve al mismo enlace cuando puedas.</p>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={conFecha} onChange={(e) => setConFecha(e.target.checked)} className="size-4 accent-primario" />
          Quiero elegir cuándo sigo (te doy un recordatorio para tu calendario)
        </label>
        {conFecha && (
          <div className="grid gap-2 sm:grid-cols-2">
            <label className="space-y-1 text-xs font-bold text-titulo">
              Día
              <input name="fecha" type="date" required min={manana()} defaultValue={manana()} className={campo} />
            </label>
            <label className="space-y-1 text-xs font-bold text-titulo">
              Hora (Colombia)
              <input name="hora" type="time" required defaultValue="09:00" className={campo} />
            </label>
          </div>
        )}
        {estado?.error && <p className="text-sm text-error">{estado.error}</p>}
        <button
          type="submit"
          disabled={pausando}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
        >
          <Icono nombre="pause" /> {pausando ? "Pausando…" : "Pausar y seguir después"}
        </button>
      </form>
      <div className="space-y-2 rounded-baldosa border border-borde p-4">
        <p className="text-sm font-bold text-titulo">Terminar ahora</p>
        <p className="text-sm text-texto-suave">Map te muestra un resumen de lo que alcanzamos a conversar para que lo confirmes.</p>
        <button
          type="button"
          onClick={alTerminar}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave"
        >
          <Icono nombre="flag-checkered" /> Terminar y ver resumen
        </button>
      </div>
    </div>
  );
}

/** Pantalla al volver a una entrevista pausada. */
export function Pausada({ token, proceso, retomarEn, mensaje }: { token: string; proceso: string; retomarEn: string | null; mensaje: string }) {
  const [estado, accion, retomando] = useActionState<EstadoEntrevista, FormData>(retomarEntrevista.bind(null, token), null);
  const [copiado, setCopiado] = useState(false);
  const fecha = retomarEn ? new Date(retomarEn) : null;

  return (
    <div className="mx-auto max-w-lg space-y-5 rounded-media bg-lavanda p-6 text-center sm:p-8">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-primario-suave text-2xl text-primario">
        <Icono nombre="pause-circle" />
      </span>
      <h1 className="text-2xl font-bold text-titulo">Tu entrevista está en pausa</h1>
      <p className="text-texto-suave">{mensaje}</p>
      <form action={accion}>
        <button
          type="submit"
          disabled={retomando}
          className="inline-flex h-12 items-center gap-2 rounded-full bg-primario px-6 font-bold text-white hover:bg-primario-hover disabled:opacity-60"
        >
          <Icono nombre="play" /> {retomando ? "Retomando…" : "Seguir la conversación"}
        </button>
      </form>
      {estado?.error && <p className="text-sm text-error">{estado.error}</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {fecha && (
          <button
            type="button"
            onClick={() => descargarRecordatorio(token, proceso, fecha)}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
          >
            <Icono nombre="calendar-plus" /> Agregar a mi calendario
          </button>
        )}
        <button
          type="button"
          onClick={async () => {
            await navigator.clipboard.writeText(window.location.href);
            setCopiado(true);
          }}
          className="inline-flex h-10 items-center gap-2 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
        >
          <Icono nombre={copiado ? "check" : "copy"} /> {copiado ? "Enlace copiado" : "Copiar mi enlace"}
        </button>
      </div>
      <p className="text-sm text-texto-suave">Puedes cerrar esta pestaña; lo que llevamos queda guardado.</p>
    </div>
  );
}
