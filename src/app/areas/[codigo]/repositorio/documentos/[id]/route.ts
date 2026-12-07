import { usuarioActual } from "@/lib/autorizacion";
import { nombreSeguro } from "@/lib/entrevista/adjuntos";
import { documentoParaDescargar } from "@/lib/documentos/servicio";

const UUID = /^[0-9a-f-]{36}$/i;

/** Descarga del archivo original de un documento del equipo. Solo con sesión. */
export async function GET(_: Request, ctx: RouteContext<"/areas/[codigo]/repositorio/documentos/[id]">) {
  if (!(await usuarioActual())) return Response.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });
  const { codigo, id } = await ctx.params;
  if (!UUID.test(id)) return Response.json({ error: "No encontrado." }, { status: 404 });
  const d = await documentoParaDescargar(codigo, id);
  if (!d?.contenido) return Response.json({ error: "No encontrado." }, { status: 404 });
  return new Response(Buffer.from(d.contenido, "base64") as BodyInit, {
    headers: {
      // Siempre como descarga, igual que los adjuntos de la entrevista.
      "Content-Type": "application/octet-stream",
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(nombreSeguro(d.archivo))}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
