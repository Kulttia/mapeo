import { describe, expect, it } from "vitest";
import { LIMITES_ADJUNTO } from "../entrevista/adjuntos";
import { filtrarRepositorio, formatoDe, fragmento, leerFiltros, revisarDocumento, tamanoLegible, type ArchivoRepositorio } from "./repositorio";

const base: ArchivoRepositorio = {
  id: "1",
  origen: "equipo",
  titulo: "Manual de pagos",
  archivo: "manual-pagos.pdf",
  formato: "pdf",
  tipoDocumento: "manual",
  tamano: 2048,
  creadoEn: new Date("2026-11-01T12:00:00Z"),
  vigente: true,
  vigenteDesde: null,
  cargo: null,
  proceso: null,
  descarga: "/areas/FIN/repositorio/documentos/1",
  texto: "La conciliación bancaria se hace cada viernes.",
};

const adjunto: ArchivoRepositorio = {
  ...base,
  id: "2",
  origen: "entrevista",
  titulo: "Pendientes.xlsx",
  archivo: "Pendientes.xlsx",
  formato: "excel",
  tipoDocumento: null,
  vigente: null,
  cargo: "Analista de cuentas por pagar",
  proceso: { id: "p1", codigo: "P-FIN-01", nombre: "Pagos" },
  texto: "Factura | Valor",
};

describe("repositorio del área", () => {
  it("revisa los documentos con los mismos límites que los adjuntos", () => {
    expect(revisarDocumento("manual.pdf", 10)).toBeNull();
    expect(revisarDocumento("manual.DOCX", 10)).toBeNull();
    expect(revisarDocumento("programa.exe", 10)).toMatch(/PDF/);
    expect(revisarDocumento("vacio.txt", 0)).toMatch(/vacío/);
    expect(revisarDocumento("grande.pdf", LIMITES_ADJUNTO.bytes + 1)).toMatch(/4 MB/);
  });

  it("reconoce el formato por la extensión", () => {
    expect(formatoDe("a.PDF")).toBe("pdf");
    expect(formatoDe("a.docx")).toBe("word");
    expect(formatoDe("a.csv")).toBe("excel");
    expect(formatoDe("foto.jpeg")).toBe("imagen");
    expect(formatoDe("sin-extension")).toBe("texto");
  });

  it("lee solo filtros conocidos de la URL", () => {
    expect(leerFiltros({ q: "  pagos ", origen: "otro", formato: "exe", proceso: ["p1", "p2"] })).toEqual({
      q: "pagos",
      origen: undefined,
      formato: undefined,
      proceso: "p1",
    });
    expect(leerFiltros({ origen: "entrevista", formato: "excel" })).toMatchObject({ origen: "entrevista", formato: "excel" });
  });

  it("busca por nombre y por texto extraído, sin importar tildes ni mayúsculas", () => {
    const todos = [base, adjunto];
    expect(filtrarRepositorio(todos, { q: "MANUAL" }).map((a) => a.id)).toEqual(["1"]);
    expect(filtrarRepositorio(todos, { q: "conciliacion" }).map((a) => a.id)).toEqual(["1"]);
    expect(filtrarRepositorio(todos, { q: "factura" }).map((a) => a.id)).toEqual(["2"]);
    expect(filtrarRepositorio(todos, { q: "nada" })).toEqual([]);
  });

  it("filtra por origen, formato y proceso", () => {
    const todos = [base, adjunto];
    expect(filtrarRepositorio(todos, { origen: "entrevista" }).map((a) => a.id)).toEqual(["2"]);
    expect(filtrarRepositorio(todos, { formato: "pdf" }).map((a) => a.id)).toEqual(["1"]);
    expect(filtrarRepositorio(todos, { proceso: "p1" }).map((a) => a.id)).toEqual(["2"]);
    expect(filtrarRepositorio(todos, {})).toHaveLength(2);
  });

  it("muestra el trozo del texto donde aparece lo buscado", () => {
    const t = fragmento("Primero se revisa. La conciliación bancaria se hace cada viernes.", "conciliacion", 10);
    expect(t).toEqual({ antes: "…evisa. La ", coincidencia: "conciliación", despues: " bancaria …" });
    expect(fragmento("texto", "otra")).toBeNull();
    expect(fragmento(null, "x")).toBeNull();
  });

  it("escribe el tamaño legible", () => {
    expect(tamanoLegible(0)).toBe("—");
    expect(tamanoLegible(500)).toBe("500 B");
    expect(tamanoLegible(2048)).toBe("2 KB");
    expect(tamanoLegible(3 * 1024 * 1024)).toBe("3 MB");
  });
});
