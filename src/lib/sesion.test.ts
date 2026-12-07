import { describe, expect, it } from "vitest";
import { crearToken, credencialesValidas, destinoSeguro, secretoSesion, verificarToken } from "./sesion";

describe("sesión del piloto", () => {
  it("acepta prueba/prueba por defecto y rechaza otras", () => {
    expect(credencialesValidas("prueba", "prueba")).toBe(true);
    expect(credencialesValidas(" Prueba ", "prueba")).toBe(true);
    expect(credencialesValidas("prueba", "Prueba")).toBe(false);
    expect(credencialesValidas("otro", "prueba")).toBe(false);
  });

  it("valida el token firmado y detecta cambios y vencimiento", async () => {
    const token = await crearToken("prueba");
    expect(await verificarToken(token)).toBe("prueba");
    expect(await verificarToken(token.replace("prueba", "admin"))).toBeNull();
    // Cambia el último carácter de la firma por otro distinto (si ya era "0", el token no cambiaría).
    const otro = token.endsWith("0") ? "1" : "0";
    expect(await verificarToken(token.slice(0, -1) + otro)).toBeNull();
    expect(await verificarToken(token, Date.now() + 9 * 60 * 60 * 1000)).toBeNull();
    expect(await verificarToken(undefined)).toBeNull();
  });

  it("solo redirige a rutas internas", () => {
    expect(destinoSeguro("/procesos/P-FIN-01")).toBe("/procesos/P-FIN-01");
    expect(destinoSeguro("//evil.com")).toBe("/");
    expect(destinoSeguro("https://evil.com")).toBe("/");
    expect(destinoSeguro(undefined)).toBe("/");
  });

  it("no se deja engañar con tabs, saltos de línea ni barras invertidas", () => {
    expect(destinoSeguro("/\t/evil.example")).toBe("/");
    expect(destinoSeguro("/\n/evil.example")).toBe("/");
    expect(destinoSeguro("/\\evil.example")).toBe("/");
    expect(destinoSeguro("/areas/FIN?x=1#y")).toBe("/areas/FIN?x=1#y");
  });

  it("en Vercel nunca usa el secreto de desarrollo", () => {
    expect(secretoSesion({ VERCEL: "1" })).toBeNull();
    expect(secretoSesion({ VERCEL: "1", MAPEO_CLAVE_PILOTO: "clave" })).toBe("clave");
    expect(secretoSesion({ VERCEL: "1", MAPEO_SECRETO_SESION: "s", MAPEO_CLAVE_PILOTO: "clave" })).toBe("s");
    expect(secretoSesion({})).toBe("mapeo-desarrollo-local");
  });
});
