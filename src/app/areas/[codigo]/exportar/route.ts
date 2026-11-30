import { zipDeCsv } from "@/lib/exportar/csv";
import { datosExportacion } from "@/lib/exportar/servicio";
import { armarTablas } from "@/lib/exportar/tablas";
import { libroXlsx } from "@/lib/exportar/xlsx";

/**
 * Descarga las tablas del área: ?formato=xlsx (Excel) o ?formato=csv (.zip con un CSV por tabla).
 * Requiere sesión (la revisa el proxy). Se lee por cargo: no trae nombres de personas.
 */
export async function GET(request: Request, ctx: RouteContext<"/areas/[codigo]/exportar">) {
  const { codigo } = await ctx.params;
  const formato = new URL(request.url).searchParams.get("formato") === "csv" ? "csv" : "xlsx";
  const datos = await datosExportacion(codigo);
  if (!datos) return Response.json({ error: "El área no existe." }, { status: 404 });

  const tablas = armarTablas(datos);
  const fecha = new Date().toLocaleDateString("en-CA", { timeZone: "America/Bogota" });
  const nombre = `Mapeo-${datos.area.codigo}-${fecha}${formato === "csv" ? "-csv.zip" : ".xlsx"}`;
  const cuerpo = formato === "csv" ? await zipDeCsv(tablas) : await libroXlsx(tablas);
  return new Response(cuerpo as BodyInit, {
    headers: {
      "Content-Type": formato === "csv" ? "application/zip" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
