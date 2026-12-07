import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { cargarEntrevista, enlaceEntrevista } from "@/lib/entrevista/servicio";
import { origenActual } from "@/lib/origen";
import { ESTADO_ENTREVISTA, estadoVisible } from "../estados";
import { CopiarEnlace, EditorGuion } from "./editor";

async function Detalle({ params }: { params: PageProps<"/areas/[codigo]/entrevistas/[id]">["params"] }) {
  await connection();
  const { codigo, id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const fila = await cargarEntrevista(id);
  if (!fila || fila.area !== codigo) notFound();
  const e = fila.entrevista;
  const estado = ESTADO_ENTREVISTA[estadoVisible(e)];
  const editable = e.estado === "convocada" && e.mensajes.length === 0;
  const enlace = enlaceEntrevista(e.token, await origenActual());

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link
          href={`/areas/${codigo}/entrevistas`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover"
        >
          <Icono nombre="arrow-left" /> Entrevistas
        </Link>
        <p className="text-lg font-bold text-primario">{fila.cargo ?? "Sin cargo"}</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{fila.persona}</h1>
        <p className="flex flex-wrap items-center gap-3 text-texto-suave">
          <span className={`rounded-full px-3 py-1 text-xs font-bold ${estado.clase}`}>{estado.texto}</span>
          {fila.proceso && (
            <Link href={`/procesos/${fila.proceso}`} className="font-medium text-primario hover:text-primario-hover">
              {fila.proceso} · {fila.procesoNombre}
            </Link>
          )}
          <span className="text-sm">
            IA: {e.tokensEntrada.toLocaleString("es-CO")} tokens de entrada · {e.tokensSalida.toLocaleString("es-CO")} de salida
          </span>
        </p>
      </div>

      {e.estado !== "completada" && e.estado !== "vencida" && (
        <section className="space-y-3 rounded-media border border-borde p-5">
          <h2 className="flex items-center gap-2 font-bold text-titulo">
            <Icono nombre="link" className="text-primario" /> Enlace para la persona
          </h2>
          <p className="text-sm text-texto-suave">
            Es personal: quien lo tenga puede responder la entrevista. Compártelo solo con {fila.persona}. Para enviarlo
            por correo o WhatsApp, usa la{" "}
            <Link href={`/areas/${codigo}/convocatoria`} className="font-medium text-primario hover:text-primario-hover">
              convocatoria
            </Link>
            .
          </p>
          <CopiarEnlace enlace={enlace} />
        </section>
      )}

      {e.estado === "completada" && fila.proceso && (
        <p className="rounded-media bg-exito-suave p-5 text-sm text-exito">
          <Icono nombre="check-circle" className="mr-2" />
          La entrevista entró como una sesión de{" "}
          <Link href={`/procesos/${fila.proceso}`} className="font-bold underline">
            {fila.proceso}
          </Link>
          . Revisa ahí lo que la IA propuso.
        </p>
      )}

      {e.guion && (
        <section className="space-y-3">
          <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Guion</h2>
          {editable ? (
            <EditorGuion id={e.id} guion={e.guion} />
          ) : (
            <div className="space-y-3 rounded-media bg-lavanda p-5">
              <p className="text-sm text-texto-suave">La persona ya empezó: el guion queda como estaba.</p>
              <p>{e.guion.proposito}</p>
              <ol className="list-decimal space-y-1 pl-5 text-sm">
                {e.guion.preguntas.map((p, i) => (
                  <li key={i}>
                    <strong className="text-titulo">{p.tema}.</strong> {p.pregunta}
                  </li>
                ))}
              </ol>
            </div>
          )}
        </section>
      )}

      {e.retomarEn && estadoVisible(e) === "pausada" && (
        <p className="rounded-media bg-info-suave p-4 text-sm text-info">
          <Icono nombre="pause-circle" className="mr-2" />
          En pausa. La persona dijo que retomaría el{" "}
          {e.retomarEn.toLocaleString("es-CO", { dateStyle: "full", timeStyle: "short", timeZone: "America/Bogota" }).replace(/\.$/, "")}.
        </p>
      )}

      {fila.adjuntos.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Archivos que adjuntó</h2>
          <ul className="space-y-2">
            {fila.adjuntos.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-3 rounded-baldosa border border-borde p-3 text-sm">
                <Icono nombre="paperclip" className="text-primario" />
                <span className="min-w-0 flex-1 font-medium text-titulo">{a.nombre}</span>
                <span className="text-texto-tenue">{(a.tamano / 1024).toLocaleString("es-CO", { maximumFractionDigits: 0 })} KB</span>
                <a
                  href={`/areas/${codigo}/entrevistas/${e.id}/adjuntos/${a.id}`}
                  className="inline-flex h-9 items-center gap-2 rounded-full border border-primario px-4 font-bold text-primario hover:bg-primario-suave"
                >
                  <Icono nombre="arrow-down" /> Descargar
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      {e.mensajes.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Conversación</h2>
          <ol className="space-y-2">
            {e.mensajes.map((m, i) => (
              <li key={i} className={`rounded-baldosa p-3 text-sm ${m.rol === "map" ? "bg-lavanda" : "bg-primario-suave"}`}>
                <p className="text-xs font-bold text-texto-suave">
                  {m.rol === "map" ? "Map" : fila.persona} ·{" "}
                  {new Date(m.en).toLocaleTimeString("es-CO", { hour: "2-digit", minute: "2-digit", timeZone: "America/Bogota" })}
                </p>
                <p className="whitespace-pre-line">{m.texto}</p>
              </li>
            ))}
          </ol>
        </section>
      )}
    </div>
  );
}

export default function PaginaEntrevista(props: PageProps<"/areas/[codigo]/entrevistas/[id]">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando entrevista…</p>}>
      <Detalle params={props.params} />
    </Suspense>
  );
}
