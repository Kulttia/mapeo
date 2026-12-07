import { describe, expect, it } from "vitest";
import { crearIcs } from "./calendario";

describe("recordatorio .ics", () => {
  it("arma un evento válido con la hora en UTC, el enlace y una alarma", () => {
    const ics = crearIcs({
      titulo: "Seguir la entrevista con Map",
      descripcion: "Conciliación bancaria; vuelve al mismo enlace",
      inicio: new Date("2026-12-08T15:00:00-05:00"),
      minutos: 45,
      url: "https://mapeo-comfama.vercel.app/entrevista/abc",
      uid: "e1",
    });
    expect(ics).toContain("DTSTART:20261208T200000Z");
    expect(ics).toContain("DTEND:20261208T204500Z");
    expect(ics).toContain("DESCRIPTION:Conciliación bancaria\\; vuelve al mismo enlace\\nhttps://mapeo-comfama.vercel.app/entrevista/abc");
    expect(ics).toContain("BEGIN:VALARM");
    expect(ics.split("\r\n")[0]).toBe("BEGIN:VCALENDAR");
  });
});
