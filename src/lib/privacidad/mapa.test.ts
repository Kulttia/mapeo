import { describe, expect, it } from "vitest";
import type { MapaIntegrado } from "../ia/mapa";
import { mapaPorCargo } from "./mapa";
import { CARGO_GENERICO } from "./por-cargo";

const ctx = {
  personas: [
    { nombre: "Paula Gaviria", cargo: "Tesorero" },
    { nombre: "Natalia Bedoya", cargo: "Coordinador de aportes y recaudo" },
  ],
  cargosUnipersonales: ["Tesorero"],
};

const viejo: MapaIntegrado = {
  relaciones: [{ origen: "P-FIN-01", destino: "P-FIN-02", tipo: "entrega", objeto: "archivo de pagos", certeza: "inferido", evidencia: "Paula Gaviria lo recibe" }],
  inconsistencias: [{ tipo: "plazo", descripcion: "Natalia Bedoya cierra el 5 y el Tesorero el 3", procesos: ["P-FIN-01"] }],
  rolesEquivalentes: [{ nombre: "Tesorero", variantes: ["Tesorera", "Paula Gaviria"] }],
  oportunidades: [],
};

describe("mapaPorCargo", () => {
  it("limpia un mapa guardado con nombres", () => {
    const m = mapaPorCargo(viejo, ctx);
    expect(m.relaciones[0].evidencia).toBe(`${CARGO_GENERICO} lo recibe`);
    expect(m.inconsistencias[0].descripcion).toBe(`Coordinador de aportes y recaudo cierra el 5 y el ${CARGO_GENERICO} el 3`);
    expect(JSON.stringify(m)).not.toMatch(/Paula|Natalia/);
  });

  it("en cargos equivalentes muestra el cargo y quita a las personas", () => {
    expect(mapaPorCargo(viejo, ctx).rolesEquivalentes[0]).toEqual({ nombre: "Tesorero", variantes: ["Tesorera"] });
  });
});
