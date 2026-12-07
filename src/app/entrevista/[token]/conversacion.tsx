"use client";

import { startTransition, useActionState, useCallback, useEffect, useOptimistic, useRef, useState } from "react";
import { Icono } from "@/components/icono";
import { ACEPTADOS } from "@/lib/entrevista/tipos-adjunto";
import { adjuntar, confirmar, enviar, type EstadoEntrevista } from "./acciones";
import { PanelPausa } from "./pausa";
import { useEscuchaContinua, useLectura, useReconocimiento } from "./voz";

type Mensaje = {
  rol: "map" | "persona";
  texto: string;
  cierre: boolean;
  pideArchivo?: boolean;
  sugierePausa?: boolean;
  adjunto?: boolean;
};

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
        <Icono nombre={esMap ? "chatbot-alt" : m.adjunto ? "paperclip" : "user"} />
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
          {m.adjunto && <Icono nombre="paperclip" className="mr-1.5 text-primario" />}
          {m.texto}
        </p>
      </div>
    </li>
  );
}

/** Estado del modo conversación, en palabras para la persona. */
function EstadoManosLibres({ fase, parcial }: { fase: "escuchando" | "pensando" | "hablando" | "pausado"; parcial: string }) {
  const texto = {
    escuchando: parcial || "Te escucho… habla cuando quieras.",
    pensando: "Map está pensando…",
    hablando: "Map está hablando. Puedes interrumpirla cuando quieras.",
    pausado: "Micrófono en pausa.",
  }[fase];
  return (
    <div className="flex items-center gap-3 rounded-media bg-lavanda px-4 py-3" role="status" aria-live="polite">
      <span
        aria-hidden
        className={`grid size-11 shrink-0 place-items-center rounded-full text-xl text-white ${
          fase === "escuchando" ? "animate-pulse bg-primario ring-8 ring-primario/20" : fase === "pausado" ? "bg-texto-tenue" : "bg-primario"
        }`}
      >
        <Icono nombre={fase === "hablando" ? "assistive-listening-systems" : fase === "pensando" ? "chatbot-alt" : fase === "pausado" ? "microphone-slash" : "microphone"} />
      </span>
      <p className={`min-w-0 flex-1 text-sm ${fase === "escuchando" && parcial ? "text-titulo italic" : "text-texto-suave"}`}>{texto}</p>
    </div>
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
  const [estadoAdjunto, accionAdjunto, adjuntando] = useActionState<EstadoEntrevista, FormData>(adjuntar.bind(null, token), null);
  const [vista, agregar] = useOptimistic(mensajes, (actual, texto: string) => [...actual, { rol: "persona" as const, texto, cierre: false }]);
  const formulario = useRef<HTMLFormElement>(null);
  const formAdjunto = useRef<HTMLFormElement>(null);
  const entradaArchivo = useRef<HTMLInputElement>(null);
  const caja = useRef<HTMLTextAreaElement>(null);
  const final = useRef<HTMLDivElement>(null);
  const ultimo = mensajes.at(-1);
  const esperandoMap = vista.at(-1)?.rol === "persona";
  const ocupado = enviando || confirmando || adjuntando;

  const [manosLibres, setManosLibres] = useState(false);
  const [microEnPausa, setMicroEnPausa] = useState(false);
  const [panelPausa, setPanelPausa] = useState(false);
  const [sinArchivo, setSinArchivo] = useState(false);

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

  const pedirCierre = useCallback(() => {
    setPanelPausa(false);
    const form = new FormData();
    form.set("intencion", "cerrar");
    startTransition(() => accion(form));
  }, [accion]);

  // Modo conversación: el micrófono queda abierto; se envía solo al terminar de hablar y se
  // puede interrumpir a Map. Mientras Map piensa o hay un panel abierto, no se escucha.
  const dichoPorMap = lectura.hablando !== null ? (mensajes[lectura.hablando]?.texto ?? null) : null;
  const continua = useEscuchaContinua({
    activo: manosLibres && !microEnPausa && !pideConfirmar && !panelPausa,
    bloqueado: ocupado || esperandoMap,
    dichoPorMap,
    alTerminarFrase: enviarTexto,
    alInterrumpir: lectura.detener,
  });

  const alternarMicrofono = useCallback(() => {
    if (voz.escuchando) return voz.detener();
    if (ocupado) return;
    lectura.detener();
    voz.iniciar();
  }, [voz, lectura, ocupado]);

  // Map lee en voz alta cada mensaje nuevo (no los que ya estaban al abrir la página). En modo
  // conversación siempre habla, aunque estuviera en silencio.
  const vistos = useRef(mensajes.length);
  const { leer, silenciado } = lectura;
  useEffect(() => {
    if (mensajes.length > vistos.current && mensajes.at(-1)?.rol === "map" && (!silenciado || manosLibres)) leer(mensajes.length - 1);
    vistos.current = mensajes.length;
  }, [mensajes, leer, silenciado, manosLibres]);

  // Si Map ofrece pausar porque la persona tiene que irse, se abre el panel de pausa.
  const ofrecioPausa = useRef(false);
  useEffect(() => {
    if (ultimo?.sugierePausa && !ofrecioPausa.current) {
      ofrecioPausa.current = true;
      setPanelPausa(true);
    }
  }, [ultimo]);

  // La barra espaciadora también sirve para hablar, salvo mientras se escribe.
  useEffect(() => {
    if (!voz.soportado || manosLibres) return;
    const alTeclear = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (e.code !== "Space" || e.repeat || t?.closest("textarea, input, button, select, a")) return;
      e.preventDefault();
      alternarMicrofono();
    };
    window.addEventListener("keydown", alTeclear);
    return () => window.removeEventListener("keydown", alTeclear);
  }, [voz.soportado, alternarMicrofono, manosLibres]);

  useEffect(() => {
    final.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [vista.length, enviando, voz.parcial, continua.parcial]);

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

  const faseManosLibres = microEnPausa ? "pausado" : ocupado || esperandoMap ? "pensando" : lectura.hablando !== null ? "hablando" : "escuchando";
  const pideArchivoAhora = Boolean(ultimo?.pideArchivo) && !sinArchivo && !ocupado;
  const error = estado?.error ?? estadoConfirmar?.error ?? estadoAdjunto?.error;

  return (
    <div className="flex flex-1 flex-col gap-6">
      <div className="flex flex-wrap items-start gap-3">
        <div className="min-w-0 flex-1 space-y-1">
          <p className="text-sm font-bold text-primario">{cargo}</p>
          <h1 className="text-2xl font-bold text-titulo">Conversación sobre {proceso}</h1>
          <p className="text-sm text-texto-suave">Puedes pausar y volver al mismo enlace: la conversación queda guardada.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {vozDisponible && !manosLibres && (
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
          {!pideConfirmar && vista.length > 1 && (
            <button
              type="button"
              onClick={() => setPanelPausa(true)}
              disabled={ocupado}
              className="inline-flex items-center gap-2 rounded-full border border-primario px-4 py-2 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60"
            >
              <Icono nombre="pause" /> Pausar o terminar
            </button>
          )}
        </div>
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
        {(enviando || adjuntando) && (
          <li className="flex items-center gap-3 text-sm text-texto-suave">
            <span className="grid size-9 place-items-center rounded-full bg-primario text-white">
              <Icono nombre="chatbot-alt" />
            </span>
            {adjuntando ? "Map está mirando tu archivo…" : "Map está pensando…"}
          </li>
        )}
      </ol>
      <div ref={final} />

      {error && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-lg bg-error-suave px-4 py-3 text-sm text-error">
          <span className="flex-1">{error}</span>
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
      {(voz.error || lectura.error || continua.error) && (
        <p role="status" className="rounded-lg bg-alerta-suave px-4 py-3 text-sm text-alerta">
          {voz.error ?? continua.error ?? lectura.error}
        </p>
      )}

      {panelPausa && <PanelPausa token={token} alTerminar={pedirCierre} alCerrar={() => setPanelPausa(false)} />}

      {pideArchivoAhora && (
        <div className="space-y-3 rounded-media border-2 border-primario bg-pagina p-5">
          <p className="flex items-center gap-2 font-bold text-titulo">
            <Icono nombre="paperclip" className="text-primario" /> Map te pidió el archivo
          </p>
          <p className="text-sm text-texto-suave">
            Una foto, un pantallazo, un Excel, un PDF o un Word, hasta 4 MB. Por favor, que no traiga datos de clientes o
            afiliados.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => entradaArchivo.current?.click()}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover"
            >
              <Icono nombre="paperclip" /> Adjuntar archivo
            </button>
            <button
              type="button"
              onClick={() => setSinArchivo(true)}
              className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave"
            >
              No lo tengo a mano
            </button>
          </div>
        </div>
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

      {/* Formulario oculto para subir el archivo: se envía apenas se elige. */}
      <form ref={formAdjunto} action={accionAdjunto} className="hidden">
        <input
          ref={entradaArchivo}
          type="file"
          name="archivo"
          accept={ACEPTADOS}
          aria-label="Adjuntar archivo"
          onChange={(e) => {
            if (e.currentTarget.files?.length) {
              lectura.detener();
              formAdjunto.current?.requestSubmit();
            }
          }}
        />
      </form>

      <div className="sticky bottom-0 space-y-2 border-t border-borde bg-pagina pt-3 pb-2">
        {manosLibres ? (
          <div className="space-y-2">
            <EstadoManosLibres fase={faseManosLibres} parcial={continua.parcial} />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setMicroEnPausa((p) => !p)}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave"
              >
                <Icono nombre={microEnPausa ? "microphone" : "microphone-slash"} /> {microEnPausa ? "Seguir escuchando" : "Silenciar micrófono"}
              </button>
              <button
                type="button"
                onClick={() => entradaArchivo.current?.click()}
                disabled={ocupado}
                className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60"
              >
                <Icono nombre="paperclip" /> Adjuntar
              </button>
              <button
                type="button"
                onClick={() => {
                  setManosLibres(false);
                  lectura.detener();
                }}
                className="inline-flex h-11 items-center gap-2 rounded-full px-4 text-sm font-medium text-texto-suave hover:bg-lavanda"
              >
                <Icono nombre="pencil-alt" /> Volver a escribir
              </button>
            </div>
            <p className="text-xs text-texto-tenue">Mejor con audífonos: así Map no se escucha a sí misma.</p>
          </div>
        ) : (
          <>
            {voz.soportado && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    voz.detener();
                    setManosLibres(true);
                    setMicroEnPausa(false);
                  }}
                  disabled={ocupado}
                  className="inline-flex h-10 items-center gap-2 rounded-full bg-primario-suave px-4 text-sm font-bold text-primario hover:bg-primario hover:text-white disabled:opacity-60"
                >
                  <Icono nombre="comments" /> Conversar con Map (manos libres)
                </button>
                <p className="text-xs text-texto-suave">
                  O toca el micrófono para hablar<span className="hidden sm:inline">, usa la barra espaciadora</span> o escribe.
                </p>
              </div>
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
                <button
                  type="button"
                  onClick={() => entradaArchivo.current?.click()}
                  disabled={ocupado || voz.escuchando}
                  className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60"
                >
                  <Icono nombre="paperclip" /> Adjuntar
                </button>
                <span className="ml-auto hidden text-xs text-texto-tenue sm:inline">Enter envía · Shift + Enter salta de línea</span>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
}
