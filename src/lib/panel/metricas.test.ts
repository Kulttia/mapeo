import { describe, expect, it } from "vitest";
import { agruparPorDia, diaBogota, diasDelMes, duracion, minutosPorDia, horas, mesValido, minutosDeConversacion, otroMes, porcentaje, rangoDelMes, semanasDelMes } from "./metricas";

describe("minutosDeConversacion", () => {
  it("suma los tramos entre mensajes", () => {
    expect(minutosDeConversacion(["2026-12-07T15:00:00Z", "2026-12-07T15:05:00Z", "2026-12-07T15:12:00Z"])).toBe(12);
  });
  it("no cuenta las pausas largas", () => {
    expect(minutosDeConversacion(["2026-12-07T15:00:00Z", "2026-12-07T15:10:00Z", "2026-12-08T14:00:00Z", "2026-12-08T14:06:00Z"])).toBe(16);
  });
  it("da cero sin conversación", () => {
    expect(minutosDeConversacion([])).toBe(0);
    expect(minutosDeConversacion(["2026-12-07T15:00:00Z"])).toBe(0);
  });
});

describe("porcentaje y horas", () => {
  it("redondea y evita dividir por cero", () => {
    expect(porcentaje(1, 3)).toBe(33);
    expect(porcentaje(0, 0)).toBe(0);
    expect(horas(90)).toBe(1.5);
    expect(duracion(45)).toBe("45 min");
    expect(duracion(90)).toBe("1,5 h");
  });
});

describe("fechas de Colombia", () => {
  it("el día se cuenta en hora de Bogotá", () => {
    expect(diaBogota(new Date("2026-12-08T03:00:00Z"))).toBe("2026-12-07");
  });
  it("valida el mes de la URL", () => {
    expect(mesValido("2026-03")).toEqual({ anio: 2026, mes: 3 });
    expect(mesValido("2026-13", new Date("2026-12-07T15:00:00Z"))).toEqual({ anio: 2026, mes: 12 });
    expect(mesValido("x", new Date("2026-01-01T03:00:00Z"))).toEqual({ anio: 2025, mes: 12 });
  });
  it("mueve de mes cruzando el año", () => {
    expect(otroMes(2026, 12, 1)).toBe("2027-01");
    expect(otroMes(2026, 1, -1)).toBe("2025-12");
  });
  it("el rango del mes empieza a medianoche en Colombia", () => {
    const { desde, hasta } = rangoDelMes(2026, 12);
    expect(desde.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(hasta.toISOString()).toBe("2027-01-01T05:00:00.000Z");
  });
});

describe("semanasDelMes", () => {
  it("arma semanas de lunes a domingo", () => {
    const s = semanasDelMes(2026, 12); // 1 de diciembre de 2026 es martes
    expect(s[0]).toEqual([null, "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05", "2026-12-06"]);
    expect(s.flat().filter(Boolean)).toHaveLength(31);
    expect(s.every((w) => w.length === 7)).toBe(true);
  });
});

describe("agruparPorDia", () => {
  it("agrupa por día de Colombia y ordena por hora", () => {
    const m = agruparPorDia([
      { tipo: "sesion", en: new Date("2026-12-07T20:00:00Z"), titulo: "b", area: "FIN" },
      { tipo: "entrevista", en: new Date("2026-12-07T14:00:00Z"), titulo: "a", area: "FIN" },
      { tipo: "reunion", en: new Date("2026-12-08T02:00:00Z"), titulo: "c", area: "FIN" },
    ]);
    expect(m.get("2026-12-07")?.map((e) => e.titulo)).toEqual(["a", "b", "c"]);
  });
});

describe("serie diaria", () => {
  it("lista todos los días del mes", () => {
    expect(diasDelMes(2027, 2)).toHaveLength(28);
    expect(diasDelMes(2026, 12)[30]).toBe("2026-12-31");
  });
  it("reparte la conversación por día de Colombia", () => {
    const m = minutosPorDia(["2026-12-07T15:00:00Z", "2026-12-07T15:10:00Z", "2026-12-08T03:00:00Z", "2026-12-08T03:04:00Z", "2026-12-08T15:00:00Z"]);
    expect(m.get("2026-12-07")).toBe(14);
    expect(m.get("2026-12-08")).toBe(0);
  });
});
