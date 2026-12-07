import { describe, expect, it } from "vitest";
import type { MensajeEntrevista } from "@/db/schema";
import { armarSegmentos, crearToken, LIMITES, pantallaEntrevista, primerMensaje, revisarRespuesta, soloLaPregunta, tokenValido } from "./reglas";

const m = (rol: "map" | "persona", texto: string, en: string, cierre?: boolean): MensajeEntrevista => ({ rol, texto, en, cierre });

describe("token", () => {
  it("es único y pasa la validación", () => {
    const a = crearToken();
    expect(tokenValido(a)).toBe(true);
    expect(crearToken()).not.toBe(a);
  });

  it("rechaza tokens mal formados", () => {
    expect(tokenValido("corto")).toBe(false);
    expect(tokenValido("../".repeat(11))).toBe(false);
  });
});

describe("pantallaEntrevista", () => {
  it("sin consentimiento muestra la bienvenida", () => {
    expect(pantallaEntrevista({ estado: "convocada", consentido: false, mensajes: [] })).toBe("bienvenida");
  });

  it("retoma la conversación si ya había mensajes", () => {
    const mensajes = [m("map", "Hola", "2026-11-30T10:00:00Z"), m("persona", "Hola", "2026-11-30T10:01:00Z")];
    expect(pantallaEntrevista({ estado: "en_curso", consentido: true, mensajes })).toBe("conversacion");
  });

  it("pide confirmar cuando Map cerró con el resumen", () => {
    const mensajes = [m("map", "Resumen…", "2026-11-30T10:00:00Z", true)];
    expect(pantallaEntrevista({ estado: "en_curso", consentido: true, mensajes })).toBe("confirmar");
  });

  it("completada y vencida mandan sobre todo", () => {
    expect(pantallaEntrevista({ estado: "completada", consentido: true, mensajes: [] })).toBe("completada");
    expect(pantallaEntrevista({ estado: "vencida", consentido: false, mensajes: [] })).toBe("vencida");
  });
});

describe("revisarRespuesta", () => {
  it("limpia espacios", () => {
    expect(revisarRespuesta("  hago conciliaciones  ", 3)).toEqual({ texto: "hago conciliaciones" });
  });

  it("rechaza vacío, muy largo y exceso de mensajes", () => {
    expect(revisarRespuesta("   ", 0)).toHaveProperty("error");
    expect(revisarRespuesta("a".repeat(LIMITES.caracteres + 1), 0)).toHaveProperty("error");
    expect(revisarRespuesta("hola", LIMITES.mensajes)).toHaveProperty("error");
  });
});

describe("primerMensaje", () => {
  it("se presenta como Map y hace la primera pregunta del guion", () => {
    const t = primerMensaje({ proposito: "Quiero entender tu trabajo.", preguntas: [{ pregunta: "¿Cómo empieza tu día?" }] });
    expect(t).toMatch(/^Hola, soy Map\./);
    expect(t).toContain("¿Cómo empieza tu día?");
  });
});

describe("armarSegmentos", () => {
  it("usa el cargo como hablante, nunca el nombre, y cuenta segundos desde el inicio", () => {
    const s = armarSegmentos(
      [
        m("map", "Hola, soy Map.", "2026-11-30T10:00:00Z"),
        m("persona", "Recibo las facturas.", "2026-11-30T10:00:45Z"),
        m("map", "¿De dónde llegan?", "2026-11-30T10:01:00Z"),
      ],
      "Analista de cuentas por pagar",
    );
    expect(s.map((x) => x.hablante)).toEqual(["Map", "Analista de cuentas por pagar", "Map"]);
    expect(s.map((x) => [x.orden, x.inicio, x.fin])).toEqual([
      [1, 0, 45],
      [2, 45, 60],
      [3, 60, 60],
    ]);
  });

  it("sin mensajes no hay segmentos", () => {
    expect(armarSegmentos([], "Tesorero")).toEqual([]);
  });
});

describe("vigencia del enlace", () => {
  const creado = new Date("2026-11-01T00:00:00Z");
  it("vence a los días configurados, salvo si ya se completó", () => {
    const base = { estado: "en_curso" as const, consentido: true, mensajes: [], creadoEn: creado };
    expect(pantallaEntrevista({ ...base, ahora: creado.getTime() + (LIMITES.diasVigencia - 1) * 86_400_000 })).toBe("conversacion");
    expect(pantallaEntrevista({ ...base, ahora: creado.getTime() + (LIMITES.diasVigencia + 1) * 86_400_000 })).toBe("vencida");
    expect(pantallaEntrevista({ ...base, estado: "completada", ahora: Date.UTC(2030, 0, 1) })).toBe("completada");
  });
});

describe("pausa", () => {
  it("si el último mensaje es la pausa, al volver se ve la pantalla de pausa", () => {
    const mensajes = [m("map", "¿Cómo empieza tu día?", "2026-11-30T10:00:00Z"), { ...m("map", "Listo, dejamos aquí.", "2026-11-30T10:05:00Z"), pausa: true }];
    expect(pantallaEntrevista({ estado: "en_curso", consentido: true, mensajes })).toBe("pausada");
  });
});

describe("soloLaPregunta", () => {
  it("quita el comentario previo y deja la pregunta", () => {
    expect(soloLaPregunta("Gracias, ya veo la captura. ¿Quién deja esas partidas pendientes?")).toBe("¿Quién deja esas partidas pendientes?");
  });
  it("conserva la frase que introduce la pregunta cuando va en la misma oración", () => {
    expect(soloLaPregunta("Entiendo. Y cuando llega la factura, ¿quién la revisa?")).toBe("Y cuando llega la factura, ¿quién la revisa?");
  });
  it("deja igual un texto sin pregunta", () => {
    expect(soloLaPregunta("Cuéntame más sobre eso.")).toBe("Cuéntame más sobre eso.");
  });
});
