import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import { LIMITES_ADJUNTO, nombreSeguro, revisarAdjunto, textoDeAdjunto, textoXlsx, tipoAdjunto } from "./adjuntos";

async function xlsxMinimo() {
  const zip = new JSZip();
  zip.file("xl/sharedStrings.xml", '<sst><si><t>Factura</t></si><si><t>Valor &amp; IVA</t></si></sst>');
  zip.file(
    "xl/worksheets/sheet1.xml",
    '<worksheet><sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c></row>' +
      '<row r="2"><c r="A2" t="inlineStr"><is><t>F-100</t></is></c><c r="B2"><v>250000</v></c></row></sheetData></worksheet>',
  );
  return zip.generateAsync({ type: "uint8array" });
}

describe("adjuntos de la entrevista", () => {
  it("reconoce tipos y rechaza lo que no se puede leer", () => {
    expect(tipoAdjunto("pantallazo.PNG")).toBe("imagen");
    expect(tipoAdjunto("pendientes.xlsx")).toBe("documento");
    expect(tipoAdjunto("programa.exe")).toBeNull();
    expect(revisarAdjunto("x.exe", 10, 0)).toMatch(/tipo/);
    expect(revisarAdjunto("x.pdf", LIMITES_ADJUNTO.bytes + 1, 0)).toMatch(/4 MB/);
    expect(revisarAdjunto("x.pdf", 10, LIMITES_ADJUNTO.porEntrevista)).toMatch(/Ya subiste/);
    expect(revisarAdjunto("x.pdf", 10, 0)).toBeNull();
  });

  it("deja un nombre seguro, sin rutas", () => {
    expect(nombreSeguro("C:\\Users\\ana\\Excel de pendientes.xlsx")).toBe("Excel de pendientes.xlsx");
    expect(nombreSeguro("../../etc/passwd")).toBe("passwd");
    expect(nombreSeguro("a<b>.txt")).toBe("a_b_.txt");
  });

  it("lee un Excel por filas, con cadenas compartidas y en línea", async () => {
    expect(await textoXlsx(await xlsxMinimo())).toBe("[Hoja 1]\nFactura | Valor & IVA\nF-100 | 250000");
  });

  it("las imágenes no tienen texto y el CSV se lee directo", async () => {
    expect(await textoDeAdjunto("foto.jpg", new Uint8Array([1, 2, 3]))).toBeNull();
    expect(await textoDeAdjunto("datos.csv", new TextEncoder().encode("a;b\n1;2"))).toBe("a;b\n1;2");
  });
});
