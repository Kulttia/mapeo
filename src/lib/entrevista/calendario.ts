/**
 * Recordatorio para retomar la entrevista como archivo de calendario (.ics): lo descarga la
 * persona y lo abre en su propio calendario. Mapeo no toca la cuenta de nadie.
 */

function fechaIcs(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Escapa texto según RFC 5545 (barras, comas, punto y coma y saltos de línea). */
function textoIcs(s: string) {
  return s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
}

export function crearIcs(e: { titulo: string; descripcion: string; inicio: Date; minutos: number; url: string; uid: string }) {
  const fin = new Date(e.inicio.getTime() + e.minutos * 60_000);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Comfama//Mapeo//ES",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${e.uid}@mapeo`,
    `DTSTAMP:${fechaIcs(new Date())}`,
    `DTSTART:${fechaIcs(e.inicio)}`,
    `DTEND:${fechaIcs(fin)}`,
    `SUMMARY:${textoIcs(e.titulo)}`,
    `DESCRIPTION:${textoIcs(`${e.descripcion}\n${e.url}`)}`,
    `URL:${e.url}`,
    "BEGIN:VALARM",
    "TRIGGER:-PT10M",
    "ACTION:DISPLAY",
    `DESCRIPTION:${textoIcs(e.titulo)}`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
