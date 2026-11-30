"use client";

import { useActionState, useState } from "react";
import { AgendarReunion, campo } from "@/components/convocatoria/agendar";
import { Icono } from "@/components/icono";
import { enlaceWhatsapp, normalizarCelular, plantillaConvocatoria } from "@/lib/google/mensajes";
import { enviarCorreoConfirmado, guardarContacto, marcarWhatsapp, redactar, type EstadoConvocatoria } from "./acciones";

export type PersonaConvocatoria = {
  personaId: string;
  nombre: string;
  cargo: string;
  correo: string | null;
  telefono: string | null;
  entrevistaId: string | null;
  proceso: string | null;
  enlace: string | null;
};

function Contacto({ codigo, p }: { codigo: string; p: PersonaConvocatoria }) {
  const [estado, accion, guardando] = useActionState<EstadoConvocatoria, FormData>(guardarContacto.bind(null, codigo, p.personaId), null);
  return (
    <form action={accion} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
      <input name="correo" type="email" defaultValue={p.correo ?? ""} placeholder="Correo" aria-label={`Correo de ${p.nombre}`} className={campo} />
      <input name="telefono" type="tel" defaultValue={p.telefono ?? ""} placeholder="Celular (300 123 4567)" aria-label={`Celular de ${p.nombre}`} className={campo} />
      <button type="submit" disabled={guardando} className="h-10 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave disabled:opacity-60">
        {guardando ? "Guardando…" : "Guardar"}
      </button>
      {(estado?.error || estado?.ok) && (
        <p className={`text-sm sm:col-span-3 ${estado.error ? "text-error" : "text-exito"}`}>{estado.error ?? estado.ok}</p>
      )}
    </form>
  );
}

/** Correo por Gmail: editar → revisar (destinatario, asunto y texto) → confirmar y enviar. */
function Correo({ codigo, p, de }: { codigo: string; p: PersonaConvocatoria & { entrevistaId: string; enlace: string }; de: string | null }) {
  const base = plantillaConvocatoria({ nombre: p.nombre, cargo: p.cargo, proceso: p.proceso ?? "el proceso", enlace: p.enlace });
  const [d, setD] = useState({ para: p.correo ?? "", asunto: base.asunto, cuerpo: base.cuerpo });
  const [revisar, setRevisar] = useState(false);
  const [estado, accion, enviando] = useActionState<EstadoConvocatoria, FormData>(enviarCorreoConfirmado.bind(null, codigo, p.entrevistaId), null);
  const [estadoIa, accionIa, redactando] = useActionState<EstadoConvocatoria, FormData>(async (prev, form) => {
    const r = await redactar(codigo, p.entrevistaId, prev, form);
    if (r?.asunto && r.cuerpo) setD((x) => ({ ...x, asunto: r.asunto!, cuerpo: r.cuerpo! }));
    return r;
  }, null);

  if (!de) return <p className="text-sm text-texto-suave">Conecta tu cuenta de Google (arriba) para enviar correos.</p>;
  if (estado?.ok) return <p className="rounded-lg bg-exito-suave px-3 py-2 text-sm text-exito">{estado.ok}</p>;

  if (revisar) {
    return (
      <form action={accion} className="space-y-3">
        <input type="hidden" name="para" value={d.para} />
        <input type="hidden" name="asunto" value={d.asunto} />
        <input type="hidden" name="cuerpo" value={d.cuerpo} />
        <input type="hidden" name="confirmado" value="si" />
        <div className="space-y-2 rounded-baldosa border-2 border-primario bg-pagina p-4 text-sm">
          <p className="font-bold text-titulo">Revisa antes de enviar</p>
          <p>
            <strong>De:</strong> {de}
          </p>
          <p>
            <strong>Para:</strong> {d.para}
          </p>
          <p>
            <strong>Asunto:</strong> {d.asunto}
          </p>
          <pre className="max-h-64 overflow-y-auto rounded-lg bg-lavanda p-3 font-sans whitespace-pre-wrap">{d.cuerpo}</pre>
        </div>
        {estado?.error && <p className="rounded-lg bg-error-suave px-3 py-2 text-sm text-error">{estado.error}</p>}
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => setRevisar(false)} className="h-11 rounded-full border border-primario px-5 text-sm font-bold text-primario">
            Volver a editar
          </button>
          <button
            type="submit"
            disabled={enviando}
            className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-60"
          >
            <Icono nombre="paper-plane" /> {enviando ? "Enviando…" : "Confirmar y enviar"}
          </button>
        </div>
      </form>
    );
  }

  const faltaEnlace = !d.cuerpo.includes(p.enlace);
  return (
    <div className="space-y-3">
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Para
        <input type="email" value={d.para} onChange={(e) => setD({ ...d, para: e.target.value })} className={campo} />
      </label>
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Asunto
        <input value={d.asunto} onChange={(e) => setD({ ...d, asunto: e.target.value })} className={campo} />
      </label>
      <label className="block space-y-1 text-sm font-bold text-titulo">
        Texto
        <textarea rows={9} value={d.cuerpo} onChange={(e) => setD({ ...d, cuerpo: e.target.value })} className={campo} />
      </label>
      {faltaEnlace && <p className="text-sm text-error">El texto debe incluir el enlace de la entrevista: {p.enlace}</p>}
      <form action={accionIa} className="flex flex-wrap items-center gap-2 rounded-baldosa bg-lavanda p-3">
        <input name="clave" type="password" required autoComplete="off" placeholder="Clave del piloto" aria-label="Clave del piloto" className={`${campo} max-w-48`} />
        <button type="submit" disabled={redactando} className="inline-flex h-10 items-center gap-2 rounded-full border border-primario px-4 text-sm font-bold text-primario disabled:opacity-60">
          <Icono nombre="chatbot-alt" /> {redactando ? "Redactando…" : "Redactar con IA"}
        </button>
        {estadoIa?.error && <span className="text-sm text-error">{estadoIa.error}</span>}
      </form>
      <button
        type="button"
        disabled={!d.para.trim() || !d.asunto.trim() || faltaEnlace}
        onClick={() => setRevisar(true)}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover disabled:opacity-50"
      >
        Revisar antes de enviar <Icono nombre="arrow-right" />
      </button>
    </div>
  );
}

