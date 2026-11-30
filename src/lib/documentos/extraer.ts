import JSZip from "jszip";
import { lineasDeDocumentXml } from "../transcripcion/docx";

/** Lee el texto de manuales, formatos y normas del área. No se guarda el archivo, solo su texto. */

export const MAX_BYTES_DOCUMENTO = 4 * 1024 * 1024;
import { TIPOS_DOCUMENTO, type TipoDocumento } from "./tipos";

export { TIPOS_DOCUMENTO, type TipoDocumento };

function extension(nombre: string) {
  return nombre.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
}

/** Une líneas, quita espacios repetidos y deja como máximo una línea en blanco seguida. */
export function normalizarTexto(texto: string) {
  return texto
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((l) => l.replace(/[ \t\u00a0]+/g, " ").trim())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function textoDocx(datos: Uint8Array) {
  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(datos);
  } catch {
    throw new Error("No se pudo abrir el archivo de Word: no parece un .docx válido.");
  }
  const xml = await zip.file("word/document.xml")?.async("string");
  if (!xml) throw new Error("El archivo de Word no tiene contenido.");
  return lineasDeDocumentXml(xml).join("\n");
}

async function textoPdf(datos: Uint8Array) {
  const { extractText, getDocumentProxy } = await import("unpdf");
  try {
    const pdf = await getDocumentProxy(datos);
    const { text } = await extractText(pdf, { mergePages: false });
    return text.map((t, i) => `[Página ${i + 1}]\n${t}`).join("\n\n");
  } catch {
    throw new Error("No se pudo leer el PDF. Si es un escaneo (imagen), súbelo en Word o texto.");
  }
}

export async function extraerTexto(nombre: string, datos: Uint8Array) {
  if (datos.byteLength > MAX_BYTES_DOCUMENTO) throw new Error("El archivo pesa más de 4 MB.");
  const ext = extension(nombre);
  let texto: string;
  if (ext === "pdf") texto = await textoPdf(datos);
  else if (ext === "docx") texto = await textoDocx(datos);
  else if (ext === "txt" || ext === "md") texto = new TextDecoder("utf-8").decode(datos);
  else throw new Error("Sube un PDF, un Word (.docx) o un archivo de texto (.txt).");
  const limpio = normalizarTexto(texto);
  if (limpio.length < 20) throw new Error("No se encontró texto en el archivo. Si es un escaneo, súbelo en Word o texto.");
  return limpio;
}

/**
 * Texto de los documentos vigentes para darle contexto a la IA, con tope de caracteres
 * por documento y en total para cuidar el costo. Cada uno lleva tipo y título para citarlo.
 */
export function contextoDocumentos(
  docs: { tipo: string; titulo: string; texto: string | null; vigenteDesde: Date | null }[],
  topes = { porDocumento: 6000, total: 20000 },
) {
  let restante = topes.total;
  const partes: string[] = [];
  for (const d of docs) {
    if (!d.texto || restante <= 0) continue;
    const limite = Math.min(topes.porDocumento, restante);
    const cuerpo = d.texto.length > limite ? `${d.texto.slice(0, limite)}\n[… documento recortado]` : d.texto;
    restante -= cuerpo.length;
    const vigencia = d.vigenteDesde ? `, vigente desde ${d.vigenteDesde.toISOString().slice(0, 10)}` : "";
    partes.push(`### [${TIPOS_DOCUMENTO[d.tipo as TipoDocumento] ?? d.tipo}] ${d.titulo}${vigencia}\n${cuerpo}`);
  }
  return partes.length ? partes.join("\n\n") : null;
}
