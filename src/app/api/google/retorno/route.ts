import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { db, schema } from "@/db";
import { guardarConexion, urlRetorno } from "@/lib/google/oauth";
import { COOKIE_ESTADO_GOOGLE, origenDe, usuarioActual } from "@/lib/google/sesion";
import { destinoSeguro } from "@/lib/sesion";

/** Google vuelve aquí con el código: se valida el estado, se cambian tokens y se guardan cifrados. */
export async function GET(request: Request) {
  const usuario = await usuarioActual();
  if (!usuario) return NextResponse.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });

  const url = new URL(request.url);
  const almacen = await cookies();
  let guardado: { estado?: string; desde?: string } = {};
  try {
    guardado = JSON.parse(almacen.get(COOKIE_ESTADO_GOOGLE)?.value ?? "{}");
  } catch {}
  almacen.delete({ name: COOKIE_ESTADO_GOOGLE, path: "/api/google" });

  const destino = new URL(destinoSeguro(guardado.desde), url);
  const volver = (resultado: string) => {
    destino.searchParams.set("google", resultado);
    return NextResponse.redirect(destino);
  };

  const estado = url.searchParams.get("state");
  const codigo = url.searchParams.get("code");
  if (url.searchParams.get("error")) return volver("cancelado");
  if (!estado || !guardado.estado || estado !== guardado.estado || !codigo) return volver("error");

  try {
    const correo = await guardarConexion(usuario, codigo, urlRetorno(origenDe(request)));
    await db.insert(schema.auditoria).values({
      usuarioCorreo: usuario,
      accion: "conectar_google",
      entidad: "conexion_google",
      detalle: { correo },
    });
  } catch (err) {
    console.error("OAuth Google:", err);
    return volver("error");
  }
  return volver("conectado");
}
