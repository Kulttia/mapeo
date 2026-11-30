/** Piezas puras de la convocatoria (sin red), para poder probarlas solas. */

/**
 * Normaliza un celular colombiano a 57XXXXXXXXXX (formato de wa.me). Acepta espacios,
 * guiones, paréntesis, +57, 0057 y 057. Devuelve null si no es un celular de Colombia.
 */
export function normalizarCelular(telefono: string | null | undefined) {
  let d = (telefono ?? "").replace(/\D/g, "");
  if (d.startsWith("0057")) d = d.slice(4);
  else if (d.startsWith("057")) d = d.slice(3);
  else if (d.startsWith("57") && d.length === 12) d = d.slice(2);
  return /^3\d{9}$/.test(d) ? `57${d}` : null;
}

export function enlaceWhatsapp(celular: string, mensaje: string) {
  return `https://wa.me/${celular}?text=${encodeURIComponent(mensaje)}`;
}

export function correoValido(correo: string | null | undefined) {
  return typeof correo === "string" && /^[^\s@<>",;]+@[^\s@<>",;]+\.[^\s@<>",;]+$/.test(correo.trim());
}

/** Encabezado con tildes según RFC 2047. */
function encabezado(texto: string) {
  return /^[\x20-\x7e]*$/.test(texto) ? texto : `=?UTF-8?B?${Buffer.from(texto, "utf8").toString("base64")}?=`;
}

/** Correo de texto plano en UTF-8, listo para Gmail (campo raw, base64url). */
export function armarCorreo(e: { de: string; para: string; asunto: string; cuerpo: string }) {
  if (!correoValido(e.para)) throw new Error("El correo del destinatario no es válido.");
  if (/[\r\n]/.test(e.asunto)) throw new Error("El asunto no puede tener saltos de línea.");
  const mime = [
    `From: ${e.de}`,
    `To: ${e.para.trim()}`,
    `Subject: ${encabezado(e.asunto)}`,
    "MIME-Version: 1.0",
    'Content-Type: text/plain; charset="UTF-8"',
    "Content-Transfer-Encoding: base64",
    "",
    Buffer.from(e.cuerpo.replace(/\r?\n/g, "\r\n"), "utf8").toString("base64"),
  ].join("\r\n");
  return Buffer.from(mime, "utf8").toString("base64url");
}

/** Fecha local de Bogotá (AAAA-MM-DD y HH:MM) a ISO con -05:00 (Colombia no tiene horario de verano). */
export function fechaBogota(fecha: string, hora: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || !/^\d{2}:\d{2}$/.test(hora)) throw new Error("Fecha u hora inválida.");
  return new Date(`${fecha}T${hora}:00-05:00`);
}

/** Cuerpo del evento de Google Calendar con enlace de Meet. */
export function armarEvento(e: { titulo: string; descripcion: string; inicio: Date; minutos: number; invitados: string[]; idSolicitud: string }) {
  const invitados = [...new Set(e.invitados.map((c) => c.trim().toLowerCase()))];
  if (!invitados.length) throw new Error("Agrega al menos un invitado.");
  const malos = invitados.filter((c) => !correoValido(c));
  if (malos.length) throw new Error(`Correos inválidos: ${malos.join(", ")}`);
  if (!(e.minutos >= 15 && e.minutos <= 480)) throw new Error("La duración debe estar entre 15 minutos y 8 horas.");
  const fin = new Date(e.inicio.getTime() + e.minutos * 60_000);
  return {
    summary: e.titulo,
    description: e.descripcion,
    start: { dateTime: e.inicio.toISOString(), timeZone: "America/Bogota" },
    end: { dateTime: fin.toISOString(), timeZone: "America/Bogota" },
    attendees: invitados.map((email) => ({ email })),
    conferenceData: { createRequest: { requestId: e.idSolicitud, conferenceSolutionKey: { type: "hangoutsMeet" } } },
  };
}

/** Mensaje por defecto de la convocatoria; el analista lo edita antes de enviar. */
export function plantillaConvocatoria(e: { nombre: string; cargo: string; proceso: string; enlace: string }) {
  const primerNombre = e.nombre.trim().split(/\s+/)[0] ?? "";
  return {
    asunto: `Conversemos sobre tu trabajo en ${e.proceso}`,
    cuerpo: [
      `Hola, ${primerNombre}:`,
      "",
      `En Excelencia Operativa estamos documentando cómo se hace el proceso de ${e.proceso}, y tu experiencia como ${e.cargo} es clave.`,
      "",
      "Te invitamos a una conversación con Map, nuestro entrevistador. Puedes hablarle o escribirle, a tu ritmo. Toma entre 45 y 60 minutos y puedes pausar y volver cuando quieras.",
      "",
      `Entra aquí: ${e.enlace}`,
      "",
      "El enlace es personal; por favor no lo compartas.",
      "",
      "Gracias por tu tiempo.",
    ].join("\n"),
  };
}
