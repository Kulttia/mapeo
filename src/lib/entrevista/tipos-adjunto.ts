/** Tipos de archivo que la persona puede adjuntar (módulo liviano: lo usa también el navegador). */

export const IMAGENES = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", webp: "image/webp", gif: "image/gif" } as const;
export const DOCUMENTOS = ["pdf", "docx", "txt", "md", "csv", "xlsx"] as const;

export const ACEPTADOS = [...Object.keys(IMAGENES), ...DOCUMENTOS].map((e) => `.${e}`).join(",");
