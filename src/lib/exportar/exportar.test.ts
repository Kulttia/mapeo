import JSZip from "jszip";
import { describe, expect, it } from "vitest";
import type { ContenidoFicha } from "../ia/esquemas";
import type { Oportunidad } from "../mapa/oportunidades";
import { tablaACsv, zipDeCsv } from "./csv";
import { armarTablas, type DatosExportacion } from "./tablas";
import { columna, libroXlsx, nombreHoja } from "./xlsx";

const campo = (valor: string | null) => ({ valor, certeza: "confirmado" as const, citas: [], nota: null });
const ficha = {
  nombre: campo("Causación"), codigo: campo(null), macroproceso: campo(null), objetivo: campo(null), dueno: campo("Luz Marina Ospina"),
  disparador: campo(null), antecesor: campo(null), hitoCierre: campo(null), sucesor: campo(null), ans: campo(null),
  kpiActual: campo(null), volumetria: campo(null), noAplica: campo(null),
};
const actividad = (secuencia: string, cargo: string | null, sistema: string | null) => ({
  secuencia, nombre: `Actividad ${secuencia}`, responsable: "Sara Montoya", cargo, sistema, transaccion: null, insumo: null, salida: null,
  documento: null, norma: null, certeza: "confirmado" as const, citas: [],
});
const contenido = (actividades: ReturnType<typeof actividad>[], revision: ContenidoFicha["revision"] = {}): ContenidoFicha => ({
  levantamiento: {
    ficha,
    actividades,
    casuisticas: [],
    diagnostico: [],
    hallazgos: [{ tipo: "brecha_documento", texto: "El manual dice viernes; se paga los martes", estado: "abierto", citas: [] }],
  },
  revision,
});
const oportunidad: Oportunidad = {
  titulo: "Unificar la radicación", descripcion: "Una sola forma", recomendacion: "estandarizar", impacto: "costos", ola: "1",
  procesos: ["P-FIN-01"], evidencia: [{ proceso: "P-FIN-01", sesion: 1, segmento: 12, documento: null, detalle: "radican de dos formas" }],
};

const datos: DatosExportacion = {
  area: { codigo: "FIN", nombre: "Gestión Financiera" },
  procesos: [
    { codigo: "P-FIN-01", nombre: "Causación", macroproceso: "Financiera", dueno: null, estadoLevantamiento: "borrador_ia", sesiones: 3,
      ficha: contenido([actividad("1", "Analista de cuentas por pagar", "SAP"), actividad("2", "Tesorero", "Excel de pendientes")], { "actividades.1": "rechazado" }) },
    { codigo: "P-FIN-02", nombre: "Conciliación", macroproceso: null, dueno: null, estadoLevantamiento: null, sesiones: 1,
      ficha: contenido([actividad("1", "Tesorero", "SAP")]) },
    { codigo: "P-FIN-03", nombre: "Aportes", macroproceso: null, dueno: null, estadoLevantamiento: null, sesiones: 0, ficha: null },
  ],
  cargos: [{ nombre: "Auxiliar contable", descripcion: "Registra comprobantes" }, { nombre: "Tesorero", descripcion: "Paga" }],
  oportunidades: [oportunidad],
};

describe("armarTablas", () => {
  const tablas = armarTablas(datos);
  const t = (nombre: string) => tablas.find((x) => x.nombre === nombre)!;

  it("trae las seis tablas y los conteos cuadran con el mapa", () => {
    expect(tablas.map((x) => x.nombre)).toEqual(["Procesos", "Actividades", "Cargos", "Sistemas", "Hallazgos", "Oportunidades"]);
    expect(t("Procesos").filas).toHaveLength(3);
    expect(t("Procesos").filas.map((f) => f[5])).toEqual([2, 1, 0]);
    expect(t("Actividades").filas).toHaveLength(3);
    expect(t("Oportunidades").filas).toHaveLength(1);
  });

  it("lee por cargo: nunca exporta el nombre de la persona", () => {
    const todo = JSON.stringify(tablas);
    expect(todo).not.toContain("Sara Montoya");
    expect(todo).not.toContain("Luz Marina Ospina");
    expect(t("Actividades").columnas).toContain("Cargo");
  });

  it("marca la revisión y suma cargos y sistemas entre procesos", () => {
    expect(t("Actividades").filas.map((f) => f[11])).toEqual(["Sin revisar", "Rechazada", "Sin revisar"]);
    const tesorero = t("Cargos").filas.find((f) => f[0] === "Tesorero")!;
    expect(tesorero).toEqual(["Tesorero", "Paga", "P-FIN-01, P-FIN-02", 2]);
    expect(t("Cargos").filas.find((f) => f[0] === "Auxiliar contable")![3]).toBe(0);
    expect(t("Sistemas").filas.find((f) => f[0] === "SAP")).toEqual(["SAP", "P-FIN-01, P-FIN-02", 2]);
    expect(t("Hallazgos").filas[0][1]).toBe("Brecha con un documento");
    expect(t("Oportunidades").filas[0][6]).toBe("P-FIN-01 · S1-12: radican de dos formas");
  });
});

