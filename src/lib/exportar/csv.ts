import JSZip from "jszip";
import type { Tabla } from "./tablas";

/** Separador ";": así Excel en español (Colombia) abre el CSV en columnas sin importarlo. */
export const SEPARADOR_CSV = ";";

/**
 * Un texto que empieza con = + - @ (o tab / retorno) Excel lo puede ejecutar como fórmula; los
 * textos vienen de conversaciones, así que se neutralizan con un apóstrofo delante.
 */
function celda(v: string | number) {
  let s = String(v);
  if (typeof v === "string" && /^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

/** CSV con BOM UTF-8 (para que Excel muestre las tildes) y fin de línea CRLF. */
export function tablaACsv(t: Tabla) {
  const lineas = [t.columnas, ...t.filas].map((fila) => fila.map(celda).join(SEPARADOR_CSV));
  return `\uFEFF${lineas.join("\r\n")}\r\n`;
}

export async function zipDeCsv(tablas: Tabla[]) {
  const zip = new JSZip();
  for (const t of tablas) zip.file(`${t.nombre}.csv`, tablaACsv(t));
  return zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
}
