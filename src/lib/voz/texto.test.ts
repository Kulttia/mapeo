import { describe, expect, it } from "vitest";
import { esChirp3, idiomaDeVoz, textoParaLeer, VOZ_POR_DEFECTO, vozValida } from "./texto";

describe("textoParaLeer", () => {
  it("quita viñetas y formato y une las líneas como frases", () => {
    const resumen = "Esto es lo que entendí:\n- Revisas el **correo** de facturas\n- Las cruzas con SAP.\n\n¿Está bien así?";
    expect(textoParaLeer(resumen)).toBe("Esto es lo que entendí: Revisas el correo de facturas. Las cruzas con SAP. ¿Está bien así?");
  });

  it("quita listas numeradas", () => {
    expect(textoParaLeer("1. Primero\n2) Segundo")).toBe("Primero. Segundo.");
  });

  it("deja igual un texto corto sin formato", () => {
    expect(textoParaLeer("¿Por dónde te llegan las facturas?")).toBe("¿Por dónde te llegan las facturas?");
  });
});

describe("voz configurada", () => {
  it("acepta nombres de voz de Google y rechaza lo demás", () => {
    expect(vozValida("es-US-Neural2-A")).toBe(true);
    expect(vozValida("es-US-Chirp3-HD-Aoede")).toBe(true);
    expect(vozValida("es-US-Neural2-A\"}")).toBe(false);
    expect(vozValida("")).toBe(false);
  });

  it("saca el idioma del nombre", () => {
    expect(idiomaDeVoz("es-US-Neural2-A")).toBe("es-US");
    expect(idiomaDeVoz(VOZ_POR_DEFECTO)).toBe("es-US");
  });

  it("reconoce las voces Chirp 3 HD (sin ajuste de velocidad)", () => {
    expect(esChirp3("es-US-Chirp3-HD-Kore")).toBe(true);
    expect(esChirp3("es-US-Neural2-A")).toBe(false);
  });
});
