/** Tipos de documento del área (módulo liviano: lo usan también componentes de cliente). */
export const TIPOS_DOCUMENTO = { manual: "Manual", formato: "Formato", norma: "Norma", otro: "Otro" } as const;
export type TipoDocumento = keyof typeof TIPOS_DOCUMENTO;
