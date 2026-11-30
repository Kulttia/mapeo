import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

/**
 * Cifrado de los tokens de Google con AES-256-GCM. La llave sale de MAPEO_CIFRADO_TOKENS
 * (cualquier texto largo y aleatorio; se deriva a 32 bytes con SHA-256).
 * Formato: v1.<iv>.<etiqueta>.<datos>, en base64url.
 */

function llave(secreto = process.env.MAPEO_CIFRADO_TOKENS) {
  if (!secreto || secreto.length < 32) throw new Error("Falta MAPEO_CIFRADO_TOKENS (mínimo 32 caracteres).");
  return createHash("sha256").update(secreto).digest();
}

export function cifrar(texto: string, secreto?: string) {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", llave(secreto), iv);
  const datos = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64url"), c.getAuthTag().toString("base64url"), datos.toString("base64url")].join(".");
}

export function descifrar(cifrado: string, secreto?: string) {
  const [version, iv, etiqueta, datos] = cifrado.split(".");
  if (version !== "v1" || !iv || !etiqueta || !datos) throw new Error("Token cifrado con formato desconocido.");
  const d = createDecipheriv("aes-256-gcm", llave(secreto), Buffer.from(iv, "base64url"));
  d.setAuthTag(Buffer.from(etiqueta, "base64url"));
  return Buffer.concat([d.update(Buffer.from(datos, "base64url")), d.final()]).toString("utf8");
}
