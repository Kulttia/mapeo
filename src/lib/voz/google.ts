import { idiomaDeVoz, VOZ_POR_DEFECTO, vozValida } from "./texto";

/**
 * Voz de Map con Google Cloud Text-to-Speech. La clave (GOOGLE_TTS_API_KEY) solo vive
 * en el servidor y viaja en un encabezado, no en la URL. No se guarda el audio.
 */

export function vozConfigurada() {
  const nombre = process.env.MAPEO_VOZ || VOZ_POR_DEFECTO;
  return vozValida(nombre) ? nombre : VOZ_POR_DEFECTO;
}

export function hayVoz() {
  return Boolean(process.env.GOOGLE_TTS_API_KEY);
}

/** Devuelve el MP3 de `texto` leído con la voz configurada. */
export async function sintetizar(texto: string): Promise<Uint8Array> {
  const clave = process.env.GOOGLE_TTS_API_KEY;
  if (!clave) throw new Error("La voz no está configurada (falta GOOGLE_TTS_API_KEY).");
  const nombre = vozConfigurada();

  const r = await fetch("https://texttospeech.googleapis.com/v1/text:synthesize", {
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Goog-Api-Key": clave },
    body: JSON.stringify({
      input: { text: texto },
      voice: { languageCode: idiomaDeVoz(nombre), name: nombre },
      audioConfig: { audioEncoding: "MP3", speakingRate: 1.0 },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) {
    // El cuerpo de error de Google no trae la clave; se registra para diagnosticar.
    console.error("Google TTS", r.status, (await r.text()).slice(0, 500));
    throw new Error(`Google TTS respondió ${r.status}.`);
  }
  const { audioContent } = (await r.json()) as { audioContent?: string };
  if (!audioContent) throw new Error("Google TTS no devolvió audio.");
  return Uint8Array.from(Buffer.from(audioContent, "base64"));
}