describe("CSV", () => {
  it("usa ; con BOM y escapa separador, comillas y saltos de línea", () => {
    const csv = tablaACsv({ nombre: "X", columnas: ["A", "B"], filas: [["uno; dos", 'dice "hola"'], ["línea\nnueva", 3]] });
    expect(csv.startsWith("﻿A;B\r\n")).toBe(true);
    expect(csv).toContain('"uno; dos";"dice ""hola"""');
    expect(csv).toContain('"línea\nnueva";3');
  });

  it("empaca un CSV por tabla", async () => {
    const zip = await JSZip.loadAsync(await zipDeCsv(armarTablas(datos)));
    expect(Object.keys(zip.files).sort()).toEqual(["Actividades.csv", "Cargos.csv", "Hallazgos.csv", "Oportunidades.csv", "Procesos.csv", "Sistemas.csv"]);
  });
});

describe("xlsx", () => {
  it("nombra columnas y hojas como Excel", () => {
    expect([0, 25, 26, 51, 52].map(columna)).toEqual(["A", "Z", "AA", "AZ", "BA"]);
    expect(nombreHoja("Pagos: 2026/11 [borrador] con un nombre muy largo")).toHaveLength(31);
  });

  it("arma un libro con una hoja por tabla y escapa el texto", async () => {
    const tablas = armarTablas(datos);
    tablas[0].filas[0][1] = "Causación <A&B>";
    const zip = await JSZip.loadAsync(await libroXlsx(tablas));
    const libro = await zip.file("xl/workbook.xml")!.async("string");
    expect(libro.match(/<sheet /g)).toHaveLength(6);
    const hoja1 = await zip.file("xl/worksheets/sheet1.xml")!.async("string");
    expect(hoja1).toContain("Causación &lt;A&amp;B&gt;");
    expect(hoja1).toContain('<c r="F2" s="2"><v>2</v></c>');
    expect(zip.file("[Content_Types].xml")).toBeTruthy();
  });
});

describe("exportación por cargo", () => {
  it("cambia nombres en todas las celdas y no atribuye hallazgos a cargos de una sola persona", () => {
    const conNombres = structuredClone(datos);
    conNombres.procesos[0].ficha!.levantamiento.hallazgos[0].texto = "Sara Montoya dice que el Tesorero paga los martes";
    conNombres.procesos[0].ficha!.levantamiento.actividades[0].sistema = "Excel de Sara Montoya";
    conNombres.privacidad = { personas: [{ nombre: "Sara Montoya", cargo: "Analista de cuentas por pagar" }], cargosUnipersonales: ["Tesorero"] };
    const tablas = armarTablas(conNombres);
    const hallazgo = tablas.find((x) => x.nombre === "Hallazgos")!.filas[0][2];
    expect(hallazgo).toBe("Analista de cuentas por pagar dice que el un cargo del área paga los martes");
    expect(tablas.find((x) => x.nombre === "Sistemas")!.filas.map((f) => f[0])).toContain("Excel de Analista de cuentas por pagar");
    // En Actividades el cargo se queda: describe quién hace la tarea, no quién dijo qué.
    expect(tablas.find((x) => x.nombre === "Actividades")!.filas[1][3]).toBe("Tesorero");
    expect(JSON.stringify(tablas)).not.toContain("Sara Montoya");
  });
});

describe("CSV sin fórmulas", () => {
  it("neutraliza textos que Excel ejecutaría como fórmula", () => {
    const csv = tablaACsv({ nombre: "X", columnas: ["A"], filas: [["=HYPERLINK(\"http://x\")"], ["+1"], ["-2"], ["@SUM(A1)"], [-5], ["normal"]] });
    const filas = csv.replace("\uFEFF", "").trim().split("\r\n").slice(1);
    expect(filas).toEqual(['"\'=HYPERLINK(""http://x"")"', "'+1", "'-2", "'@SUM(A1)", "-5", "normal"]);
  });
});
