import {
  boolean,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  real,
  smallint,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// Catálogos -----------------------------------------------------------------

export const rolEnum = pgEnum("rol", ["administrador", "analista", "validador", "lector"]);

export const estadoArtefactoEnum = pgEnum("estado_artefacto", [
  "borrador_ia",
  "en_revision",
  "validado",
  "publicado",
]);

/** Cómo de seguro es un dato extraído de una transcripción. */
export const certezaEnum = pgEnum("certeza", ["confirmado", "inferido", "pendiente"]);

export const origenSesionEnum = pgEnum("origen_sesion", ["carga", "teams", "entrevista"]);

export const tipoHallazgoEnum = pgEnum("tipo_hallazgo", [
  "por_definir",
  "contradiccion",
  "supuesto",
  "pregunta",
  "error_transcripcion",
  /** Lo que dice la persona no coincide con un documento del área. */
  "brecha_documento",
]);

export const estadoHallazgoEnum = pgEnum("estado_hallazgo", ["abierto", "resuelto", "descartado"]);

export const tipoRelacionEnum = pgEnum("tipo_relacion", ["dispara", "entrega", "depende_de"]);

export const tipoDocumentoEnum = pgEnum("tipo_documento", ["manual", "formato", "norma", "otro"]);

export const estadoEntrevistaEnum = pgEnum("estado_entrevista", ["convocada", "en_curso", "completada", "vencida"]);

export const canalEnvioEnum = pgEnum("canal_envio", ["correo", "whatsapp", "meet"]);

const creado = () => timestamp("creado_en", { withTimezone: true }).defaultNow().notNull();

// Organización --------------------------------------------------------------

export const usuario = pgTable("usuario", {
  id: uuid().primaryKey().defaultRandom(),
  correo: text().notNull().unique(),
  nombre: text().notNull(),
  cargo: text(),
  creadoEn: creado(),
});

export const area = pgTable("area", {
  id: uuid().primaryKey().defaultRandom(),
  codigo: text().notNull().unique(),
  nombre: text().notNull(),
  descripcion: text(),
  creadoEn: creado(),
});

export const membresia = pgTable(
  "membresia",
  {
    id: uuid().primaryKey().defaultRandom(),
    areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
    usuarioId: uuid("usuario_id").notNull().references(() => usuario.id, { onDelete: "cascade" }),
    rol: rolEnum().notNull(),
  },
  (t) => [uniqueIndex("membresia_area_usuario").on(t.areaId, t.usuarioId)],
);

/** Términos del área para corregir errores de transcripción (p. ej. "efe ciento diez" → F110). */
export const glosario = pgTable("glosario", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").references(() => area.id, { onDelete: "cascade" }),
  termino: text().notNull(),
  definicion: text(),
  variantes: jsonb().$type<string[]>().default([]).notNull(),
});

// Procesos y sesiones -------------------------------------------------------

export const proceso = pgTable("proceso", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
  codigo: text().notNull().unique(),
  nombre: text().notNull(),
  macroproceso: text(),
  dueno: text(),
  estadoLevantamiento: estadoArtefactoEnum("estado_levantamiento"),
  estadoModelo: estadoArtefactoEnum("estado_modelo"),
  creadoEn: creado(),
});

export const sesion = pgTable("sesion", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  numero: integer().notNull(),
  titulo: text().notNull(),
  fecha: timestamp({ withTimezone: true }).notNull(),
  origen: origenSesionEnum().default("carga").notNull(),
  /** Id de la reunión en Microsoft Graph cuando se importa desde Teams. */
  reunionTeamsId: text("reunion_teams_id"),
  participantes: jsonb().$type<string[]>().default([]).notNull(),
  creadoEn: creado(),
});

export const transcripcion = pgTable("transcripcion", {
  id: uuid().primaryKey().defaultRandom(),
  sesionId: uuid("sesion_id").notNull().references(() => sesion.id, { onDelete: "cascade" }),
  nombreArchivo: text("nombre_archivo").notNull(),
  formato: text().notNull(),
  duracionSegundos: integer("duracion_segundos"),
  creadoEn: creado(),
});

export const segmento = pgTable("segmento", {
  id: uuid().primaryKey().defaultRandom(),
  transcripcionId: uuid("transcripcion_id")
    .notNull()
    .references(() => transcripcion.id, { onDelete: "cascade" }),
  orden: integer().notNull(),
  inicio: real().notNull(),
  fin: real().notNull(),
  hablante: text().notNull(),
  texto: text().notNull(),
});

// Ficha viva ----------------------------------------------------------------

/** Cada versión guarda la ficha completa; la última es la vigente. */
export const fichaVersion = pgTable("ficha_version", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  contenido: jsonb().notNull(),
  sesionId: uuid("sesion_id").references(() => sesion.id),
  autor: text().notNull(),
  creadoEn: creado(),
});

