import { usuarioActual } from "@/lib/autorizacion";
import { adjuntoParaDescargar } from "@/lib/entrevista/servicio";

const UUID = /^[0-9a-f-]{36}$/i;

/** Descarga de un archivo que adjuntó la persona entrevistada. Solo analistas con sesión. */
export async function GET(_: Request, ctx: RouteContext<"/areas/[codigo]/entrevistas/[id]/adjuntos/[adjunto]">) {
  if (!(await usuarioActual())) return Response.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });
  const { codigo, id, adjunto } = await ctx.params;
  if (!UUID.test(id) || !UUID.test(adjunto)) return Response.json({ error: "No encontrado." }, { status: 404 });
  const a = await adjuntoParaDescargar(codigo, id, adjunto);
  if (!a?.contenido) return Response.json({ error: "No encontrado." }, { status: 404 });
  return new Response(Buffer.from(a.contenido, "base64") as BodyInit, {
    headers: {
      // Siempre como descarga: un archivo subido por alguien de afuera no se abre en el sitio.
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(a.nombre)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
