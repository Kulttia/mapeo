import { sintetizarElevenlabs } from "./elevenlabs";
import { sintetizar as sintetizarGoogle } from "./google";

/**
 * Proveedor de la voz de Map: ElevenLabs si hay ELEVENLABS_API_KEY; si no, Google Cloud
 * Text-to-Speech si hay GOOGLE_TTS_API_KEY; si no hay ninguno, Map conversa solo por texto.
 */
export function proveedorVoz(): "elevenlabs" | "google" | null {
  if (process.env.ELEVENLABS_API_KEY) return "elevenlabs";
  if (process.env.GOOGLE_TTS_API_KEY) return "google";
  return null;
}

export function hayVoz() {
  return proveedorVoz() !== null;
}

export async function sintetizarVoz(texto: string) {
  const p = proveedorVoz();
  if (p === "elevenlabs") return sintetizarElevenlabs(texto);
  if (p === "google") return sintetizarGoogle(texto);
  throw new Error("La voz no está configurada.");
}
