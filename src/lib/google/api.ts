import { armarCorreo, armarEvento } from "./mensajes";
import { tokenAcceso } from "./oauth";

async function errorGoogle(r: Response, que: string) {
  const detalle = (await r.json().catch(() => ({}))) as { error?: { message?: string } };
  console.error(`Google ${que}`, r.status, detalle.error?.message);
  return new Error(`Google no pudo ${que} (${r.status}${detalle.error?.message ? `: ${detalle.error.message}` : ""}).`);
}

/** Envía un correo de texto desde la cuenta de Gmail que conectó el usuario. */
export async function enviarCorreo(usuario: string, e: { para: string; asunto: string; cuerpo: string }) {
  const { token, correo } = await tokenAcceso(usuario);
  const r = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: armarCorreo({ de: correo, ...e }) }),
    signal: AbortSignal.timeout(20_000),
  });
  if (!r.ok) throw await errorGoogle(r, "enviar el correo");
  return (await r.json()) as { id: string };
}

/** Crea el evento con enlace de Meet en el calendario principal y envía las invitaciones. */
export async function crearReunion(usuario: string, e: Parameters<typeof armarEvento>[0]) {
  const { token } = await tokenAcceso(usuario);
  const r = await fetch(
    "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1&sendUpdates=all",
    {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify(armarEvento(e)),
      signal: AbortSignal.timeout(20_000),
    },
  );
  if (!r.ok) throw await errorGoogle(r, "crear la reunión");
  const ev = (await r.json()) as { id: string; htmlLink: string; hangoutLink?: string };
  return { id: ev.id, enlaceEvento: ev.htmlLink, enlaceMeet: ev.hangoutLink ?? null };
}