export const actividad = pgTable("actividad", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  secuencia: text().notNull(),
  nombre: text().notNull(),
  responsable: text(),
  cargo: text(),
  sistema: text(),
  transaccion: text(),
  documento: text(),
  norma: text(),
  insumo: text(),
  salida: text(),
  certeza: certezaEnum().default("pendiente").notNull(),
});

export const casuistica = pgTable("casuistica", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  actividadId: uuid("actividad_id").references(() => actividad.id, { onDelete: "set null" }),
  condicion: text().notNull(),
  tratamiento: text(),
  frecuencia: text(),
  certeza: certezaEnum().default("pendiente").notNull(),
});

export const hallazgo = pgTable("hallazgo", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  tipo: tipoHallazgoEnum().notNull(),
  texto: text().notNull(),
  estado: estadoHallazgoEnum().default("abierto").notNull(),
  sesionId: uuid("sesion_id").references(() => sesion.id),
  creadoEn: creado(),
});

/** Enlaza cualquier dato extraído con el segmento de la transcripción que lo respalda. */
export const cita = pgTable("cita", {
  id: uuid().primaryKey().defaultRandom(),
  entidad: text().notNull(),
  entidadId: uuid("entidad_id").notNull(),
  segmentoId: uuid("segmento_id").notNull().references(() => segmento.id, { onDelete: "cascade" }),
});

// Modelado e integración ----------------------------------------------------

export const modeloBpmn = pgTable("modelo_bpmn", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  xml: text().notNull(),
  estado: estadoArtefactoEnum().default("borrador_ia").notNull(),
  creadoEn: creado(),
});

export const relacionProceso = pgTable("relacion_proceso", {
  id: uuid().primaryKey().defaultRandom(),
  origenId: uuid("origen_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  destinoId: uuid("destino_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  tipo: tipoRelacionEnum().notNull(),
  objeto: text(),
  certeza: certezaEnum().default("pendiente").notNull(),
});

export const mapaArea = pgTable("mapa_area", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
  version: integer().notNull(),
  contenido: jsonb().notNull(),
  creadoEn: creado(),
});

// Cargos, personas y documentos del área ----------------------------------

/** Cargo del área (p. ej. "Analista de cuentas por pagar"). Las vistas fuera de la revisión leen por cargo, no por persona. */
export const cargo = pgTable(
  "cargo",
  {
    id: uuid().primaryKey().defaultRandom(),
    areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
    nombre: text().notNull(),
    descripcion: text(),
    creadoEn: creado(),
  },
  (t) => [uniqueIndex("cargo_area_nombre").on(t.areaId, t.nombre)],
);

/** Persona del área que se entrevista. Separada de `usuario` (quien usa Mapeo) y de `cargo`. */
export const persona = pgTable("persona", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
  cargoId: uuid("cargo_id").references(() => cargo.id, { onDelete: "set null" }),
  nombre: text().notNull(),
  correo: text(),
  telefono: text(),
  /** Cuándo aceptó el aviso de tratamiento de datos (Ley 1581 de 2012); null si no lo ha aceptado. */
  consentimientoEn: timestamp("consentimiento_en", { withTimezone: true }),
  creadoEn: creado(),
});

/** Manuales, formatos y normativa del área; su texto se cruza con lo que dice la gente. */
export const documento = pgTable("documento", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
  tipo: tipoDocumentoEnum().notNull(),
  titulo: text().notNull(),
  archivo: text().notNull(),
  textoExtraido: text("texto_extraido"),
  /** El archivo original en base64 (máximo 4 MB), igual que `adjunto`. Null en los cargados antes de guardarlo. */
  contenido: text(),
  tamano: integer().default(0).notNull(),
  vigenteDesde: timestamp("vigente_desde", { withTimezone: true }),
  /** Si el documento sigue rigiendo; los no vigentes no se le pasan a la IA. */
  vigente: boolean().default(true).notNull(),
  creadoEn: creado(),
});

// Entrevistas de Map --------------------------------------------------------

export type GuionEntrevista = {
  cargo: string;
  proposito: string;
  preguntas: { tema: string; pregunta: string }[];
};

export type MensajeEntrevista = {
  rol: "map" | "persona";
  texto: string;
  /** Fecha ISO en que se dijo. */
  en: string;
  /** Mensaje de Map con el resumen final para que la persona lo confirme. */
  cierre?: boolean;
  /** Mensaje con el que se pausó la entrevista (la persona sigue después). */
  pausa?: boolean;
  /** Archivo que la persona adjuntó con este mensaje. */
  adjuntoId?: string;
  /** Map pide que la persona adjunte el archivo que mencionó. */
  pideArchivo?: boolean;
  /** Map ofrece pausar porque la persona dijo que tiene que irse. */
  sugierePausa?: boolean;
};

