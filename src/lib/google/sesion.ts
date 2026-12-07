export { usuarioActual } from "@/lib/autorizacion";

export const COOKIE_ESTADO_GOOGLE = "mapeo_google_estado";

/** Origen público de la petición, para armar URL de retorno y enlaces. */
export function origenDe(request: Request) {
  const url = new URL(request.url);
  const host = request.headers.get("x-forwarded-host") ?? url.host;
  const proto = request.headers.get("x-forwarded-proto") ?? url.protocol.replace(":", "");
  return `${proto}://${host}`;
}
