import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import { crearReunion, enviarCorreo } from "@/lib/google/api";
import { correoValido, fechaBogota, normalizarCelular } from "@/lib/google/mensajes";
import { conexionDe, googleConfigurado } from "@/lib/google/oauth";
import { fichaVigente } from "@/lib/levantamiento/servicio";

const { area, cargo, persona, entrevista, envio, proceso, auditoria } = schema;

export async function cargarConvocatoria(codigoArea: string, usuario: string | null) {
  const [a] = await db.select().from(area).where(eq(area.codigo, codigoArea));
  if (!a) return null;

  const filas = await db
    .select({
      personaId: persona.id,
      nombre: persona.nombre,
      correo: persona.correo,
      telefono: persona.telefono,
      cargo: cargo.nombre,
      entrevistaId: entrevista.id,
      token: entrevista.token,
      estado: entrevista.estado,
      enviadaEn: entrevista.enviadaEn,
      mensajes: entrevista.mensajes,
      proceso: proceso.nombre,
      procesoCodigo: proceso.codigo,
    })
    .from(persona)
    .leftJoin(cargo, eq(persona.cargoId, cargo.id))
    .leftJoin(entrevista, eq(entrevista.personaId, persona.id))
    .leftJoin(proceso, eq(entrevista.procesoId, proceso.id))
    .where(eq(persona.areaId, a.id))
    .orderBy(persona.nombre, desc(entrevista.creadoEn));

  // Una fila por persona: su entrevista más reciente.
  const porPersona = new Map<string, (typeof filas)[number]>();
  for (const f of filas) if (!porPersona.has(f.personaId)) porPersona.set(f.personaId, f);
  const personas = [...porPersona.values()];

  const ids = personas.flatMap((p) => (p.entrevistaId ? [p.entrevistaId] : []));
  const [envios, historial] = await Promise.all([
    ids.length ? db.select().from(envio).where(inArray(envio.entrevistaId, ids)).orderBy(desc(envio.creadoEn)) : [],
    db.select().from(envio).where(eq(envio.areaId, a.id)).orderBy(desc(envio.creadoEn)).limit(30),
  ]);
  const conexion = usuario ? await conexionDe(usuario) : null;

  return {
    area: a,
    personas: personas.map((p) => ({
      ...p,
      respuestas: (p.mensajes ?? []).filter((m) => m.rol === "persona").length,
      envios: envios.filter((e) => e.entrevistaId === p.entrevistaId),
    })),
    historial,
    google: { configurado: googleConfigurado(), correo: conexion?.correo ?? null },
  };
}

export async function actualizarContacto(e: { personaId: string; areaId: string; correo: string; telefono: string; usuario: string | null }) {
  const c = e.correo.trim().toLowerCase();
  const t = e.telefono.trim();
  if (c && !correoValido(c)) throw new Error("El correo no es válido.");
  if (t && !normalizarCelular(t)) throw new Error("El celular debe ser colombiano, de 10 dígitos y empezar por 3.");
  const r = await db
    .update(persona)
    .set({ correo: c || null, telefono: t || null })
    .where(and(eq(persona.id, e.personaId), eq(persona.areaId, e.areaId)))
    .returning();
  if (!r.length) throw new Error("La persona no pertenece a esta área.");
  await db.insert(auditoria).values({ usuarioCorreo: e.usuario, accion: "editar_contacto", entidad: "persona", entidadId: e.personaId });
}

async function entrevistaDeArea(entrevistaId: string, areaId: string) {
  const [e] = await db
    .select({ entrevista, persona })
    .from(entrevista)
    .innerJoin(persona, eq(entrevista.personaId, persona.id))
    .where(and(eq(entrevista.id, entrevistaId), eq(persona.areaId, areaId)));
  if (!e) throw new Error("La entrevista no pertenece a esta área.");
  return e;
}

/** Envía el enlace por Gmail. Solo se llama después de la confirmación en pantalla. */
export async function enviarEnlacePorCorreo(e: {
  usuario: string;
  areaId: string;
  entrevistaId: string;
  para: string;
  asunto: string;
  cuerpo: string;
}) {
  const { entrevista: ent } = await entrevistaDeArea(e.entrevistaId, e.areaId);
  if (!e.cuerpo.includes(`/entrevista/${ent.token}`)) throw new Error("El texto debe incluir el enlace de la entrevista.");
  const registro = { areaId: e.areaId, entrevistaId: e.entrevistaId, usuario: e.usuario, canal: "correo" as const, destinatarios: [e.para], asunto: e.asunto };
  try {
    await enviarCorreo(e.usuario, { para: e.para, asunto: e.asunto, cuerpo: e.cuerpo });
  } catch (err) {
    await db.insert(envio).values({ ...registro, estado: "error" });
    throw err;
  }
  await db.insert(envio).values({ ...registro, estado: "enviado" });
  await db.update(entrevista).set({ enviadaEn: new Date() }).where(eq(entrevista.id, e.entrevistaId));
}

/** WhatsApp no se envía desde Mapeo: el analista lo abre en su WhatsApp. Queda en el historial. */
export async function registrarWhatsapp(e: { usuario: string | null; areaId: string; entrevistaId: string; celular: string }) {
  await entrevistaDeArea(e.entrevistaId, e.areaId);
  await db.insert(envio).values({
    areaId: e.areaId,
    entrevistaId: e.entrevistaId,
    usuario: e.usuario,
    canal: "whatsapp",
    destinatarios: [e.celular],
    estado: "abierto en WhatsApp",
  });
  await db.update(entrevista).set({ enviadaEn: new Date() }).where(eq(entrevista.id, e.entrevistaId));
}

/** Crea la reunión de Meet. Solo se llama después de la confirmación en pantalla. */
export async function agendarReunion(e: {
  usuario: string;
  areaId: string;
  entrevistaId: string | null;
  titulo: string;
  descripcion: string;
  fecha: string;
  hora: string;
  minutos: number;
  invitados: string[];
}) {
  if (e.entrevistaId) await entrevistaDeArea(e.entrevistaId, e.areaId);
  const inicio = fechaBogota(e.fecha, e.hora);
  if (inicio.getTime() < Date.now()) throw new Error("La reunión debe quedar en el futuro.");
  const r = await crearReunion(e.usuario, {
    titulo: e.titulo,
    descripcion: e.descripcion,
    inicio,
    minutos: e.minutos,
    invitados: e.invitados,
    idSolicitud: randomUUID(),
  });
  await db.insert(envio).values({
    areaId: e.areaId,
    entrevistaId: e.entrevistaId,
    usuario: e.usuario,
    canal: "meet",
    destinatarios: e.invitados,
    asunto: e.titulo,
    estado: "reunión creada",
    enlace: r.enlaceMeet ?? r.enlaceEvento,
    programadaPara: inicio,
    minutos: e.minutos,
  });
  return r;
}

/** Agenda de una sesión de seguimiento: los pendientes abiertos del levantamiento vigente. */
export async function agendaSeguimiento(procesoId: string) {
  const vigente = await fichaVigente(procesoId);
  const abiertos = vigente?.contenido.levantamiento.hallazgos.filter((h) => h.estado === "abierto") ?? [];
  if (!abiertos.length) return "Revisar el levantamiento del proceso y cerrar lo que falte.";
  return ["Pendientes abiertos del levantamiento:", ...abiertos.slice(0, 25).map((h) => `- ${h.texto}`)].join("\n");
}