export const entrevista = pgTable("entrevista", {
  id: uuid().primaryKey().defaultRandom(),
  personaId: uuid("persona_id").notNull().references(() => persona.id, { onDelete: "cascade" }),
  procesoId: uuid("proceso_id").references(() => proceso.id, { onDelete: "set null" }),
  /** Token del enlace público /entrevista/[token]. */
  token: text().notNull().unique(),
  estado: estadoEntrevistaEnum().default("convocada").notNull(),
  ronda: smallint().default(1).notNull(),
  guion: jsonb().$type<GuionEntrevista>(),
  /** Conversación guardada en servidor para retomar si se cae la conexión. */
  mensajes: jsonb().$type<MensajeEntrevista[]>().default([]).notNull(),
  /** Sesión creada al completar la entrevista. */
  sesionId: uuid("sesion_id").references(() => sesion.id, { onDelete: "set null" }),
  /** Consumo de IA acumulado de la conversación (se pasa a ejecucion_ia al completar). */
  tokensEntrada: integer("tokens_entrada").default(0).notNull(),
  tokensSalida: integer("tokens_salida").default(0).notNull(),
  enviadaEn: timestamp("enviada_en", { withTimezone: true }),
  completadaEn: timestamp("completada_en", { withTimezone: true }),
  /** Cuándo dijo la persona que retomaría una entrevista pausada (opcional). */
  retomarEn: timestamp("retomar_en", { withTimezone: true }),
  creadoEn: creado(),
});

/** Archivos de trabajo que sube la persona durante la entrevista (Excel, fotos, pantallazos). */
export const adjunto = pgTable("adjunto", {
  id: uuid().primaryKey().defaultRandom(),
  entrevistaId: uuid("entrevista_id").notNull().references(() => entrevista.id, { onDelete: "cascade" }),
  nombre: text().notNull(),
  tipo: text().notNull(),
  /** Dónde está el archivo: "base" cuando va en `contenido`. */
  ruta: text().notNull(),
  tamano: integer().default(0).notNull(),
  /** El archivo en base64 (máximo 4 MB): en el piloto se guarda en la misma base. */
  contenido: text(),
  /** Texto que se pudo leer del archivo (Excel, Word, PDF, texto), para Map y el levantamiento. */
  textoExtraido: text("texto_extraido"),
  creadoEn: creado(),
});

/** Historial de convocatoria: cada correo, mensaje de WhatsApp o reunión de Meet. */
export const envio = pgTable("envio", {
  id: uuid().primaryKey().defaultRandom(),
  areaId: uuid("area_id").notNull().references(() => area.id, { onDelete: "cascade" }),
  /** Entrevista a la que corresponde el envío, si aplica. */
  entrevistaId: uuid("entrevista_id").references(() => entrevista.id, { onDelete: "set null" }),
  /** Usuario de Mapeo que lo hizo. */
  usuario: text(),
  canal: canalEnvioEnum().notNull(),
  destinatarios: jsonb().$type<string[]>().default([]).notNull(),
  asunto: text(),
  estado: text().notNull(),
  enlace: text(),
  /** Para reuniones de Meet: cuándo empieza y cuánto dura (alimenta el calendario del panel). */
  programadaPara: timestamp("programada_para", { withTimezone: true }),
  minutos: integer(),
  creadoEn: creado(),
});

/**
 * Cuenta de Google que conecta un analista para enviar correos (Gmail) y crear reuniones
 * (Calendar). Los tokens se guardan cifrados con MAPEO_CIFRADO_TOKENS.
 */
export const conexionGoogle = pgTable("conexion_google", {
  id: uuid().primaryKey().defaultRandom(),
  usuario: text().notNull().unique(),
  correo: text().notNull(),
  refreshCifrado: text("refresh_cifrado").notNull(),
  accessCifrado: text("access_cifrado"),
  accessVence: timestamp("access_vence", { withTimezone: true }),
  permisos: text().notNull(),
  creadoEn: creado(),
});

// Trazabilidad --------------------------------------------------------------

export const estadoEjecucionEnum = pgEnum("estado_ejecucion", ["en_curso", "completada", "error"]);

/** Cada corrida del pipeline de IA sobre una sesión: estado, modelo y consumo. */
export const ejecucionIa = pgTable("ejecucion_ia", {
  id: uuid().primaryKey().defaultRandom(),
  procesoId: uuid("proceso_id").notNull().references(() => proceso.id, { onDelete: "cascade" }),
  sesionId: uuid("sesion_id").notNull().references(() => sesion.id, { onDelete: "cascade" }),
  etapa: text().notNull(),
  estado: estadoEjecucionEnum().default("en_curso").notNull(),
  modelo: text().notNull(),
  tokensEntrada: integer("tokens_entrada"),
  tokensSalida: integer("tokens_salida"),
  duracionMs: integer("duracion_ms"),
  error: text(),
  creadoEn: creado(),
});

export const auditoria = pgTable("auditoria", {
  id: uuid().primaryKey().defaultRandom(),
  usuarioCorreo: text("usuario_correo"),
  accion: text().notNull(),
  entidad: text().notNull(),
  entidadId: uuid("entidad_id"),
  detalle: jsonb(),
  creadoEn: creado(),
});
