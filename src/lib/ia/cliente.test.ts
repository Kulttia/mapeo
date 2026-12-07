import { describe, expect, it } from "vitest";
import { esRespuestaCortada } from "./cliente";

describe("esRespuestaCortada", () => {
  it("reconoce un JSON que quedó a medias", () => {
    expect(esRespuestaCortada(new Error("Failed to parse structured output as JSON: Unterminated string in JSON at position 14049"))).toBe(true);
    expect(esRespuestaCortada(new Error("La respuesta se cortó por longitud; quedó incompleta."))).toBe(true);
    expect(esRespuestaCortada(new SyntaxError("Unexpected end of JSON input"))).toBe(true);
  });

  it("no confunde otros errores", () => {
    expect(esRespuestaCortada(new Error("401 invalid x-api-key"))).toBe(false);
    expect(esRespuestaCortada(new Error("El modelo declinó la solicitud."))).toBe(false);
  });
});
