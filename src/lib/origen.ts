import { headers } from "next/headers";

/** Origen público de la petición actual (para enlaces de entrevista y retorno de OAuth). */
export async function origenActual() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
