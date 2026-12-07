import type { MapaIntegrado } from "../ia/mapa";
import { filtrarTexto, prepararFiltro, type ContextoPrivacidad } from "./por-cargo";

/**
 * El mapa del área leído por cargo: sin nombres de personas en relaciones,
 * inconsistencias, roles ni oportunidades, y sin atribuir a cargos de una sola persona.
 * Sirve también para mapas guardados antes de esta regla.
 */
export function mapaPorCargo(mapa: MapaIntegrado, ctx: ContextoPrivacidad): MapaIntegrado {
  const r = prepararFiltro(ctx);
  const f = (s: string) => filtrarTexto(s, r);
  // En "cargos equivalentes" se cambian los nombres de personas, pero el cargo se muestra.
  const soloNombres = prepararFiltro({ ...ctx, cargosUnipersonales: [] });
  const fn = (s: string) => filtrarTexto(s, soloNombres);

  return {
    relaciones: mapa.relaciones.map((x) => ({ ...x, objeto: f(x.objeto), evidencia: f(x.evidencia) })),
    inconsistencias: mapa.inconsistencias.map((x) => ({ ...x, descripcion: f(x.descripcion) })),
    rolesEquivalentes: mapa.rolesEquivalentes.map((x) => ({
      nombre: fn(x.nombre),
      variantes: [...new Set(x.variantes.map(fn))].filter((v) => v !== fn(x.nombre)),
    })),
    oportunidades: mapa.oportunidades.map((o) => ({
      ...o,
      titulo: f(o.titulo),
      descripcion: f(o.descripcion),
      evidencia: o.evidencia.map((e) => ({ ...e, detalle: f(e.detalle) })),
    })),
  };
}
