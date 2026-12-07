import { cargarPorToken } from "@/lib/entrevista/servicio";
import { hayVoz, sintetizarVoz } from "@/lib/voz/proveedor";
import { MAX_CARACTERES_VOZ, textoParaLeer } from "@/lib/voz/texto";

/**
 * Caché en memoria del audio ya generado (por instancia): escuchar de nuevo un mensaje no
 * vuelve a cobrar la síntesis. Tope de entradas para no crecer sin límite.
 */
const cache = new Map<string, Uint8Array>();
const MAX_CACHE = 300;
function guardarEnCache(clave: string, audio: Uint8Array) {
  if (cache.size >= MAX_CACHE) cache.delete(cache.keys().next().value!);
  cache.set(clave, audio);
}

/**
 * Voz de Map: devuelve el MP3 de un mensaje de Map de la entrevista. No recibe texto libre:
 * solo lee mensajes que Map ya dijo, así la clave de voz no sirve para otra cosa.
 * Pública (la entrevista no tiene sesión); el token del enlace es la llave.
 */
export async function POST(request: Request) {
  if (!hayVoz()) return Response.json({ error: "La voz no está configurada." }, { status: 503 });

  let token: unknown, indice: unknown;
  try {
    ({ token, indice } = await request.json());
  } catch {
    return Response.json({ error: "Petición inválida." }, { status: 400 });
  }
  if (typeof token !== "string" || typeof indice !== "number" || !Number.isInteger(indice) || indice < 0) {
    return Response.json({ error: "Petición inválida." }, { status: 400 });
  }

  const c = await cargarPorToken(token);
  if (!c || (c.pantalla !== "conversacion" && c.pantalla !== "confirmar")) {
    return Response.json({ error: "La entrevista no está disponible." }, { status: 404 });
  }
  const mensaje = c.entrevista.mensajes[indice];
  if (!mensaje || mensaje.rol !== "map") return Response.json({ error: "Mensaje no encontrado." }, { status: 404 });

  const texto = textoParaLeer(mensaje.texto).slice(0, MAX_CARACTERES_VOZ);
  const clave = `${c.entrevista.id}:${indice}:${mensaje.en}`;
  try {
    let audio = cache.get(clave);
    if (!audio) {
      audio = await sintetizarVoz(texto);
      guardarEnCache(clave, audio);
    }
    return new Response(audio as BodyInit, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    console.error("Voz:", err);
    return Response.json({ error: "Map no pudo hablar en este momento." }, { status: 502 });
  }
}
