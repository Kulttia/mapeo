"use client";

import { useActionState, useEffect, useOptimistic, useRef, startTransition } from "react";
import { Icono } from "@/components/icono";
import { confirmar, enviar, type EstadoEntrevista } from "./acciones";

type Mensaje = { rol: "map" | "persona"; texto: string; cierre: boolean };

function Burbuja({ m, cargo }: { m: Mensaje; cargo: string }) {
  const esMap = m.rol === "map";
  return (
    <li className={`flex gap-3 ${esMap ? "" : "flex-row-reverse"}`}>
      <span
        aria-hidden
        className={`grid size-9 shrink-0 place-items-center rounded-full ${esMap ? "bg-primario text-white" : "bg-baldosa text-terciario"}`}
      >
        <Icono nombre={esMap ? "chatbot-alt" : "user"} />
      </span>
      <div className={`max-w-[85%] space-y-1 ${esMap ? "" : "text-right"}`}>
        <p className="text-xs font-bold text-texto-suave">{esMap ? "Map" : `Tú · ${cargo}`}</p>
        <p
          className={`rounded-baldosa px-4 py-3 text-left whitespace-pre-line ${
            esMap ? (m.cierre ? "border-2 border-primario bg-pagina" : "bg-lavanda") : "bg-primario-suave"
          }`}
        >
          {m.texto}
        </p>
      </div>
    </li>
  );
}

export function Conversacion({
  token,
  cargo,
  proceso,
  mensajes,
  confirmar: pideConfirmar,
}: {
  token: string;
  cargo: string;
  proceso: string;
  mensajes: Mensaje[];
  confirmar: boolean;
}) {
  const [estado, accion, enviando] = useActionState<EstadoEntrevista, FormData>(enviar.bind(null, token), null);
  const [estadoConfirmar, accionConfirmar, confirmando] = useActionState<EstadoEntrevista, FormData>(confirmar.bind(null, token), null);
  const [vista, agregar] = useOptimistic(mensajes, (actual, texto: string) => [...actual, { rol: "persona" as const, texto, cierre: false }]);
  const formulario = useRef<HTMLFormElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const esperandoMap = vista.at(-1)?.rol === "persona";

  useEffect(() => {
    final.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [vista.length, enviando]);

  function mandar(form: FormData) {
    const intencion = String(form.get("intencion") ?? "responder");
    const texto = String(form.get("texto") ?? "").trim();
    if (intencion === "responder") {
      if (!texto) return;
      agregar(texto);
      if (caja.current) caja.current.value = "";
    }
    accion(form);
  }

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="space-y-1">
        <p className="text-sm font-bold text-primario">{cargo}</p>
        <h1 className="text-2xl font-bold text-titulo">Conversación sobre {proceso}</h1>
        <p className="text-sm text-texto-suave">Puedes cerrar esta página y volver al mismo enlace: la conversación queda guardada.</p>
      </div>

      <ol className="flex-1 space-y-5" aria-live="polite">
        {vista.map((m, i) => (
          <Burbuja key={i} m={m} cargo={cargo} />
        ))}
        {enviando && (
          <li className="flex items-center gap-3 text-sm text-texto-suave">
            <span className="grid size-9 place-items-center rounded-full bg-primario text-white">
              <Icono nombre="chatbot-alt" />
            </span>
            Map está pensando…
          </li>
        )}
      </ol>
      <div ref={final} />

      {(estado?.error || estadoConfirmar?.error) && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-error-suave px-4 py-3 text-sm text-error">
          <span className="flex-1">{estado?.error ?? estadoConfirmar?.error}</span>
          {esperandoMap && !enviando && (
            <form action={mandar}>
              <input type="hidden" name="intencion" value="reintentar" />
              <button type="submit" className="rounded-full bg-error px-4 py-2 font-bold text-white">
                Intentar de nuevo
              </button>
            </form>
          )}
        </div>
      )}

      {pideConfirmar && !enviando && (
        <form action={accionConfirmar} className="space-y-3 rounded-media bg-lavanda p-5">
          <p className="font-bold text-titulo">¿El resumen de Map está bien?</p>
          <p className="text-sm text-texto-suave">Si quieres corregir o agregar algo, escríbelo abajo y Map lo tiene en cuenta.</p>
          <button
            type="submit"
            disabled={confirmando}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primario px-6 font-bold text-white hover:bg-primario-hover disabled:opacity-60"
          >
            <Icono nombre="check" />
            {confirmando ? "Guardando…" : "Sí, está bien. Terminar"}
          </button>
        </form>
      )}

      <form
        ref={formulario}
        action={mandar}
        className="sticky bottom-0 space-y-3 border-t border-borde bg-pagina pt-4 pb-2"
      >
        <input type="hidden" name="intencion" value="responder" />
        <label htmlFor="texto" className="sr-only">
          Tu respuesta
        </label>
        <textarea
          id="texto"
          ref={caja}
          name="texto"
          rows={3}
          maxLength={2000}
          disabled={enviando || confirmando}
          placeholder={pideConfirmar ? "Escribe aquí lo que quieres corregir…" : "Escribe tu respuesta…"}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
              e.preventDefault();
              formulario.current?.requestSubmit();
            }
          }}
          className="w-full resize-none rounded-lg border border-borde-input bg-pagina px-4 py-3 text-base outline-none focus:border-primario focus:ring-2 focus:ring-primario/20 disabled:opacity-60"
        />
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="submit"
            disabled={enviando || confirmando}
            className="inline-flex h-12 items-center gap-2 rounded-full bg-primario px-6 font-bold text-white hover:bg-primario-hover disabled:opacity-60"
          >
            <Icono nombre="paper-plane" /> Enviar
          </button>
          {!pideConfirmar && vista.length > 2 && (
            <button
              type="button"
              disabled={enviando}
              onClick={() => {
                const form = new FormData();
                form.set("intencion", "cerrar");
                startTransition(() => accion(form));
              }}
              className="inline-flex h-12 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60"
            >
              <Icono nombre="flag-checkered" /> Terminar y ver resumen
            </button>
          )}
          <span className="ml-auto text-xs text-texto-tenue">Enter envía · Shift + Enter salta de línea</span>
        </div>
      </form>
    </div>
  );
}
