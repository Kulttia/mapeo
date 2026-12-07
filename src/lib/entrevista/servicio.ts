import { and, asc, count, desc, eq, ne, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import type { GuionEntrevista, MensajeEntrevista } from "@/db/schema";
import { generarGuion, siguienteTurno } from "@/lib/ia/entrevista";
import { MODELO_IA } from "@/lib/ia/cliente";
import { contextoDelArea } from "@/lib/documentos/servicio";
import { fichaVigente } from "@/lib/levantamiento/servicio";
import { extensionDe, IMAGENES, nombreSeguro, revisarAdjunto, textoDeAdjunto, tipoAdjunto } from "./adjuntos";
import { armarSegmentos, crearToken, ErrorVisible, LIMITES, pantallaEntrevista, primerMensaje, revisarRespuesta, soloLaPregunta, tokenValido } from "./reglas";

const { area, cargo, persona, proceso, entrevista, adjunto, glosario, sesion, transcripcion, segmento, ejecucionIa, auditoria } =
  schema;

// Analista ------------------------------------------------------------------

/** Base de los enlaces de entrevista: MAPEO_URL_PUBLICA o, si falta, el origen de la petición. */
export function enlaceEntrevista(token: string, origen: string) {
  const base = (process.env.MAPEO_URL_PUBLICA || origen).replace(/\/+$/, "");
  return `${base}/entrevista/${token}`;
}

/** Lo que ya se sabe del proceso, en texto, para que el guion no repita lo confirmado. */
async function conocidoDelProceso(procesoId: string) {
  const vigente = await fichaVigente(procesoId);
  if (!vigente) return null;
  const l = vigente.contenido.levantamiento;
  const actividades = l.actividades.map((a) => `- ${a.secuencia} ${a.nombre} (${a.certeza})`).join("\n");
  const abiertos = l.hallazgos.filter((h) => h.estado === "abierto").map((h) => `- ${h.tipo}: ${h.texto}`).join("\n");
  return `Actividades:\n${actividades || "(ninguna)"}\n\nPendientes abiertos:\n${abiertos || "(ninguno)"}`;
}

export async function cargarAreaEntrevistas(codigoArea: string) {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;
  const [cargos, procesos, filas] = await Promise.all([
    db.select().from(cargo).where(eq(cargo.areaId, a.id)).orderBy(asc(cargo.nombre)),
    db.select({ id: proceso.id, codigo: proceso.codigo, nombre: proceso.nombre }).from(proceso).where(eq(proceso.areaId, a.id)).orderBy(asc(proceso.codigo)),
    db
      .select({
        id: entrevista.id,
        token: entrevista.token,
        estado: entrevista.estado,
        ronda: entrevista.ronda,
        mensajes: entrevista.mensajes,
        creadoEn: entrevista.creadoEn,
        completadaEn: entrevista.completadaEn,
        persona: persona.nombre,
        cargo: cargo.nombre,
        proceso: proceso.codigo,
        sesionId: entrevista.sesionId,
      })
      .from(entrevista)
      .innerJoin(persona, eq(entrevista.personaId, persona.id))
      .leftJoin(cargo, eq(persona.cargoId, cargo.id))
      .leftJoin(proceso, eq(entrevista.procesoId, proceso.id))
      .where(eq(persona.areaId, a.id))
      .orderBy(desc(entrevista.creadoEn)),
  ]);
  return { area: a, cargos, procesos, entrevistas: filas };
}

/** Crea la persona y su entrevista con un guion propuesto por la IA. El analista lo revisa antes de convocar. */
export async function crearEntrevista(e: { areaId: string; nombre: string; cargoId: string; procesoId: string; usuario: string | null }) {
  const [c] = await db.select().from(cargo).where(and(eq(cargo.id, e.cargoId), eq(cargo.areaId, e.areaId)));
  const [p] = await db.select().from(proceso).where(and(eq(proceso.id, e.procesoId), eq(proceso.areaId, e.areaId)));
  if (!c) throw new Error("El cargo no pertenece al área.");
  if (!p) throw new Error("El proceso no pertenece al área.");

  const [terminos, docs, conocido] = await Promise.all([
    db.select({ termino: glosario.termino, definicion: glosario.definicion }).from(glosario).where(eq(glosario.areaId, e.areaId)),
    contextoDelArea(e.areaId),
    conocidoDelProceso(p.id),
  ]);
  const r = await generarGuion({
    cargo: { nombre: c.nombre, descripcion: c.descripcion },
    proceso: { codigo: p.codigo, nombre: p.nombre },
    glosario: terminos,
    documentos: docs,
    conocido,
  });

  const [per] = await db.insert(persona).values({ areaId: e.areaId, cargoId: c.id, nombre: e.nombre }).returning();
  const [ent] = await db
    .insert(entrevista)
    .values({
      personaId: per.id,
      procesoId: p.id,
      token: crearToken(),
      guion: r.datos,
      tokensEntrada: r.tokensEntrada,
      tokensSalida: r.tokensSalida,
    })
    .returning();
  await db.insert(auditoria).values({
    usuarioCorreo: e.usuario,
    accion: "crear_entrevista",
    entidad: "entrevista",
    entidadId: ent.id,
    detalle: { cargo: c.nombre, proceso: p.codigo, modelo: r.modelo },
  });
  return ent;
}

export async function cargarEntrevista(id: string) {
  const [fila] = await db
    .select({ entrevista, persona: persona.nombre, cargo: cargo.nombre, area: area.codigo, proceso: proceso.codigo, procesoNombre: proceso.nombre })
    .from(entrevista)
    .innerJoin(persona, eq(entrevista.personaId, persona.id))
    .innerJoin(area, eq(persona.areaId, area.id))
    .leftJoin(cargo, eq(persona.cargoId, cargo.id))
    .leftJoin(proceso, eq(entrevista.procesoId, proceso.id))
    .where(eq(entrevista.id, id));
  if (!fila) return null;
  const archivos = await db
    .select({ id: adjunto.id, nombre: adjunto.nombre, tipo: adjunto.tipo, tamano: adjunto.tamano })
    .from(adjunto)
    .where(eq(adjunto.entrevistaId, id))
    .orderBy(asc(adjunto.creadoEn));
  return { ...fila, adjuntos: archivos };
}

/** Archivo adjunto de una entrevista del área, para que el analista lo descargue. */
export async function adjuntoParaDescargar(codigoArea: string, entrevistaId: string, adjuntoId: string) {
  const [fila] = await db
    .select({ nombre: adjunto.nombre, tipo: adjunto.tipo, contenido: adjunto.contenido })
    .from(adjunto)
    .innerJoin(entrevista, eq(adjunto.entrevistaId, entrevista.id))
    .innerJoin(persona, eq(entrevista.personaId, persona.id))
    .innerJoin(area, eq(persona.areaId, area.id))
    .where(and(eq(adjunto.id, adjuntoId), eq(entrevista.id, entrevistaId), eq(area.codigo, codigoArea)));
  return fila ?? null;
}

/** El analista ajusta el guion. Solo mientras la persona no ha empezado. */
export async function actualizarGuion(id: string, guion: GuionEntrevista, usuario: string | null) {
  const [e] = await db.select().from(entrevista).where(eq(entrevista.id, id));
  if (!e) throw new Error("La entrevista no existe.");
  if (e.estado !== "convocada" || e.mensajes.length) throw new Error("La persona ya empezó la entrevista; el guion no se puede cambiar.");
  await db.update(entrevista).set({ guion }).where(eq(entrevista.id, id));
  await db.insert(auditoria).values({ usuarioCorreo: usuario, accion: "editar_guion", entidad: "entrevista", entidadId: id });
}

// Persona entrevistada (enlace público) -------------------------------------

export async function cargarPorToken(token: string) {
  if (!tokenValido(token)) return null;
  const [fila] = await db
    .select({
      entrevista,
      persona,
      area: area.codigo,
      cargo: cargo.nombre,
      proceso: { codigo: proceso.codigo, nombre: proceso.nombre },
    })
    .from(entrevista)
    .innerJoin(persona, eq(entrevista.personaId, persona.id))
    .innerJoin(area, eq(persona.areaId, area.id))
    .leftJoin(cargo, eq(persona.cargoId, cargo.id))
    .leftJoin(proceso, eq(entrevista.procesoId, proceso.id))
    .where(eq(entrevista.token, token));
  if (!fila || !fila.entrevista.guion || !fila.proceso?.codigo) return null;
  const pantalla = pantallaEntrevista({
    estado: fila.entrevista.estado,
    consentido: Boolean(fila.persona.consentimientoEn),
    mensajes: fila.entrevista.mensajes,
    creadoEn: fila.entrevista.creadoEn,
  });
  return {
    ...fila,
    guion: fila.entrevista.guion,
    proceso: { codigo: fila.proceso.codigo, nombre: fila.proceso.nombre ?? "" },
    cargo: fila.cargo ?? fila.entrevista.guion.cargo,
    pantalla,
  };
}

type Cargada = NonNullable<Awaited<ReturnType<typeof cargarPorToken>>>;

async function exigir(token: string, pantallas: Cargada["pantalla"][]) {
  const c = await cargarPorToken(token);
  if (!c) throw new ErrorVisible("Este enlace no es válido.");
  if (!pantallas.includes(c.pantalla)) throw new ErrorVisible("La entrevista ya no está en ese paso. Recarga la página.");
  return c;
}

/** Sin aceptar el aviso de tratamiento de datos no se guarda nada de la conversación. */
export async function aceptarConsentimiento(token: string) {
  const c = await exigir(token, ["bienvenida"]);
  const ahora = new Date();
  await db.update(persona).set({ consentimientoEn: ahora }).where(eq(persona.id, c.persona.id));
  const mensajes: MensajeEntrevista[] = c.entrevista.mensajes.length
    ? c.entrevista.mensajes
    : [{ rol: "map", texto: primerMensaje(c.guion), en: ahora.toISOString() }];
  await db.update(entrevista).set({ estado: "en_curso", mensajes }).where(eq(entrevista.id, c.entrevista.id));
  await db.insert(auditoria).values({ accion: "consentimiento_entrevista", entidad: "entrevista", entidadId: c.entrevista.id });
}

/**
 * Guarda lo que dijo la persona y pide a Map el siguiente mensaje. Si la IA falla, lo de la
 * persona ya quedó guardado y se puede reintentar sin texto.
 */
export async function responder(token: string, entrada: { texto: string | null; pedirCierre: boolean }) {
  const c = await exigir(token, ["conversacion", "confirmar"]);
  let mensajes = c.entrevista.mensajes;

  // Topes de costo: valen también para "Terminar y ver resumen" y los reintentos.
  if (mensajes.length >= LIMITES.mensajes || c.entrevista.tokensEntrada + c.entrevista.tokensSalida >= LIMITES.tokens) {
    throw new ErrorVisible("La entrevista llegó a su límite. Gracias por tu tiempo; el equipo revisará lo que conversamos.");
  }
  if (entrada.pedirCierre && mensajes.at(-1)?.cierre) return; // Ya hay un resumen esperando confirmación.

  if (entrada.texto !== null) {
    if (mensajes.at(-1)?.rol === "persona") throw new ErrorVisible("Espera a que Map responda antes de enviar otra respuesta.");
    const r = revisarRespuesta(entrada.texto, mensajes.length);
    if ("error" in r) throw new ErrorVisible(r.error);
    const previos = mensajes.length;
    mensajes = [...mensajes, { rol: "persona", texto: r.texto, en: new Date().toISOString() }];
    await guardarSiNoCambio(c.entrevista.id, previos, { mensajes });
  } else if (!entrada.pedirCierre && mensajes.at(-1)?.rol !== "persona") {
    return; // Ya respondió Map; no hay nada que reintentar.
  }

  await turnoDeMap(c, mensajes, { pedirCierre: entrada.pedirCierre });
}

/** Pide a Map su siguiente mensaje y lo guarda (con el consumo de IA). */
async function turnoDeMap(
  c: Cargada,
  mensajes: MensajeEntrevista[],
  opciones: { pedirCierre: boolean; adjuntoNuevo?: { nombre: string; texto: string | null; imagen: { mediaType: string; base64: string } | null } },
) {
  const archivos = await db
    .select({ id: adjunto.id, nombre: adjunto.nombre, texto: adjunto.textoExtraido })
    .from(adjunto)
    .where(eq(adjunto.entrevistaId, c.entrevista.id))
    .orderBy(asc(adjunto.creadoEn));
  const r = await siguienteTurno({
    guion: c.guion,
    proceso: c.proceso,
    mensajes: mensajes.map(({ rol, texto }) => ({ rol, texto })),
    pedirCierre: opciones.pedirCierre,
    documentos: await contextoDelArea(c.persona.areaId),
    adjuntos: archivos.map((a) => ({ nombre: a.nombre, texto: a.texto })),
    adjuntoNuevo: opciones.adjuntoNuevo,
  });
  const previos = mensajes.length;
  const nuevo: MensajeEntrevista = { rol: "map", texto: r.datos.mensaje, en: new Date().toISOString() };
  if (r.datos.cierre) nuevo.cierre = true;
  if (r.datos.pideArchivo && !r.datos.cierre) nuevo.pideArchivo = true;
  if (r.datos.sugierePausa && !r.datos.cierre) nuevo.sugierePausa = true;
  await guardarSiNoCambio(c.entrevista.id, previos, {
    mensajes: [...mensajes, nuevo],
    tokensEntrada: sql`${entrevista.tokensEntrada} + ${r.tokensEntrada}`,
    tokensSalida: sql`${entrevista.tokensSalida} + ${r.tokensSalida}`,
  });
}

/**
 * La persona adjunta un archivo (Excel, foto, pantallazo, PDF, Word): se guarda, se lee su
 * texto y Map pregunta por lo que muestra. Las imágenes Map las ve en ese turno.
 */
export async function subirAdjunto(token: string, archivo: { nombre: string; tipo: string; datos: Uint8Array }) {
  const c = await exigir(token, ["conversacion", "confirmar"]);
  let mensajes = c.entrevista.mensajes;
  if (mensajes.at(-1)?.rol === "persona") throw new ErrorVisible("Espera a que Map responda antes de adjuntar.");
  if (mensajes.length >= LIMITES.mensajes || c.entrevista.tokensEntrada + c.entrevista.tokensSalida >= LIMITES.tokens) {
    throw new ErrorVisible("La entrevista llegó a su límite.");
  }
  const [{ total }] = await db.select({ total: count(adjunto.id) }).from(adjunto).where(eq(adjunto.entrevistaId, c.entrevista.id));
  const nombre = nombreSeguro(archivo.nombre);
  const problema = revisarAdjunto(nombre, archivo.datos.byteLength, Number(total));
  if (problema) throw new ErrorVisible(problema);

  let texto: string | null;
  try {
    texto = await textoDeAdjunto(nombre, archivo.datos);
  } catch (err) {
    throw new ErrorVisible(err instanceof Error ? err.message : "No se pudo leer el archivo.");
  }
  const esImagen = tipoAdjunto(nombre) === "imagen";
  const base64 = Buffer.from(archivo.datos).toString("base64");
  const mediaType = esImagen ? IMAGENES[extensionDe(nombre) as keyof typeof IMAGENES] : archivo.tipo || "application/octet-stream";

  const [a] = await db
    .insert(adjunto)
    .values({ entrevistaId: c.entrevista.id, nombre, tipo: mediaType, ruta: "base", tamano: archivo.datos.byteLength, contenido: base64, textoExtraido: texto })
    .returning();
  const previos = mensajes.length;
  mensajes = [...mensajes, { rol: "persona", texto: `Adjunté el archivo «${nombre}».`, en: new Date().toISOString(), adjuntoId: a.id }];
  await guardarSiNoCambio(c.entrevista.id, previos, { mensajes });
  await turnoDeMap(c, mensajes, {
    pedirCierre: false,
    adjuntoNuevo: { nombre, texto, imagen: esImagen ? { mediaType, base64 } : null },
  });
}

/** Pausa la entrevista: Map se despide y la persona vuelve al mismo enlace cuando pueda. */
export async function pausar(token: string, retomarEn: Date | null) {
  const c = await exigir(token, ["conversacion", "confirmar"]);
  const mensajes = c.entrevista.mensajes;
  const cuando = retomarEn
    ? ` Te espero el ${retomarEn.toLocaleString("es-CO", { weekday: "long", day: "numeric", month: "long", hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" }).replace(/\.$/, "")}.`
    : "";
  const nuevo: MensajeEntrevista = {
    rol: "map",
    texto: `Listo, dejamos aquí. Cuando puedas, vuelve a este mismo enlace y seguimos donde íbamos.${cuando}`,
    en: new Date().toISOString(),
    pausa: true,
  };
  await guardarSiNoCambio(c.entrevista.id, mensajes.length, { mensajes: [...mensajes, nuevo], retomarEn });
}

/** Retoma una entrevista pausada: Map saluda y repite la última pregunta que había hecho. */
export async function retomar(token: string) {
  const c = await exigir(token, ["pausada"]);
  const mensajes = c.entrevista.mensajes;
  const ultimaPregunta = [...mensajes].reverse().find((m) => m.rol === "map" && !m.pausa)?.texto;
  const nuevo: MensajeEntrevista = {
    rol: "map",
    texto: ultimaPregunta ? `Qué bueno que volviste. Seguimos donde íbamos: ${soloLaPregunta(ultimaPregunta)}` : "Qué bueno que volviste. ¿Seguimos?",
    en: new Date().toISOString(),
  };
  await guardarSiNoCambio(c.entrevista.id, mensajes.length, { mensajes: [...mensajes, nuevo], retomarEn: null });
}

/**
 * Escritura optimista: solo guarda si la conversación sigue con el mismo número de mensajes
 * que se leyó. Así dos peticiones simultáneas no se pisan ni duplican respuestas.
 */
type CambiosEntrevista = {
  mensajes: MensajeEntrevista[];
  retomarEn?: Date | null;
  tokensEntrada?: SQL;
  tokensSalida?: SQL;
};

async function guardarSiNoCambio(id: string, mensajesLeidos: number, valores: CambiosEntrevista) {
  const r = await db
    .update(entrevista)
    .set(valores)
    .where(and(eq(entrevista.id, id), sql`jsonb_array_length(${entrevista.mensajes}) = ${mensajesLeidos}`))
    .returning();
  if (!r.length) throw new ErrorVisible("La conversación cambió mientras tanto. Recarga la página para seguir.");
}

/**
 * La persona confirma el resumen: la conversación se guarda como transcripción de una
 * sesión nueva del proceso (origen "entrevista") y sigue el flujo normal de levantamiento.
 */
export async function completarEntrevista(token: string) {
  const c = await exigir(token, ["confirmar"]);
  const e = c.entrevista;
  // Reclama la entrevista antes de crear la sesión: dos confirmaciones simultáneas no crean dos.
  const reclamada = await db
    .update(entrevista)
    .set({ estado: "completada", completadaEn: new Date() })
    .where(and(eq(entrevista.id, e.id), ne(entrevista.estado, "completada")))
    .returning();
  if (!reclamada.length) throw new ErrorVisible("Esta entrevista ya quedó guardada.");
  try {
    return await guardarComoSesion(c);
  } catch (err) {
    await db.update(entrevista).set({ estado: "en_curso", completadaEn: null }).where(eq(entrevista.id, e.id));
    throw err;
  }
}

async function guardarComoSesion(c: Cargada) {
  const e = c.entrevista;
  // Lo que se pudo leer de cada archivo adjunto entra a la transcripción, para el levantamiento.
  const archivos = await db
    .select({ id: adjunto.id, nombre: adjunto.nombre, texto: adjunto.textoExtraido })
    .from(adjunto)
    .where(eq(adjunto.entrevistaId, e.id));
  const textoArchivo = new Map(archivos.map((a) => [a.id, a]));
  const conArchivos = e.mensajes.map((m) => {
    const a = m.adjuntoId ? textoArchivo.get(m.adjuntoId) : undefined;
    if (!a?.texto) return m;
    return { ...m, texto: `${m.texto} Contenido del archivo «${a.nombre}»: ${a.texto.slice(0, 4000)}` };
  });
  const segmentos = armarSegmentos(conArchivos, c.cargo);

  const [ultima] = await db
    .select({ numero: sesion.numero })
    .from(sesion)
    .where(eq(sesion.procesoId, e.procesoId!))
    .orderBy(desc(sesion.numero))
    .limit(1);
  const [s] = await db
    .insert(sesion)
    .values({
      procesoId: e.procesoId!,
      numero: (ultima?.numero ?? 0) + 1,
      titulo: `Entrevista con Map · ${c.cargo}${e.ronda > 1 ? ` (ronda ${e.ronda})` : ""}`,
      fecha: new Date(e.mensajes[0]?.en ?? Date.now()),
      origen: "entrevista",
      participantes: [c.cargo, "Map"],
    })
    .returning();
  const [tr] = await db
    .insert(transcripcion)
    .values({
      sesionId: s.id,
      nombreArchivo: `entrevista-map-${s.numero}.txt`,
      formato: "entrevista",
      duracionSegundos: segmentos.at(-1)?.fin ?? 0,
    })
    .returning();
  for (let i = 0; i < segmentos.length; i += 200) {
    await db.insert(segmento).values(segmentos.slice(i, i + 200).map((x) => ({ ...x, transcripcionId: tr.id })));
  }
  await db.update(entrevista).set({ sesionId: s.id }).where(eq(entrevista.id, e.id));
  // El consumo de la conversación queda junto al de las demás corridas de IA.
  await db.insert(ejecucionIa).values({
    procesoId: e.procesoId!,
    sesionId: s.id,
    etapa: "entrevista",
    estado: "completada",
    modelo: MODELO_IA,
    tokensEntrada: e.tokensEntrada,
    tokensSalida: e.tokensSalida,
  });
  await db.insert(auditoria).values({
    accion: "completar_entrevista",
    entidad: "sesion",
    entidadId: s.id,
    detalle: { entrevista: e.id, mensajes: e.mensajes.length },
  });
  return { procesoId: e.procesoId!, sesionNumero: s.numero };
}
