import { LIMITES_ADJUNTO } from "../entrevista/adjuntos";

/**
 * Repositorio de archivos del área: junta los documentos que sube el equipo y los
 * archivos que adjuntan las personas en las entrevistas con Map. Módulo puro (sin base).
 */

export const EXTENSIONES_DOCUMENTO = ["pdf", "docx", "txt", "md"] as const;

/** Mismas reglas que los adjuntos de la entrevista: tipo leíble, no vacío y hasta 4 MB. */
export function revisarDocumento(nombre: string, bytes: number): string | null {
  const ext = nombre.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? "";
  if (!(EXTENSIONES_DOCUMENTO as readonly string[]).includes(ext)) return "Sube un PDF, un Word (.docx) o un archivo de texto (.txt).";
  if (bytes <= 0) return "El archivo está vacío.";
  if (bytes > LIMITES_ADJUNTO.bytes) return "El archivo pesa más de 4 MB.";
  return null;
}

export const FORMATOS = {
  pdf: { etiqueta: "PDF", icono: "file-pdf" },
  word: { etiqueta: "Word", icono: "file-word" },
  excel: { etiqueta: "Excel", icono: "file-excel" },
  imagen: { etiqueta: "Imagen", icono: "file-image" },
  texto: { etiqueta: "Texto", icono: "file-alt" },
} as const;
export type Formato = keyof typeof FORMATOS;

const POR_EXTENSION: Record<string, Formato> = {
  pdf: "pdf",
  docx: "word",
  xlsx: "excel",
  csv: "excel",
  png: "imagen",
  jpg: "imagen",
  jpeg: "imagen",
  webp: "imagen",
  gif: "imagen",
  txt: "texto",
  md: "texto",
};

export function formatoDe(nombre: string): Formato {
  return POR_EXTENSION[nombre.toLowerCase().match(/\.([a-z0-9]+)$/)?.[1] ?? ""] ?? "texto";
}

export type ArchivoRepositorio = {
  id: string;
  origen: "equipo" | "entrevista";
  /** Título del documento o nombre del archivo adjunto. */
  titulo: string;
  /** Nombre del archivo tal como se descarga. */
  archivo: string;
  formato: Formato;
  /** Tipo de documento del equipo (manual, formato, norma, otro); null en adjuntos. */
  tipoDocumento: string | null;
  tamano: number;
  creadoEn: Date;
  /** Solo documentos del equipo: null en adjuntos de entrevista. */
  vigente: boolean | null;
  vigenteDesde: Date | null;
  /** Cargo de quien adjuntó el archivo en la entrevista (nunca el nombre de la persona). */
  cargo: string | null;
  proceso: { id: string; codigo: string; nombre: string } | null;
  /** Ruta de descarga, o null si no se guardó el archivo original. */
  descarga: string | null;
  texto: string | null;
};

export type FiltrosRepositorio = {
  q?: string;
  origen?: string;
  formato?: string;
  proceso?: string;
};

/** Minúsculas y sin tildes, para buscar sin importar cómo se escribió. */
function plano(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

/** Lee los filtros de la URL, ignorando valores desconocidos. */
export function leerFiltros(sp: Record<string, string | string[] | undefined>): FiltrosRepositorio {
  const uno = (k: string) => {
    const v = sp[k];
    return (Array.isArray(v) ? v[0] : v)?.trim().slice(0, 120) || undefined;
  };
  const origen = uno("origen");
  const formato = uno("formato");
  return {
    q: uno("q"),
    origen: origen === "equipo" || origen === "entrevista" ? origen : undefined,
    formato: formato && Object.hasOwn(FORMATOS, formato) ? formato : undefined,
    proceso: uno("proceso"),
  };
}

export function filtrarRepositorio(archivos: ArchivoRepositorio[], f: FiltrosRepositorio) {
  const q = f.q ? plano(f.q) : "";
  return archivos.filter((a) => {
    if (f.origen && a.origen !== f.origen) return false;
    if (f.formato && a.formato !== f.formato) return false;
    if (f.proceso && a.proceso?.id !== f.proceso) return false;
    if (q && !plano(`${a.titulo} ${a.archivo}`).includes(q) && !plano(a.texto ?? "").includes(q)) return false;
    return true;
  });
}

/** Trozo del texto extraído alrededor de lo buscado, o null si no aparece. */
export function fragmento(texto: string | null, q: string | undefined, margen = 80) {
  if (!texto || !q) return null;
  // NFC: así "plano" conserva la posición de cada carácter (las tildes van compuestas).
  const original = texto.normalize("NFC");
  const i = plano(original).indexOf(plano(q));
  if (i < 0) return null;
  const ini = Math.max(0, i - margen);
  const fin = Math.min(original.length, i + q.length + margen);
  return {
    antes: `${ini > 0 ? "…" : ""}${original.slice(ini, i)}`.replace(/\s+/g, " "),
    coincidencia: original.slice(i, i + q.length),
    despues: `${original.slice(i + q.length, fin)}${fin < original.length ? "…" : ""}`.replace(/\s+/g, " "),
  };
}

export function tamanoLegible(bytes: number) {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024).toLocaleString("es-CO")} KB`;
  return `${(bytes / (1024 * 1024)).toLocaleString("es-CO", { maximumFractionDigits: 1 })} MB`;
}
