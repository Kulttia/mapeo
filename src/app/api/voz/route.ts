import { cargarPorToken } from "@/lib/entrevista/servicio";
import { hayVoz, sintetizarVoz } from "@/lib/voz/proveedor";
import { MAX_CARACTERES_VOZ, textoParaLeer } from "@/lib/voz/texto";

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
  try {
    const audio = await sintetizarVoz(texto);
    return new Response(audio as BodyInit, {
      headers: { "Content-Type": "audio/mpeg", "Cache-Control": "private, no-store" },
    });
  } catch (err) {
    console.error("Voz:", err);
    return Response.json({ error: "Map no pudo hablar en este momento." }, { status: 502 });
  }
}
