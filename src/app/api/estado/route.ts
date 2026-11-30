import Anthropic from "@anthropic-ai/sdk";
import { connection } from "next/server";
import { urlBaseDatos } from "@/db";
import { MODELO_IA } from "@/lib/ia/levantamiento";

/**
 * Diagnóstico de configuración para el piloto. Nunca devuelve valores de las
 * variables: solo si existen y si la API de Claude acepta la clave.
 */
export async function GET() {
  await connection();
  const claveApi = Boolean(process.env.ANTHROPIC_API_KEY);
  let api: "ok" | "sin_clave" | "rechazada" | "error" = claveApi ? "ok" : "sin_clave";
  if (claveApi) {
    try {
      await new Anthropic().models.retrieve(MODELO_IA);
    } catch (err) {
      api = err instanceof Anthropic.AuthenticationError ? "rechazada" : "error";
    }
  }
  return Response.json({
    modelo: MODELO_IA,
    api,
    clavePiloto: Boolean(process.env.MAPEO_CLAVE_PILOTO),
    urlPublica: Boolean(process.env.MAPEO_URL_PUBLICA),
    vozMap: Boolean(process.env.GOOGLE_TTS_API_KEY),
    googleOauth: Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET),
    cifradoTokens: (process.env.MAPEO_CIFRADO_TOKENS?.length ?? 0) >= 32,
    /** true = Postgres en la nube; false = PGlite local. */
    baseDatos: Boolean(urlBaseDatos()),
  });
}
