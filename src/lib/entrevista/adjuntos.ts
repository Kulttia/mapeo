import JSZip from "jszip";
import { extraerTexto } from "../documentos/extraer";
import { leerEntradaZip } from "../transcripcion/docx";

/**
 * Archivos que la persona entrevistada adjunta (Excel, fotos, pantallazos, PDF, Word).
 * Se guardan en la base (piloto) y se lee su texto para que Map pregunte sobre ellos.
 */

export const LIMITES_ADJUNTO = {
  bytes: 4 * 1024 * 1024,
  porEntrevista: 8,
  /** Texto que se guarda y se le pasa a Map por archivo. */
  caracteres: 12000,
} as const;

import { ACEPTADOS, DOCUMENTOS, IMAGENES } from "./tipos-adjunto";

export { ACEPTADOS, IMAGENES };

export function extensionDe(nombre: string) {
  return nombre.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
}

export function tipoAdjunto(nombre: string): "imagen" | "documento" | null {
  const ext = extensionDe(nombre);
  if (Object.hasOwn(IMAGENES, ext)) return "imagen";
  if ((DOCUMENTOS as readonly string[]).includes(ext)) return "documento";
  return null;
}

/** Nombre seguro para mostrar y descargar: sin rutas ni caracteres raros, máximo 120. */
export function nombreSeguro(nombre: string) {
  const base = nombre.split(/[\\/]/).pop() ?? "archivo";
  return base.replace(/[^\p{L}\p{N} ._()-]/gu, "_").slice(-120) || "archivo";
}

export function revisarAdjunto(nombre: string, bytes: number, yaSubidos: number): string | null {
  if (!tipoAdjunto(nombre)) return "Ese tipo de archivo no se puede subir. Sube una foto, un PDF, un Word, un Excel o un texto.";
  if (bytes <= 0) return "El archivo está vacío.";
  if (bytes > LIMITES_ADJUNTO.bytes) return "El archivo pesa más de 4 MB.";
  if (yaSubidos >= LIMITES_ADJUNTO.porEntrevista) return `Ya subiste ${LIMITES_ADJUNTO.porEntrevista} archivos en esta entrevista.`;
  return null;
}

function desescapar(s: string) {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** Texto de un Excel: cada hoja con sus filas, celdas separadas por " | ". */
export async function textoXlsx(datos: Uint8Array) {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(datos);
  } catch {
    throw new Error("No se pudo abrir el Excel: no parece un .xlsx válido.");
  }
  const compartidas = await leerEntradaZip(zip, "xl/sharedStrings.xml");
  const cadenas = [...(compartidas ?? "").matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) =>
    desescapar([...m[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map((t) => t[1]).join("")),
  );
  const hojas = Object.keys(zip.files)
    .filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n))
    .sort((a, b) => Number(a.match(/\d+/)![0]) - Number(b.match(/\d+/)![0]));
  const partes: string[] = [];
  for (const [i, ruta] of hojas.entries()) {
    const xml = (await leerEntradaZip(zip, ruta)) ?? "";
    const filas = [...xml.matchAll(/<row[^>]*>([\s\S]*?)<\/row>/g)].map((fila) =>
      [...fila[1].matchAll(/<c([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)]
        .map(([, attrs, cuerpo = ""]) => {
          if (/t="s"/.test(attrs)) return cadenas[Number(cuerpo.match(/<v>(\d+)<\/v>/)?.[1])] ?? "";
          if (/t="inlineStr"/.test(attrs)) return desescapar(cuerpo.match(/<t[^>]*>([\s\S]*?)<\/t>/)?.[1] ?? "");
          return desescapar(cuerpo.match(/<v>([\s\S]*?)<\/v>/)?.[1] ?? "");
        })
        .join(" | ")
        .replace(/( \| )+$/, ""),
    );
    partes.push(`[Hoja ${i + 1}]\n${filas.filter((f) => f.trim()).join("\n")}`);
  }
  return partes.join("\n\n");
}

/** Lee el texto que se pueda del archivo; las imágenes no tienen texto (Map las ve directo). */
export async function textoDeAdjunto(nombre: string, datos: Uint8Array): Promise<string | null> {
  const ext = extensionDe(nombre);
  if (tipoAdjunto(nombre) === "imagen") return null;
  let texto: string;
  if (ext === "xlsx") texto = await textoXlsx(datos);
  else if (ext === "csv") texto = new TextDecoder("utf-8").decode(datos);
  else texto = await extraerTexto(nombre.replace(/\.md$/i, ".txt"), datos);
  return texto.length > LIMITES_ADJUNTO.caracteres ? `${texto.slice(0, LIMITES_ADJUNTO.caracteres)}\n[… recortado]` : texto;
}
