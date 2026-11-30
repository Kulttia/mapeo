/**
 * Voz de Map con ElevenLabs. La clave (ELEVENLABS_API_KEY) solo vive en el servidor.
 * Modelo por defecto eleven_flash_v2_5: baja latencia para conversar, habla español.
 */

/** "Conversational Alexa": femenina, español latino neutro, clara y conversacional. */
export const VOZ_ELEVENLABS_POR_DEFECTO = "5x0S7lMcY1hhgcFslCcy";
const MODELO_POR_DEFECTO = "eleven_flash_v2_5";

const idValido = (id: string) => /^[A-Za-z0-9]{10,40}$/.test(id);

export function vozElevenlabs() {
  const id = process.env.MAPEO_VOZ_ELEVENLABS || VOZ_ELEVENLABS_POR_DEFECTO;
  return idValido(id) ? id : VOZ_ELEVENLABS_POR_DEFECTO;
}

export async function sintetizarElevenlabs(texto: string): Promise<Uint8Array> {
  const clave = process.env.ELEVENLABS_API_KEY;
  if (!clave) throw new Error("La voz no está configurada (falta ELEVENLABS_API_KEY).");
  const modelo = process.env.MAPEO_VOZ_MODELO || MODELO_POR_DEFECTO;

  const r = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${vozElevenlabs()}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "xi-api-key": clave, Accept: "audio/mpeg" },
    body: JSON.stringify({
      text: texto,
      model_id: modelo,
      language_code: "es",
      voice_settings: { stability: 0.5, similarity_boost: 0.75, speed: 1.0 },
    }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) {
    // El cuerpo de error de ElevenLabs no trae la clave; se registra para diagnosticar.
    console.error("ElevenLabs", r.status, (await r.text()).slice(0, 500));
    throw new Error(`ElevenLabs respondió ${r.status}.`);
  }
  return new Uint8Array(await r.arrayBuffer());
}
