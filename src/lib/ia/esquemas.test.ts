import { describe, expect, it } from "vitest";
import { Actividad, Hallazgo, normalizarContenido, type ContenidoFicha } from "./esquemas";

const base = {
  secuencia: "1",
  nombre: "Recibir la factura",
  responsable: "Analista CxP",
  sistema: "SAP",
  transaccion: null,
  insumo: null,
  salida: null,
  certeza: "confirmado" as const,
  citas: [{ sesion: 1, segmento: 3 }],
};

describe("Actividad con las cinco llaves", () => {
  it("acepta cargo, documento y norma", () => {
    const a = Actividad.parse({
      ...base,
      cargo: "Analista de cuentas por pagar",
      documento: "Instructivo de causación",
      norma: "Estatuto tributario",
    });
    expect(a.cargo).toBe("Analista de cuentas por pagar");
    expect(a.norma).toBe("Estatuto tributario");
  });

  it("exige los campos nuevos en lo que responde la IA", () => {
    expect(Actividad.safeParse(base).success).toBe(false);
  });
});

describe("Hallazgo", () => {
  it("acepta brecha_documento", () => {
    const h = Hallazgo.parse({ tipo: "brecha_documento", texto: "El manual dice otra cosa", estado: "abierto", citas: [] });
    expect(h.tipo).toBe("brecha_documento");
  });
});

describe("normalizarContenido", () => {
  it("completa con null las actividades guardadas antes de las cinco llaves", () => {
    const vieja = {
      levantamiento: { ficha: {}, actividades: [base], casuisticas: [], diagnostico: [], hallazgos: [] },
      revision: { "actividades.0": "aceptado" },
    } as unknown as ContenidoFicha;

    const c = normalizarContenido(vieja);
    expect(c.levantamiento.actividades[0]).toMatchObject({ cargo: null, documento: null, norma: null, responsable: "Analista CxP" });
    expect(c.revision).toEqual({ "actividades.0": "aceptado" });
  });

  it("no toca lo que ya trae valor", () => {
    const nueva = {
      levantamiento: {
        ficha: {},
        actividades: [{ ...base, cargo: "Tesorero", documento: null, norma: "Resolución 1" }],
        casuisticas: [],
        diagnostico: [],
        hallazgos: [],
      },
      revision: {},
    } as unknown as ContenidoFicha;

    expect(normalizarContenido(nueva).levantamiento.actividades[0]).toMatchObject({ cargo: "Tesorero", norma: "Resolución 1" });
  });
});
