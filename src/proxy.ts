import { NextResponse, type NextRequest } from "next/server";
import { COOKIE_SESION, verificarToken } from "@/lib/sesion";

/** Toda la plataforma pide iniciar sesión, salvo el ingreso, las entrevistas por enlace y los archivos estáticos. */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  // Entrevistas de Map y su voz: públicas. La página, sus acciones y /api/voz validan el token del enlace.
  if (pathname.startsWith("/entrevista/") || pathname === "/api/voz") return NextResponse.next();

  const usuario = await verificarToken(request.cookies.get(COOKIE_SESION)?.value);

  if (pathname === "/ingresar") {
    return usuario ? NextResponse.redirect(new URL("/", request.url)) : NextResponse.next();
  }
  if (usuario) return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Inicia sesión para usar Mapeo." }, { status: 401 });
  }
  const destino = new URL("/ingresar", request.url);
  if (pathname !== "/") destino.searchParams.set("desde", pathname + search);
  return NextResponse.redirect(destino);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|brand/|fonts/|favicon.ico|icon.png|.*\\.(?:svg|png|jpg|jpeg|webp|ttf|woff2?)$).*)"],
};
