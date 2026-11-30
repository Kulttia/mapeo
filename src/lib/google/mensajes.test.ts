import { describe, expect, it } from "vitest";
import { armarCorreo, armarEvento, correoValido, enlaceWhatsapp, fechaBogota, normalizarCelular, plantillaConvocatoria } from "./mensajes";

describe("normalizarCelular", () => {
  it("lleva celulares colombianos a 57XXXXXXXXXX", () => {
    expect(normalizarCelular("300 123 4567")).toBe("573001234567");
    expect(normalizarCelular("+57 (300) 123-4567")).toBe("573001234567");
    expect(normalizarCelular("0573001234567")).toBe("573001234567");
    expect(normalizarCelular("00573001234567")).toBe("573001234567");
    expect(normalizarCelular("573001234567")).toBe("573001234567");
  });

  it("rechaza fijos, números cortos y vacíos", () => {
    expect(normalizarCelular("604 444 1234")).toBeNull();
    expect(normalizarCelular("30012345")).toBeNull();
    expect(normalizarCelular("")).toBeNull();
    expect(normalizarCelular(null)).toBeNull();
  });
});

describe("enlaceWhatsapp", () => {
  it("codifica el mensaje con tildes y el enlace", () => {
    const url = enlaceWhatsapp("573001234567", "Hola, ¿conversamos? https://x.co/entrevista/abc");
    expect(url.startsWith("https://wa.me/573001234567?text=")).toBe(true);
    expect(decodeURIComponent(url.split("text=")[1])).toBe("Hola, ¿conversamos? https://x.co/entrevista/abc");
  });
});

describe("armarCorreo", () => {
  const decodificar = (raw: string) => Buffer.from(raw, "base64url").toString("utf8");

  it("arma un correo UTF-8 con asunto codificado y cuerpo en base64", () => {
    const mime = decodificar(armarCorreo({ de: "a@b.co", para: "c@d.co", asunto: "Conversación", cuerpo: "Línea 1\nLínea 2" }));
    expect(mime).toContain("To: c@d.co");
    expect(mime).toContain("Subject: =?UTF-8?B?");
    const cuerpo = mime.split("\r\n\r\n")[1];
    expect(Buffer.from(cuerpo, "base64").toString("utf8")).toBe("Línea 1\r\nLínea 2");
  });

  it("no deja inyectar encabezados por el asunto ni enviar a correos inválidos", () => {
    expect(() => armarCorreo({ de: "a@b.co", para: "c@d.co", asunto: "Hola\r\nBcc: x@y.co", cuerpo: "x" })).toThrow();
    expect(() => armarCorreo({ de: "a@b.co", para: "c@d.co, e@f.co", asunto: "Hola", cuerpo: "x" })).toThrow();
  });
});

describe("armarEvento", () => {
  const base = { titulo: "Seguimiento", descripcion: "Pendientes", inicio: fechaBogota("2026-12-02", "09:00"), minutos: 60, idSolicitud: "r1" };

  it("pide Meet, usa la zona de Bogotá y quita invitados repetidos", () => {
    const ev = armarEvento({ ...base, invitados: ["A@b.co", "a@b.co ", "c@d.co"] });
    expect(ev.start).toEqual({ dateTime: "2026-12-02T14:00:00.000Z", timeZone: "America/Bogota" });
    expect(ev.end.dateTime).toBe("2026-12-02T15:00:00.000Z");
    expect(ev.attendees).toEqual([{ email: "a@b.co" }, { email: "c@d.co" }]);
    expect(ev.conferenceData.createRequest.conferenceSolutionKey.type).toBe("hangoutsMeet");
  });

  it("rechaza sin invitados, con correos inválidos o duración fuera de rango", () => {
    expect(() => armarEvento({ ...base, invitados: [] })).toThrow();
    expect(() => armarEvento({ ...base, invitados: ["no-es-correo"] })).toThrow();
    expect(() => armarEvento({ ...base, minutos: 5, invitados: ["a@b.co"] })).toThrow();
  });
});

describe("plantilla y validaciones", () => {
  it("la plantilla lleva el enlace y saluda por el primer nombre", () => {
    const p = plantillaConvocatoria({ nombre: "Persona de prueba", cargo: "Tesorero", proceso: "Conciliación bancaria", enlace: "https://x.co/entrevista/abc" });
    expect(p.cuerpo).toContain("https://x.co/entrevista/abc");
    expect(p.cuerpo.startsWith("Hola, Persona:")).toBe(true);
  });

  it("valida correos y fechas", () => {
    expect(correoValido("a@b.co")).toBe(true);
    expect(correoValido("a@b")).toBe(false);
    expect(() => fechaBogota("2026-12-02", "9am")).toThrow();
  });
});
