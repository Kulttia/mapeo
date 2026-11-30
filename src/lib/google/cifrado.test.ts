import { describe, expect, it } from "vitest";
import { cifrar, descifrar } from "./cifrado";

const secreto = "una-clave-de-prueba-larga-y-aleatoria-0123456789";

describe("cifrado de tokens", () => {
  it("cifra y descifra, y no repite el texto cifrado", () => {
    const a = cifrar("1//token-de-refresco", secreto);
    expect(a).not.toContain("token-de-refresco");
    expect(cifrar("1//token-de-refresco", secreto)).not.toBe(a);
    expect(descifrar(a, secreto)).toBe("1//token-de-refresco");
  });

  it("detecta manipulación y clave equivocada", () => {
    const a = cifrar("secreto", secreto);
    const partes = a.split(".");
    partes[3] = Buffer.from("otro").toString("base64url");
    expect(() => descifrar(partes.join("."), secreto)).toThrow();
    expect(() => descifrar(a, `${secreto}x`)).toThrow();
  });

  it("exige una clave de al menos 32 caracteres", () => {
    expect(() => cifrar("x", "corta")).toThrow();
  });
});
