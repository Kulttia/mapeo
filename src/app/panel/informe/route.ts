import { exigirSesion } from "@/lib/autorizacion";
import { zipDeCsv } from "@/lib/exportar/csv";
import type { Tabla } from "@/lib/exportar/tablas";
import { libroXlsx } from "@/lib/exportar/xlsx";
import { mesValido } from "@/lib/panel/metricas";
import { cargarPanel } from "@/lib/panel/servicio";

/**
 * Informe del panel para un mes (y un área, si se pide): ?mes=AAAA-MM&area=COD&formato=xlsx|csv.
 * Trae el resumen por área y el detalle de sesiones, entrevistas y reuniones. Va por cargo,
 * sin nombres de personas.
 */
export async function GET(request: Request) {
  try {
    await exigirSesion();
  } catch {
    return Response.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });
  }
  const sp = new URL(request.url).searchParams;
  const { anio, mes } = mesValido(sp.get("mes") ?? undefined);
  const formato = sp.get("formato") === "csv" ? "csv" : "xlsx";
  const d = await cargarPanel({ anio, mes, area: sp.get("area") || undefined });

  const resumen: Tabla = {
    nombre: "resumen_por_area",
    columnas: ["Área", "Procesos", "Levantados", "En curso", "% procesos levantados", "Entrevistas convocadas", "Entrevistas completadas", "% entrevistas completadas", "Horas en el mes"],
    filas: d.porArea.map((f) => [
      f.nombre,
      f.procesos,
      f.levantados,
      f.enCurso,
      f.cumplimientoProcesos,
      f.convocadas,
      f.completadas,
      f.cumplimientoEntrevistas,
      Math.round((f.minutos / 60) * 10) / 10,
    ]),
  };
  const detalle: Tabla = { ...d.informe, nombre: "detalle" };

  const etiquetaMes = `${anio}-${String(mes).padStart(2, "0")}`;
  const nombre = `Mapeo-informe-${d.areaElegida?.codigo ?? "todas"}-${etiquetaMes}${formato === "csv" ? "-csv.zip" : ".xlsx"}`;
  const cuerpo = formato === "csv" ? await zipDeCsv([resumen, detalle]) : await libroXlsx([resumen, detalle]);
  return new Response(cuerpo as BodyInit, {
    headers: {
      "Content-Type": formato === "csv" ? "application/zip" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${nombre}"`,
      "Cache-Control": "private, no-store",
    },
  });
}
