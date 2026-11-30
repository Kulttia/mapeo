import { describe, expect, it } from "vitest";
import { agruparPorOla, depurarOportunidades, fuente, type Oportunidad } from "./oportunidades";

const cita = (proceso: string, sesion = 1, segmento = 12) => ({ proceso, sesion, segmento, documento: null, detalle: "lo dijo el área" });
const base: Oportunidad = {
  titulo: "Unificar la radicación de facturas",
  descripcion: "El Analista de cuentas por pagar radica de dos formas.",
  recomendacion: "estandarizar",
  impacto: "costos",
  ola: "1",
  procesos: ["P-FIN-01"],
  evidencia: [cita("P-FIN-01")],
};
const codigos = ["P-FIN-01", "P-FIN-02"];

describe("depurarOportunidades", () => {
  it("deja las que tienen proceso real y evidencia", () => {
    expect(depurarOportunidades([base], codigos)).toEqual([base]);
  });

  it("quita procesos inventados y descarta si no queda ninguno", () => {
    const mixta = { ...base, procesos: ["P-FIN-01", "P-FIN-99", "P-FIN-01"] };
    expect(depurarOportunidades([mixta], codigos)[0].procesos).toEqual(["P-FIN-01"]);
    expect(depurarOportunidades([{ ...base, procesos: ["P-XX-01"] }], codigos)).toEqual([]);
  });

  it("sin evidencia válida no entra; un documento sí cuenta como evidencia", () => {
    expect(depurarOportunidades([{ ...base, evidencia: [] }], codigos)).toEqual([]);
    expect(depurarOportunidades([{ ...base, evidencia: [cita("P-XX-01")] }], codigos)).toEqual([]);
    expect(depurarOportunidades([{ ...base, evidencia: [{ ...cita("P-FIN-01"), segmento: null }] }], codigos)).toEqual([]);
    const conDocumento = { ...base, evidencia: [{ proceso: null, sesion: null, segmento: null, documento: "Manual de pagos · Sección 5", detalle: "pagos los viernes" }] };
    expect(depurarOportunidades([conDocumento], codigos)).toHaveLength(1);
  });
});

describe("agruparPorOla y fuente", () => {
  it("siempre trae las tres olas en orden", () => {
    const grupos = agruparPorOla([{ ...base, ola: "3" }, base]);
    expect(grupos.map((g) => [g.ola, g.oportunidades.length])).toEqual([
      ["1", 1],
      ["2", 0],
      ["3", 1],
    ]);
  });

  it("muestra la cita o el documento", () => {
    expect(fuente(cita("P-FIN-02", 2, 45))).toBe("P-FIN-02 · S2-45");
    expect(fuente({ proceso: null, sesion: null, segmento: null, documento: "Manual de pagos", detalle: "" })).toBe("Manual de pagos");
  });
});
