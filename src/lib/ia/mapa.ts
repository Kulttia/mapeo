import { z } from "zod";
import type { Levantamiento } from "./esquemas";
import { pedirJson } from "./cliente";
import { NUCLEO } from "./nucleo";
import { depurarOportunidades } from "../mapa/oportunidades";

export const TIPOS_INCONSISTENCIA = {
  plazo: "Plazos que no cuadran",
  rol: "Mismo rol con nombres distintos",
  duplicidad: "Actividad duplicada",
  salida_sin_receptor: "Salida que nadie recibe",
  entrada_no_reconocida: "Entrada que el receptor no reconoce",
  regla: "Reglas contradictorias",
  otro: "Otra",
} as const;

export const MapaIntegrado = z.object({
  relaciones: z.array(
    z.object({
      origen: z.string().describe("Código del proceso que entrega o dispara"),
      destino: z.string().describe("Código del proceso que recibe"),
      tipo: z.enum(["entrega", "dispara", "depende_de"]),
      objeto: z.string().describe("Qué pasa de un proceso al otro, p. ej. 'archivo de pagos ejecutados'"),
      certeza: z.enum(["confirmado", "inferido"]),
      evidencia: z.string().describe("Qué dato de cada levantamiento lo respalda"),
    }),
  ),
  inconsistencias: z.array(
    z.object({
      tipo: z.enum(["plazo", "rol", "duplicidad", "salida_sin_receptor", "entrada_no_reconocida", "regla", "otro"]),
      descripcion: z.string(),
      procesos: z.array(z.string()).describe("Códigos de los procesos involucrados"),
    }),
  ),
  rolesEquivalentes: z.array(
    z.object({
      nombre: z.string().describe("Nombre recomendado para el cargo"),
      variantes: z.array(z.string()).describe("Nombres de cargo con que aparece en los levantamientos (no nombres de personas)"),
    }),
  ),
  oportunidades: z
    .array(
      z.object({
        titulo: z.string().describe("Corta, en verbo: 'Unificar la radicación de facturas'"),
        descripcion: z.string().describe("Qué cambia y por qué, nombrando cargos, nunca personas"),
        recomendacion: z.enum(["estandarizar", "compartir", "automatizar"]),
        impacto: z.enum(["ingresos", "costos", "riesgo"]).describe("A qué apunta; sin cifras inventadas"),
        ola: z.enum(["1", "2", "3"]).describe("1 estandarizar sin tecnología, 2 compartir entre procesos, 3 automatizar"),
        procesos: z.array(z.string()).describe("Códigos de los procesos involucrados"),
        evidencia: z
          .array(
            z.object({
              proceso: z.string().nullable().describe("Código del proceso de la cita, o null si es un documento"),
              sesion: z.number().int().nullable(),
              segmento: z.number().int().nullable(),
              documento: z.string().nullable().describe("Título y sección del documento del área, si la evidencia es un documento"),
              detalle: z.string().describe("Qué dice la cita o el documento que respalda la oportunidad"),
            }),
          )
          .describe("Al menos una cita de un levantamiento o un documento del área"),
      }),
    )
    .describe("Oportunidades de mejora agrupadas por olas"),
});
export type MapaIntegrado = z.infer<typeof MapaIntegrado>;

const INSTRUCCIONES = `Etapa: integrar los procesos de un área en un mapa.

Recibes el levantamiento AS IS de cada proceso del área. Encuentra:
- Relaciones entre procesos: qué salida de uno es entrada de otro, qué proceso dispara a otro y qué proceso depende de otro. Usa los códigos de proceso exactos.
- Inconsistencias entre procesos: plazos que no cuadran entre quien entrega y quien recibe, el mismo rol nombrado distinto, actividades duplicadas en dos procesos, salidas que ningún proceso dice recibir, entradas que el proceso receptor no reconoce, reglas que se contradicen.
- Cargos equivalentes: grupos de nombres distintos que se refieren al mismo cargo (no agrupes personas).
- Oportunidades por olas: qué estandarizar (ola 1: hacer igual lo que se hace distinto, sin tecnología), qué compartir (ola 2: quitar duplicidades entre procesos, un solo control o reporte) y qué automatizar (ola 3: lo que pide desarrollo o integración). Cada una dice a qué apunta (ingresos, costos o riesgo) sin inventar cifras de ahorro, nombra cargos y nunca personas, y trae su evidencia: el proceso con la sesión y el segmento de la cita (están en el diagnóstico y los pendientes de cada proceso, como "S2-45") o el documento del área con su sección. Sin evidencia no hay oportunidad.

Lectura por cargo: este mapa lo ve gente fuera del equipo que hizo el levantamiento. En relaciones, inconsistencias, cargos equivalentes, evidencias y oportunidades nombra cargos, nunca personas, aunque la transcripción traiga nombres.

Si hay documentos del área, úsalos para detectar reglas o plazos que los procesos contradicen (inconsistencia de tipo "regla", citando el documento). Solo relaciona procesos de la lista. Si algo es una deducción tuya, la relación es "inferido".`;

/** "[S1-12, S2-4]": la IA las usa como evidencia de las oportunidades. */
function citas(cs: { sesion: number; segmento: number }[]) {
  return cs.length ? `[${cs.map((c) => `S${c.sesion}-${c.segmento}`).join(", ")}]` : "";
}

function resumir(codigo: string, nombre: string, l: Levantamiento) {
  const f = l.ficha;
  return {
    codigo,
    nombre,
    ficha: Object.fromEntries(Object.entries(f).map(([k, v]) => [k, v.valor])),
    actividades: l.actividades.map((a) => ({
      secuencia: a.secuencia,
      nombre: a.nombre,
      responsable: a.responsable,
      cargo: a.cargo ?? null,
      sistema: a.sistema,
      insumo: a.insumo,
      salida: a.salida,
    })),
    casuisticas: l.casuisticas.map((c) => `${c.condicion} → ${c.tratamiento ?? "?"}`),
    pendientes: l.hallazgos.filter((h) => h.estado === "abierto").map((h) => `${h.tipo}: ${h.texto} ${citas(h.citas)}`.trim()),
    diagnostico: l.diagnostico.map((d) => `${d.categoria}: ${d.descripcion} ${citas(d.citas)}`.trim()),
  };
}

export async function integrarArea(
  area: string,
  procesos: { codigo: string; nombre: string; levantamiento: Levantamiento }[],
  documentos: string | null = null,
) {
  const r = await pedirJson({
    esquema: MapaIntegrado,
    sistema: `${NUCLEO}\n\n${INSTRUCCIONES}`,
    contenido: [
      `Área: ${area}`,
      `<procesos>\n${JSON.stringify(procesos.map((p) => resumir(p.codigo, p.nombre, p.levantamiento)))}\n</procesos>`,
      documentos ? `<documentos_del_area>\n${documentos}\n</documentos_del_area>` : "",
    ]
      .filter(Boolean)
      .join("\n\n"),
    maxTokens: 32000,
  });
  const mapa = r.datos;
  const codigos = new Set(procesos.map((p) => p.codigo));
  // Descarta relaciones con códigos inventados.
  mapa.relaciones = mapa.relaciones.filter((x) => codigos.has(x.origen) && codigos.has(x.destino) && x.origen !== x.destino);
  // Sin procesos reales ni evidencia, la oportunidad no entra.
  mapa.oportunidades = depurarOportunidades(mapa.oportunidades, [...codigos]);
  return { mapa, modelo: r.modelo };
}