/** WhatsApp: Mapeo no envía; abre WhatsApp con el mensaje listo y el analista lo envía. */
function Whatsapp({ codigo, p }: { codigo: string; p: PersonaConvocatoria & { entrevistaId: string; enlace: string } }) {
  const celular = normalizarCelular(p.telefono);
  const primerNombre = p.nombre.split(/\s+/)[0];
  const [texto, setTexto] = useState(
    `Hola, ${primerNombre}. En Excelencia Operativa queremos entender cómo se hace ${p.proceso ?? "el proceso"} y tu experiencia es clave. Te invito a conversar con Map, nuestro entrevistador: puedes hablarle o escribirle a tu ritmo (45 a 60 minutos, se puede pausar). Tu enlace personal: ${p.enlace}`,
  );
  if (!celular) return <p className="text-sm text-texto-suave">Agrega un celular colombiano válido para usar WhatsApp.</p>;
  return (
    <div className="space-y-3">
      <p className="text-sm">
        <strong>Para:</strong> +{celular}
      </p>
      <textarea rows={5} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Mensaje de WhatsApp" className={campo} />
      <a
        href={enlaceWhatsapp(celular, texto)}
        target="_blank"
        rel="noreferrer"
        onClick={() => marcarWhatsapp(codigo, p.entrevistaId, celular)}
        className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover"
      >
        <Icono nombre="external-link-alt" /> Abrir en WhatsApp
      </a>
      <p className="text-xs text-texto-suave">Se abre WhatsApp con el mensaje listo; lo revisas y lo envías tú desde allá.</p>
    </div>
  );
}

export function AccionesPersona({ codigo, p, de }: { codigo: string; p: PersonaConvocatoria; de: string | null }) {
  type Canal = "contacto" | "correo" | "whatsapp" | "meet";
  const [canal, setCanal] = useState<Canal | null>(null);
  const conEntrevista = p.entrevistaId && p.enlace ? { ...p, entrevistaId: p.entrevistaId, enlace: p.enlace } : null;
  const opciones: { id: Canal; texto: string; icono: string }[] = [
    { id: "contacto" as const, texto: "Contacto", icono: "pencil-alt" },
    ...(conEntrevista
      ? [
          { id: "correo" as const, texto: "Correo", icono: "envelope-open" },
          { id: "whatsapp" as const, texto: "WhatsApp", icono: "comment" },
          { id: "meet" as const, texto: "Meet", icono: "calendar-plus" },
        ]
      : []),
  ];

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {opciones.map((o) => (
          <button
            key={o.id}
            type="button"
            aria-pressed={canal === o.id}
            onClick={() => setCanal(canal === o.id ? null : o.id)}
            className={`inline-flex h-9 items-center gap-2 rounded-full px-4 text-sm font-bold ${
              canal === o.id ? "bg-primario text-white" : "border border-borde text-texto-suave hover:bg-lavanda"
            }`}
          >
            <Icono nombre={o.icono} /> {o.texto}
          </button>
        ))}
      </div>
      {canal === "contacto" && <Contacto codigo={codigo} p={p} />}
      {canal === "correo" && conEntrevista && <Correo codigo={codigo} p={conEntrevista} de={de} />}
      {canal === "whatsapp" && conEntrevista && <Whatsapp codigo={codigo} p={conEntrevista} />}
      {canal === "meet" && conEntrevista && (
        <AgendarReunion
          codigoArea={codigo}
          entrevistaId={conEntrevista.entrevistaId}
          tituloInicial={`Conversación sobre ${p.proceso ?? "el proceso"} · ${p.cargo}`}
          descripcionInicial={`Sesión para conversar sobre cómo se hace ${p.proceso ?? "el proceso"}.\n\nSi prefieres hacerlo a tu ritmo, también puedes conversar con Map aquí: ${conEntrevista.enlace}`}
          invitadosIniciales={[p.correo, de].filter((x): x is string => Boolean(x))}
          conectado={Boolean(de)}
        />
      )}
    </div>
  );
}
