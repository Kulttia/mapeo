import { describe, expect, it } from "vitest";
import { alturaProceso, contarPorCargo, depurarRelaciones, medidasOficina, rejilla, SIN_CARGO_PERSONAS } from "./oficinas";

describe("contarPorCargo", () => {
  const cargos = [
    { id: "c1", nombre: "Analista de nómina" },
    { id: "c2", nombre: "Coordinador" },
    { id: "c3", nombre: "Auxiliar" },
  ];

  it("cuenta personas por cargo, de más a menos, y deja ver cargos sin gente", () => {
    const personas = [{ cargoId: "c1" }, { cargoId: "c1" }, { cargoId: "c2" }];
    expect(contarPorCargo(cargos, personas)).toEqual([
      { nombre: "Analista de nómina", personas: 2 },
      { nombre: "Coordinador", personas: 1 },
      { nombre: "Auxiliar", personas: 0 },
    ]);
  });

  it("agrupa aparte a quien no tiene cargo", () => {
    expect(contarPorCargo([], [{ cargoId: null }, { cargoId: "borrado" }])).toEqual([{ nombre: SIN_CARGO_PERSONAS, personas: 2 }]);
  });
});

describe("depurarRelaciones", () => {
  const r = (origen: string, destino: string) => ({ origen, destino, objeto: "x", certeza: "confirmado" as const });

  it("quita relaciones con procesos ajenos, a sí mismo o repetidas", () => {
    const codigos = ["A", "B"];
    expect(depurarRelaciones([r("A", "B"), r("A", "B"), r("B", "A"), r("A", "A"), r("A", "Z")], codigos)).toEqual([
      r("A", "B"),
      r("B", "A"),
    ]);
  });
});

describe("rejilla", () => {
  it("no da posiciones para cero elementos", () => {
    expect(rejilla(0, 2)).toEqual([]);
  });

  it("centra un elemento en el origen", () => {
    expect(rejilla(1, 2)).toEqual([[0, 0]]);
  });

  it("arma una rejilla cuadrada centrada", () => {
    expect(rejilla(4, 2)).toEqual([
      [-1, -1],
      [1, -1],
      [-1, 1],
      [1, 1],
    ]);
  });

  it("centra la última fila incompleta y respeta el máximo de columnas", () => {
    expect(rejilla(3, 2)).toEqual([
      [-1, -1],
      [1, -1],
      [0, 1],
    ]);
    expect(rejilla(3, 1, 1).map(([x]) => x)).toEqual([0, 0, 0]);
  });
});

describe("medidas", () => {
  it("la oficina crece con los procesos y tiene un mínimo", () => {
    expect(medidasOficina(0).ancho).toBe(6);
    expect(medidasOficina(9).ancho).toBeGreaterThan(medidasOficina(1).ancho);
  });

  it("la altura del escritorio tiene tope", () => {
    expect(alturaProceso(100)).toBe(alturaProceso(30));
    expect(alturaProceso(5)).toBeGreaterThan(alturaProceso(0));
  });
});
