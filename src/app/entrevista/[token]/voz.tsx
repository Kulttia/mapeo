"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * Voz en la entrevista: reconocimiento del navegador (Web Speech API, Chrome y Edge) para lo
 * que dice la persona, y la voz de Map desde /api/voz. Si el navegador no reconoce voz, la
 * entrevista sigue por texto sin perder nada. No se guarda audio: solo el texto.
 */

type Resultado = { isFinal: boolean; 0: { transcript: string } };
type EventoVoz = { resultIndex: number; results: ArrayLike<Resultado> };
type Reconocedor = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: EventoVoz) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};
type ConstructorReconocedor = new () => Reconocedor;

function constructorReconocedor(): ConstructorReconocedor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: ConstructorReconocedor; webkitSpeechRecognition?: ConstructorReconocedor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const MENSAJE_ERROR: Record<string, string> = {
  "not-allowed": "El navegador no tiene permiso para usar el micrófono. Puedes darlo en la barra de direcciones o seguir por texto.",
  "service-not-allowed": "El navegador no tiene permiso para usar el micrófono. Puedes seguir por texto.",
  "no-speech": "No te escuché. Intenta de nuevo, más cerca del micrófono.",
  "audio-capture": "No encontré un micrófono. Puedes seguir por texto.",
  network: "El reconocimiento de voz necesita conexión. Puedes seguir por texto.",
};

/** Lo que dice la persona, en vivo. Al detener entrega el texto final. */
export function useReconocimiento(alTerminar: (texto: string) => void) {
  const [soportado, setSoportado] = useState(false);
  const [escuchando, setEscuchando] = useState(false);
  const [parcial, setParcial] = useState("");
  const [error, setError] = useState<string | null>(null);
  const reconocedor = useRef<Reconocedor | null>(null);
  const finalRef = useRef("");
  const alTerminarRef = useRef(alTerminar);

  useEffect(() => {
    alTerminarRef.current = alTerminar;
  }, [alTerminar]);

  useEffect(() => {
    // Se decide en el cliente: el servidor no sabe qué navegador abre la página.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSoportado(Boolean(constructorReconocedor()));
    return () => reconocedor.current?.abort();
  }, []);

  const iniciar = useCallback(() => {
    const Ctor = constructorReconocedor();
    if (!Ctor || reconocedor.current) return;
    const r = new Ctor();
    r.lang = "es-CO";
    r.continuous = true;
    r.interimResults = true;
    finalRef.current = "";
    setParcial("");
    setError(null);
    r.onresult = (e) => {
      let provisional = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) finalRef.current += `${res[0].transcript} `;
        else provisional += res[0].transcript;
      }
      setParcial(`${finalRef.current}${provisional}`.trim());
    };
    r.onerror = (e) => {
      if (e.error !== "aborted") setError(MENSAJE_ERROR[e.error] ?? "El reconocimiento de voz falló. Puedes seguir por texto.");
    };
    r.onend = () => {
      reconocedor.current = null;
      setEscuchando(false);
      const texto = finalRef.current.trim();
      finalRef.current = "";
      setParcial("");
      if (texto) alTerminarRef.current(texto);
    };
    reconocedor.current = r;
    r.start();
    setEscuchando(true);
  }, []);

  const detener = useCallback(() => reconocedor.current?.stop(), []);

  return { soportado, escuchando, parcial, error, iniciar, detener };
}

const CLAVE_SILENCIO = "mapeo-map-silenciado";

/** La voz de Map: lee en voz alta un mensaje por su posición en la conversación. */
export function useLectura(token: string, disponible: boolean) {
  const [silenciado, setSilenciadoEstado] = useState(false);
  const [hablando, setHablando] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    try {
      // Preferencia guardada en este navegador; si no se puede leer, Map habla.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setSilenciadoEstado(localStorage.getItem(CLAVE_SILENCIO) === "1");
    } catch {}
    return () => audio.current?.pause();
  }, []);

  const detener = useCallback(() => {
    audio.current?.pause();
    audio.current = null;
    setHablando(null);
  }, []);

  const setSilenciado = useCallback(
    (valor: boolean) => {
      setSilenciadoEstado(valor);
      if (valor) detener();
      try {
        localStorage.setItem(CLAVE_SILENCIO, valor ? "1" : "0");
      } catch {}
    },
    [detener],
  );

  const leer = useCallback(
    async (indice: number) => {
      if (!disponible) return;
      detener();
      setError(null);
      setHablando(indice);
      try {
        const r = await fetch("/api/voz", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ token, indice }),
        });
        if (!r.ok) throw new Error(String(r.status));
        const url = URL.createObjectURL(await r.blob());
        const a = new Audio(url);
        audio.current = a;
        a.onended = () => {
          URL.revokeObjectURL(url);
          if (audio.current === a) {
            audio.current = null;
            setHablando(null);
          }
        };
        await a.play();
      } catch {
        setHablando(null);
        setError("No pude reproducir la voz de Map. Puedes leer su mensaje en pantalla.");
      }
    },
    [token, disponible, detener],
  );

  return { silenciado, setSilenciado, hablando, error, leer, detener };
}
