import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BotonEnviar } from "@/components/boton-enviar";
import { Icono } from "@/components/icono";
import { cargarConvocatoria } from "@/lib/convocatoria/servicio";
import { enlaceEntrevista } from "@/lib/entrevista/servicio";
import { usuarioActual } from "@/lib/google/sesion";
import { origenActual } from "@/lib/origen";
import { ESTADO_ENTREVISTA, estadoVisible } from "../entrevistas/estados";
import { desconectarGoogle } from "./acciones";
import { AccionesPersona } from "./persona";

const AVISO_GOOGLE: Record<string, { texto: string; clase: string }> = {
  conectado: { texto: "Tu cuenta de Google quedó conectada.", clase: "bg-exito-suave text-exito" },
  cancelado: { texto: "Cancelaste la conexión con Google.", clase: "bg-alerta-suave text-alerta" },
  error: { texto: "No se pudo conectar con Google. Intenta de nuevo.", clase: "bg-error-suave text-error" },
};

const CANAL: Record<string, string> = { correo: "Correo", whatsapp: "WhatsApp", meet: "Meet" };

function fecha(d: Date) {
  return d.toLocaleString("es-CO", { dateStyle: "medium", timeStyle: "short", timeZone: "America/Bogota" });
}

async function Convocatoria({ params, searchParams }: Pick<PageProps<"/areas/[codigo]/convocatoria">, "params" | "searchParams">) {
  await connection();
  const { codigo } = await params;
  const { google: avisoGoogle } = await searchParams;
  const usuario = await usuarioActual();
  const datos = await cargarConvocatoria(codigo, usuario);
  if (!datos) notFound();
  const { area, personas, historial, google } = datos;
  const origen = await origenActual();
  const aviso = typeof avisoGoogle === "string" ? AVISO_GOOGLE[avisoGoogle] : undefined;
  const sinResponder = personas.filter((p) => p.estado && p.estado !== "completada").length;
  const completadas = personas.filter((p) => p.estado === "completada").length;
  const cuenta = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <Link href={`/areas/${area.codigo}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
          <Icono nombre="arrow-left" /> Mapa del área
        </Link>
        <p className="text-lg font-bold text-primario">Convocatoria</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{area.nombre}</h1>
        <p className="max-w-2xl text-texto-suave">
          Envía a cada persona su enlace de entrevista por correo o WhatsApp, o agenda una sesión en Google Meet. Nada sale
          sin que veas destinatarios y contenido y confirmes.
        </p>
        <p className="text-sm text-texto-suave">
          {cuenta(personas.length, "persona", "personas")} · {cuenta(completadas, "completada", "completadas")} ·{" "}
          {sinResponder} sin terminar ·{" "}
          <Link href={`/areas/${area.codigo}/entrevistas`} className="font-medium text-primario">
            crear entrevistas
          </Link>
        </p>
      </div>

      {aviso && <p className={`rounded-lg px-4 py-3 text-sm ${aviso.clase}`}>{aviso.texto}</p>}

      <section className="flex flex-wrap items-center gap-3 rounded-media bg-lavanda p-5">
        <Icono nombre="envelope-open" className="text-xl text-primario" />
        {!google.configurado ? (
          <p className="min-w-56 flex-1 text-sm text-texto-suave">
            Gmail y Calendar no están configurados en este entorno (faltan GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET o
            MAPEO_CIFRADO_TOKENS). WhatsApp sí funciona.
          </p>
        ) : google.correo ? (
          <>
            <p className="min-w-56 flex-1 text-sm">
              Correos y reuniones salen de <strong>{google.correo}</strong>.
            </p>
            <form action={desconectarGoogle}>
              <BotonEnviar
                enviando="Desconectando…"
                className="h-10 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
              >
                Desconectar
              </BotonEnviar>
            </form>
          </>
        ) : (
          <>
            <p className="min-w-56 flex-1 text-sm text-texto-suave">
              Conecta tu cuenta de Google para enviar correos y crear reuniones. Mapeo solo pide enviar correo (no leerlo) y
              crear eventos.
            </p>
            <a
              href={`/api/google/conectar?desde=${encodeURIComponent(`/areas/${area.codigo}/convocatoria`)}`}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primario px-5 text-sm font-bold text-white hover:bg-primario-hover"
            >
              Conectar Google
            </a>
          </>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Personas</h2>
        {personas.length ? (
          <ul className="divide-y divide-borde rounded-media border border-borde">
            {personas.map((p) => {
              const estado = p.estado ? ESTADO_ENTREVISTA[estadoVisible({ estado: p.estado, mensajes: p.mensajes })] : null;
              const ultimo = p.envios[0];
              return (
                <li key={p.personaId} className="space-y-3 p-4">
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-titulo">{p.nombre}</p>
                      <p className="text-sm text-texto-suave">
                        {p.cargo ?? "Sin cargo"}
                        {p.procesoCodigo && ` · ${p.procesoCodigo}`}
                        {p.correo && ` · ${p.correo}`}
                        {p.telefono && ` · ${p.telefono}`}
                      </p>
                      <p className="text-xs text-texto-tenue">
                        {ultimo
                          ? `${CANAL[ultimo.canal]}: ${ultimo.estado} el ${fecha(ultimo.creadoEn)}`
                          : p.entrevistaId
                            ? "Aún no se le ha enviado el enlace"
                            : "Sin entrevista"}
                        {p.respuestas > 0 && ` · ${p.respuestas} respuestas`}
                      </p>
                    </div>
                    {estado && (
                      <span className={`rounded-full px-3 py-1 text-xs font-bold ${estado.clase}`}>
                        {p.estado === "convocada" && !p.enviadaEn ? "Sin enviar" : p.estado === "convocada" ? "Sin responder" : estado.texto}
                      </span>
                    )}
                  </div>
                  <AccionesPersona
                    codigo={area.codigo}
                    de={google.correo}
                    p={{
                      personaId: p.personaId,
                      nombre: p.nombre,
                      cargo: p.cargo ?? "su cargo",
                      correo: p.correo,
                      telefono: p.telefono,
                      entrevistaId: p.estado && p.estado !== "completada" && p.estado !== "vencida" ? p.entrevistaId : null,
                      proceso: p.proceso,
                      enlace: p.token ? enlaceEntrevista(p.token, origen) : null,
                    }}
                  />
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">
            Aún no hay personas en esta área. Créalas desde{" "}
            <Link href={`/areas/${area.codigo}/entrevistas`} className="font-bold text-primario">
              Entrevistas con Map
            </Link>
            .
          </p>
        )}
      </section>

      {historial.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Historial de envíos</h2>
          <ul className="space-y-2 text-sm">
            {historial.map((e) => (
              <li key={e.id} className="flex flex-wrap gap-x-3 rounded-baldosa bg-baldosa px-4 py-2">
                <span className="font-bold text-titulo">{CANAL[e.canal]}</span>
                <span>{e.estado}</span>
                <span className="text-texto-suave">{e.destinatarios.join(", ")}</span>
                {e.asunto && <span className="text-texto-suave">«{e.asunto}»</span>}
                <span className="ml-auto text-texto-tenue">{fecha(e.creadoEn)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export default function PaginaConvocatoria(props: PageProps<"/areas/[codigo]/convocatoria">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando convocatoria…</p>}>
      <Convocatoria params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
