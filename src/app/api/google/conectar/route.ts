import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { googleConfigurado, urlAutorizacion, urlRetorno } from "@/lib/google/oauth";
import { COOKIE_ESTADO_GOOGLE, origenDe, usuarioActual } from "@/lib/google/sesion";
import { destinoSeguro } from "@/lib/sesion";

/** Lleva al analista a Google para que autorice enviar correos y crear reuniones. */
export async function GET(request: Request) {
  const usuario = await usuarioActual();
  if (!usuario) return NextResponse.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });
  if (!googleConfigurado()) {
    return NextResponse.json({ error: "Falta configurar GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET y MAPEO_CIFRADO_TOKENS." }, { status: 503 });
  }

  const desde = destinoSeguro(new URL(request.url).searchParams.get("desde"));
  const estado = randomBytes(24).toString("base64url");
  (await cookies()).set(COOKIE_ESTADO_GOOGLE, JSON.stringify({ estado, desde }), {
    httpOnly: true,
    sameSite: "lax",
    secure: request.url.startsWith("https://"),
    path: "/api/google",
    maxAge: 10 * 60,
  });
  return NextResponse.redirect(urlAutorizacion(estado, urlRetorno(origenDe(request))));
}
