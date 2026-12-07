import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { contextoDocumentos, extraerTexto, MAX_BYTES_DOCUMENTO, normalizarTexto } from "./extraer";

const bytes = (t: string) => new TextEncoder().encode(t);

/** PDF mínimo de una página con el texto dado (pdf.js reconstruye la tabla xref si hace falta). */
function pdfMinimo(texto: string) {
  const flujo = `BT /F1 12 Tf 72 720 Td (${texto}) Tj ET`;
  const objetos = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>",
    `<< /Length ${flujo.length} >>\nstream\n${flujo}\nendstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  let pdf = "%PDF-1.4\n";
  const posiciones: number[] = [];
  objetos.forEach((o, i) => {
    posiciones.push(pdf.length);
    pdf += `${i + 1} 0 obj\n${o}\nendobj\n`;
  });
  const xref = pdf.length;
  pdf += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
  pdf += posiciones.map((p) => `${String(p).padStart(10, "0")} 00000 n \n`).join("");
  pdf += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  return bytes(pdf);
}

async function docxMinimo(parrafos: string[]) {
  const zip = new JSZip();
  const cuerpo = parrafos.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join("");
  zip.file("word/document.xml", `<?xml version="1.0"?><w:document xmlns:w="w"><w:body>${cuerpo}</w:body></w:document>`);
  return zip.generateAsync({ type: "uint8array" });
}

describe("extraerTexto", () => {
  it("lee texto plano con tildes y limpia espacios", async () => {
    const t = await extraerTexto("manual.txt", bytes("Capítulo 1\r\n\r\n\r\n\r\nLa   factura se   radica en SAP."));
    expect(t).toBe("Capítulo 1\n\nLa factura se radica en SAP.");
  });

  it("lee un Word por párrafos", async () => {
    const t = await extraerTexto("instructivo.docx", await docxMinimo(["Paso 1: recibir la factura", "Paso 2: causar en SAP"]));
    expect(t).toBe("Paso 1: recibir la factura\nPaso 2: causar en SAP");
  });

  it("lee un PDF y marca la página", async () => {
    const t = await extraerTexto("norma.pdf", pdfMinimo("Toda factura se paga a 30 dias"));
    expect(t).toContain("[Página 1]");
    expect(t).toContain("Toda factura se paga a 30 dias");
  });

  it("rechaza formatos no soportados, archivos vacíos y pesados", async () => {
    await expect(extraerTexto("hoja.xlsx", bytes("x".repeat(100)))).rejects.toThrow(/PDF/);
    await expect(extraerTexto("vacio.txt", bytes("   "))).rejects.toThrow(/texto/);
    await expect(extraerTexto("grande.txt", new Uint8Array(MAX_BYTES_DOCUMENTO + 1))).rejects.toThrow(/4 MB/);
  });
});

describe("contextoDocumentos", () => {
  const doc = (titulo: string, texto: string | null) => ({ tipo: "manual", titulo, texto, vigenteDesde: new Date("2026-01-15T12:00:00Z") });

  it("titula cada documento con tipo, título y vigencia", () => {
    const c = contextoDocumentos([doc("Manual de pagos", "Se paga los viernes.")]);
    expect(c).toBe("### [Manual] Manual de pagos, vigente desde 2026-01-15\nSe paga los viernes.");
  });

  it("recorta por documento y respeta el tope total", () => {
    const c = contextoDocumentos([doc("A", "a".repeat(50)), doc("B", "b".repeat(50)), doc("C", "c".repeat(50))], { porDocumento: 30, total: 70 })!;
    expect(c).toContain("a".repeat(30) + "\n[… documento recortado]");
    expect(c).not.toContain("### [Manual] C");
  });

  it("sin documentos con texto devuelve null", () => {
    expect(contextoDocumentos([doc("Vacío", null)])).toBeNull();
    expect(normalizarTexto("  a  \n\n\n\n b ")).toBe("a\n\nb");
  });
});

describe("Word inflado (bomba zip)", () => {
  it("corta si word/document.xml descomprimido pasa del tope", async () => {
    const { leerXmlDocx } = await import("../transcripcion/docx");
    const zip = new JSZip();
    zip.file("word/document.xml", "a".repeat(5000));
    const datos = await zip.generateAsync({ type: "uint8array", compression: "DEFLATE" });
    await expect(leerXmlDocx(datos, 1000)).rejects.toThrow(/demasiado grande/);
    expect(await leerXmlDocx(datos, 10000)).toHaveLength(5000);
  });
});
