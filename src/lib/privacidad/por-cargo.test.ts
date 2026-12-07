import { describe, expect, it } from "vitest";
import { CARGO_GENERICO, filtrarTexto, PERSONA_GENERICA, porCargo, prepararFiltro, type ContextoPrivacidad } from "./por-cargo";

const ctx: ContextoPrivacidad = {
  personas: [
    { nombre: "Luz Marina Ospina", cargo: "Jefe de Contabilidad" },
    { nombre: "Sara Montoya", cargo: null },
    { nombre: "Paula Gaviria", cargo: "Tesorero" },
    { nombre: "Paula Restrepo", cargo: "Auxiliar contable" },
    { nombre: "Andrés Cárdenas", cargo: "Auxiliar contable" },
  ],
  cargosUnipersonales: ["Tesorero", "Jefe de Contabilidad"],
};

describe("lectura por cargo", () => {
  it("cambia nombres por su cargo, o por una persona del área si no se conoce", () => {
    expect(porCargo("Andrés Cárdenas radica en SAP", ctx)).toBe("Auxiliar contable radica en SAP");
    expect(porCargo("Según Sara Montoya, se demora", ctx)).toBe(`Según ${PERSONA_GENERICA}, se demora`);
  });

  it("encuentra nombres sin importar mayúsculas ni tildes", () => {
    expect(porCargo("andres cardenas y LUZ MARINA OSPINA", ctx)).toBe(`Auxiliar contable y ${CARGO_GENERICO}`);
  });

  it("no toca palabras que solo contienen el nombre", () => {
    expect(porCargo("La sede de Saravena y Andrésito", ctx)).toBe("La sede de Saravena y Andrésito");
  });

  it("el nombre de pila solo se cambia si es único en el área", () => {
    expect(porCargo("Sara lo confirmó", ctx)).toBe(`${PERSONA_GENERICA} lo confirmó`);
    expect(porCargo("Paula lo confirmó", ctx)).toBe("Paula lo confirmó");
  });

  it("un cargo de una sola persona no queda atribuido", () => {
    expect(porCargo("El Tesorero aprueba el lote", ctx)).toBe(`El ${CARGO_GENERICO} aprueba el lote`);
    expect(porCargo("Paula Gaviria aprueba", ctx)).toBe(`${CARGO_GENERICO} aprueba`);
    expect(porCargo("La Jefe de contabilidad firma", ctx)).toBe(`La ${CARGO_GENERICO} firma`);
  });

  it("sin personas ni cargos el texto queda igual", () => {
    expect(filtrarTexto("Nada que cambiar", prepararFiltro({ personas: [], cargosUnipersonales: [] }))).toBe("Nada que cambiar");
  });
});
