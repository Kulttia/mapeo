import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { cifrar, descifrar } from "./cifrado";

/**
 * OAuth de Google con la cuenta del analista. Permisos mínimos: enviar correo (no leerlo),
 * crear eventos de calendario y saber qué correo se conectó.
 */
export const PERMISOS_GOOGLE = [
  "openid",
  "email",
  "https://www.googleapis.com/auth/gmail.send",
  "https://www.googleapis.com/auth/calendar.events",
];

const { conexionGoogle } = schema;

export function googleConfigurado() {
  return Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.MAPEO_CIFRADO_TOKENS);
}

function credenciales() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secreto = process.env.GOOGLE_CLIENT_SECRET;
  if (!id || !secreto) throw new Error("Falta GOOGLE_CLIENT_ID o GOOGLE_CLIENT_SECRET.");
  return { id, secreto };
}

export function urlRetorno(origen: string) {
  return `${(process.env.MAPEO_URL_PUBLICA || origen).replace(/\/+$/, "")}/api/google/retorno`;
}

export function urlAutorizacion(estado: string, retorno: string) {
  const p = new URLSearchParams({
    client_id: credenciales().id,
    redirect_uri: retorno,
    response_type: "code",
    scope: PERMISOS_GOOGLE.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state: estado,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

type RespuestaToken = { access_token: string; expires_in: number; refresh_token?: string; scope: string; id_token?: string };

async function pedirToken(cuerpo: Record<string, string>): Promise<RespuestaToken> {
  const { id, secreto } = credenciales();
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ ...cuerpo, client_id: id, client_secret: secreto }),
    signal: AbortSignal.timeout(15_000),
  });
  if (!r.ok) {
    const detalle = (await r.json().catch(() => ({}))) as { error?: string };
    throw new Error(`Google rechazó la autorización (${detalle.error ?? r.status}).`);
  }
  return r.json();
}

/** Correo de la cuenta, leído del id_token que Google acaba de entregar por canal directo. */
function correoDelIdToken(idToken: string | undefined) {
  const carga = idToken?.split(".")[1];
  if (!carga) throw new Error("Google no devolvió la identidad de la cuenta.");
  const { email } = JSON.parse(Buffer.from(carga, "base64url").toString("utf8")) as { email?: string };
  if (!email) throw new Error("Google no devolvió el correo de la cuenta.");
  return email;
}

/** Cambia el código de autorización por tokens y guarda la conexión (cifrada) del usuario. */
export async function guardarConexion(usuario: string, codigo: string, retorno: string) {
  const t = await pedirToken({ code: codigo, grant_type: "authorization_code", redirect_uri: retorno });
  const faltan = PERMISOS_GOOGLE.filter((p) => p.startsWith("https://") && !t.scope.split(" ").includes(p));
  if (faltan.length) throw new Error("No se dieron todos los permisos. Vuelve a conectar y marca enviar correo y crear eventos.");
  if (!t.refresh_token) throw new Error("Google no entregó acceso permanente. Quita Mapeo de tu cuenta de Google y conecta de nuevo.");

  const valores = {
    usuario,
    correo: correoDelIdToken(t.id_token),
    refreshCifrado: cifrar(t.refresh_token),
    accessCifrado: cifrar(t.access_token),
    accessVence: new Date(Date.now() + (t.expires_in - 60) * 1000),
    permisos: t.scope,
  };
  await db.insert(conexionGoogle).values(valores).onConflictDoUpdate({ target: conexionGoogle.usuario, set: valores });
  return valores.correo;
}

export async function conexionDe(usuario: string) {
  const [c] = await db.select().from(conexionGoogle).where(eq(conexionGoogle.usuario, usuario));
  return c ?? null;
}

/** Token de acceso vigente del usuario; lo renueva si venció. */
export async function tokenAcceso(usuario: string) {
  const c = await conexionDe(usuario);
  if (!c) throw new Error("Conecta tu cuenta de Google primero.");
  if (c.accessCifrado && c.accessVence && c.accessVence.getTime() > Date.now()) return { token: descifrar(c.accessCifrado), correo: c.correo };

  const t = await pedirToken({ refresh_token: descifrar(c.refreshCifrado), grant_type: "refresh_token" });
  await db
    .update(conexionGoogle)
    .set({ accessCifrado: cifrar(t.access_token), accessVence: new Date(Date.now() + (t.expires_in - 60) * 1000) })
    .where(eq(conexionGoogle.id, c.id));
  return { token: t.access_token, correo: c.correo };
}

/** Desconecta: revoca el permiso en Google y borra los tokens guardados. */
export async function desconectar(usuario: string) {
  const c = await conexionDe(usuario);
  if (!c) return;
  try {
    await fetch("https://oauth2.googleapis.com/revoke", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ token: descifrar(c.refreshCifrado) }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (err) {
    console.error("Revocar Google:", err);
  }
  await db.delete(conexionGoogle).where(eq(conexionGoogle.id, c.id));
}
