import { cookies } from "next/headers";
import { COOKIE_SESION, verificarToken } from "@/lib/sesion";

export const COOKIE_ESTADO_GOOGLE = "mapeo_google_estado";

/** Usuario de Mapeo de la petición actual (la sesión la exige el proxy). */
export async function usuarioActual() {
  return (await verificarToken((await cookies()).get(COOKIE_SESION)?.value)) ?? null;
}

/** Origen público de la petición, para armar URL de retorno y enlaces. */
export function origenDe(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
