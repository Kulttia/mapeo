import { describe, expect, it } from "vitest";
import { debeInterrumpir, esEco, palabras } from "./conversacion";

const map = "Ya veo. ¿Y cómo recibes esos movimientos del banco cada día, son un archivo o un correo?";

describe("modo conversación", () => {
  it("normaliza palabras sin tildes ni signos", () => {
    expect(palabras("¿Cómo RECIBES, esos?")).toEqual(["como", "recibes", "esos"]);
  });

  it("reconoce el eco de Map por los parlantes", () => {
    expect(esEco("como recibes esos movimientos del banco", map)).toBe(true);
    expect(esEco("me llegan por correo de tesorería", map)).toBe(false);
    expect(esEco("cualquier cosa", null)).toBe(false);
  });

  it("interrumpe a Map solo con al menos dos palabras que no sean eco", () => {
    expect(debeInterrumpir("espera", map)).toBe(false);
    expect(debeInterrumpir("espera Map", map)).toBe(true);
    expect(debeInterrumpir("movimientos del banco", map)).toBe(false);
  });
});
