import { cookies } from "next/headers";
import { COOKIE_SESION, verificarToken } from "./sesion";

/** Usuario de Mapeo de la petición actual, o null. */
export async function usuarioActual() {
  return (await verificarToken((await cookies()).get(COOKIE_SESION)?.value)) ?? null;
}

/**
 * Las server actions son endpoints POST: cada una revisa la sesión por su cuenta, sin
 * depender solo del proxy (defensa en profundidad).
 */
export async function exigirSesion() {
  const u = await usuarioActual();
  if (!u) throw new Error("Inicia sesión para usar Mapeo.");
  return u;
}
