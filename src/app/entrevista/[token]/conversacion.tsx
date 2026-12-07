"use client";

import { startTransition, useActionState, useCallback, useEffect, useOptimistic, useRef } from "react";
import { Icono } from "@/components/icono";
import { confirmar, enviar, type EstadoEntrevista } from "./acciones";
import { useLectura, useReconocimiento } from "./voz";

type Mensaje = { rol: "map" | "persona"; texto: string; cierre: boolean };

function Burbuja({
  m,
  cargo,
  alEscuchar,
  hablando,
}: {
  m: Mensaje;
  cargo: string;
  alEscuchar?: () => void;
  hablando: boolean;
}) {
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
        <p className="flex items-center gap-2 text-xs font-bold text-texto-suave">
          {esMap ? "Map" : `Tú · ${cargo}`}
          {esMap && alEscuchar && (
            <button
              type="button"
              onClick={alEscuchar}
              className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 font-medium text-primario hover:bg-primario-suave"
            >
              <Icono nombre={hablando ? "pause" : "play"} /> {hablando ? "Hablando…" : "Escuchar"}
            </button>
          )}
        </p>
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
  vozDisponible,
}: {
  token: string;
  cargo: string;
  proceso: string;
  mensajes: Mensaje[];
  confirmar: boolean;
  vozDisponible: boolean;
}) {
  const [estado, accion, enviando] = useActionState<EstadoEntrevista, FormData>(enviar.bind(null, token), null);
  const [estadoConfirmar, accionConfirmar, confirmando] = useActionState<EstadoEntrevista, FormData>(confirmar.bind(null, token), null);
  const [vista, agregar] = useOptimistic(mensajes, (actual, texto: string) => [...actual, { rol: "persona" as const, texto, cierre: false }]);
  const formulario = useRef<HTMLFormElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const esperandoMap = vista.at(-1)?.rol === "persona";
  const ocupado = enviando || confirmando;

  const lectura = useLectura(token, vozDisponible);

  const enviarTexto = useCallback(
    (texto: string) => {
      const form = new FormData();
      form.set("intencion", "responder");
      form.set("texto", texto);
      startTransition(() => {
        agregar(texto);
        accion(form);
      });
    },
    [accion, agregar],
  );
  const voz = useReconocimiento(enviarTexto);

  const alternarMicrofono = useCallback(() => {
    if (voz.escuchando) return voz.detener();
    if (ocupado) return;
    lectura.detener();
    voz.iniciar();
  }, [voz, lectura, ocupado]);

  // Map lee en voz alta cada mensaje nuevo (no los que ya estaban al abrir la página).
  const vistos = useRef(mensajes.length);
  const { leer, silenciado } = lectura;
  useEffect(() => {
    if (mensajes.length > vistos.current && mensajes.at(-1)?.rol === "map" && !silenciado) leer(mensajes.length - 1);
    vistos.current = mensajes.length;
  }, [mensajes, leer, silenciado]);

  // La barra espaciadora también sirve para hablar, salvo mientras se escribe.
  useEffect(() => {
    if (!voz.soportado) return;
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.code !== "Space" || e.repeat || t?.closest("textarea, input, button, select, a")) return;
      e.preventDefault();
      alternarMicrofono();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [voz.soportado, alternarMicrofono]);

  useEffect(() => {
    final.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [vista.length, enviando, voz.parcial]);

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
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold text-primario">{cargo}</p>
          <h1 className="text-2xl font-bold text-titulo">Conversación sobre {proceso}</h1>
          <p className="text-sm text-texto-suave">Puedes cerrar esta página y volver al mismo enlace: la conversación queda guardada.</p>
        </div>
        {vozDisponible && (
          <button
            type="button"
            onClick={() => lectura.setSilenciado(!lectura.silenciado)}
            aria-pressed={!lectura.silenciado}
            className="inline-flex items-center gap-2 rounded-full border border-borde px-4 py-2 text-sm font-medium text-texto-suave hover:bg-lavanda"
          >
            <Icono nombre={lectura.silenciado ? "microphone-slash" : "assistive-listening-systems"} />
            {lectura.silenciado ? "Map en silencio" : "Map habla"}
          </button>
        )}
      </div>

      <ol className="flex-1 space-y-5" aria-live="polite">
        {vista.map((m, i) => (
          <Burbuja
            key={i}
            m={m}
            cargo={cargo}
            hablando={lectura.hablando === i}
            alEscuchar={vozDisponible && i < mensajes.length ? () => (lectura.hablando === i ? lectura.detener() : lectura.leer(i)) : undefined}
          />
        ))}
        {voz.escuchando && (
          <li className="flex flex-row-reverse gap-3">
            <span aria-hidden className="grid size-9 shrink-0 place-items-center rounded-full bg-primario text-white">
              <Icono nombre="microphone" />
            </span>
            <p className="max-w-[85%] rounded-baldosa border-2 border-dashed border-primario px-4 py-3 text-texto-suave italic">
              {voz.parcial || "Te escucho…"}
            </p>
          </li>
        )}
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
      {(voz.error || lectura.error) && (
        <p role="status" className="rounded-lg bg-alerta-suave px-4 py-3 text-sm text-alerta">
          {voz.error ?? lectura.error}
        </p>
      )}

      {pideConfirmar && !enviando && (
        <form action={accionConfirmar} className="space-y-3 rounded-media bg-lavanda p-5">
          <p className="font-bold text-titulo">¿El resumen de Map está bien?</p>
          <p className="text-sm text-texto-suave">Si quieres corregir o agregar algo, dilo o escríbelo abajo y Map lo tiene en cuenta.</p>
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

      <div className="sticky bottom-0 space-y-2 border-t border-borde bg-pagina pt-3 pb-2">
        {voz.soportado && (
          <p className="text-xs text-texto-suave">
            {voz.escuchando ? (
              <>
                Te escucho. Toca el micrófono<span className="hidden sm:inline"> (o la barra espaciadora)</span> cuando
                termines y se envía.
              </>
            ) : (
              <>
                Toca el micrófono para hablar<span className="hidden sm:inline">, usa la barra espaciadora</span> o escribe.
              </>
            )}
          </p>
        )}
        <form ref={formulario} action={mandar} className="space-y-2">
          <input type="hidden" name="intencion" value="responder" />
          <label htmlFor="texto" className="sr-only">
            Tu respuesta
          </label>
          <div className="flex items-start gap-3">
            {voz.soportado && (
              <button
                type="button"
                onClick={alternarMicrofono}
                disabled={ocupado && !voz.escuchando}
                aria-pressed={voz.escuchando}
                className={`grid size-14 shrink-0 place-items-center rounded-full text-2xl text-white shadow-md transition disabled:opacity-50 ${
                  voz.escuchando ? "animate-pulse bg-primario-hover ring-8 ring-primario/20" : "bg-primario hover:bg-primario-hover"
                }`}
              >
                <Icono nombre="microphone" />
                <span className="sr-only">{voz.escuchando ? "Terminar de hablar y enviar" : "Hablar"}</span>
              </button>
            )}
            <textarea
              id="texto"
              ref={caja}
              name="texto"
              rows={2}
              maxLength={2000}
              disabled={ocupado || voz.escuchando}
              placeholder={pideConfirmar ? "Escribe aquí lo que quieres corregir…" : voz.soportado ? "O escribe tu respuesta…" : "Escribe tu respuesta…"}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                  e.preventDefault();
                  formulario.current?.requestSubmit();
                }
              }}
              className="min-w-0 flex-1 resize-none rounded-lg border border-borde-input bg-pagina px-4 py-3 text-base outline-none focus:border-primario focus:ring-2 focus:ring-primario/20 disabled:opacity-60"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="submit"
              disabled={ocupado || voz.escuchando}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 font-bold text-white hover:bg-primario-hover disabled:opacity-60"
            >
              <Icono nombre="paper-plane" /> Enviar
            </button>
            {!pideConfirmar && vista.length > 2 && (
              <button
                type="button"
                disabled={ocupado || voz.escuchando}
                onClick={() => {
                  const form = new FormData();
                  form.set("intencion", "cerrar");
                  startTransition(() => accion(form));
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60"
              >
                <Icono nombre="flag-checkered" /> Terminar y ver resumen
              </button>
            )}
            <span className="ml-auto hidden text-xs text-texto-tenue sm:inline">Enter envía · Shift + Enter salta de línea</span>
          </div>
        </form>
      </div>
    </div>
  );
}
