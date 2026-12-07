import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { BotonEnviar } from "@/components/boton-enviar";
import { Icono } from "@/components/icono";
import { tamanoLegible } from "@/lib/documentos/repositorio";
import { TIPOS_DOCUMENTO, type TipoDocumento } from "@/lib/documentos/tipos";
import { cargarDocumentos } from "@/lib/documentos/servicio";
import { marcarVigencia } from "./acciones";
import { FormularioDocumento } from "./formulario";

async function Documentos({ params }: { params: PageProps<"/areas/[codigo]/documentos">["params"] }) {
  await connection();
  const { codigo } = await params;
  const datos = await cargarDocumentos(codigo);
  if (!datos) notFound();
  const { area, documentos } = datos;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <Link href={`/areas/${area.codigo}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
          <Icono nombre="arrow-left" /> Mapa del área
        </Link>
        <p className="text-lg font-bold text-primario">Documentos del área</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{area.nombre}</h1>
        <p className="max-w-2xl text-texto-suave">
          Manuales, formatos y normas. Los vigentes acompañan a la IA en el levantamiento, en el mapa del área y en las
          entrevistas de Map: así Map no pregunta lo que ya está escrito y la IA muestra dónde lo escrito no coincide con lo
          que se hace.
        </p>
        <Link
          href={`/areas/${area.codigo}/repositorio`}
          className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-5 text-sm font-bold text-primario hover:bg-primario-suave"
        >
          <Icono nombre="file-archive" /> Repositorio del área
        </Link>
      </div>

      <FormularioDocumento codigo={area.codigo} />

      <section className="space-y-3">
        <h2 className="flex items-baseline gap-2 text-[23px] leading-[30px] font-bold text-titulo">
          Documentos <span className="text-base font-medium text-texto-tenue">{documentos.filter((d) => d.vigente).length} vigentes</span>
        </h2>
        {documentos.length ? (
          <ul className="space-y-3">
            {documentos.map((d) => (
              <li key={d.id} className={`space-y-2 rounded-media border border-borde p-4 ${d.vigente ? "" : "opacity-60"}`}>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="rounded-full bg-primario-suave px-3 py-1 text-xs font-bold text-primario">
                    {TIPOS_DOCUMENTO[d.tipo as TipoDocumento]}
                  </span>
                  <p className="min-w-0 flex-1 font-bold text-titulo">{d.titulo}</p>
                  <form action={marcarVigencia.bind(null, area.codigo, d.id, !d.vigente)}>
                    <BotonEnviar
                      enviando="Guardando…"
                      className="h-9 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
                    >
                      {d.vigente ? "Marcar no vigente" : "Marcar vigente"}
                    </BotonEnviar>
                  </form>
                </div>
                <p className="text-sm text-texto-suave">
                  {d.archivo}
                  {d.conArchivo && ` · ${tamanoLegible(d.tamano)}`} · {(d.textoExtraido ?? "").length.toLocaleString("es-CO")} caracteres
                  {d.vigenteDesde && ` · vigente desde ${d.vigenteDesde.toLocaleDateString("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" })}`}
                  {!d.vigente && " · no vigente (la IA no lo usa)"}
                </p>
                {d.conArchivo && (
                  <a
                    href={`/areas/${area.codigo}/repositorio/documentos/${d.id}`}
                    className="inline-flex items-center gap-1.5 text-sm font-bold text-primario hover:text-primario-hover"
                  >
                    <Icono nombre="download" /> Descargar el archivo
                  </a>
                )}
                <details>
                  <summary className="cursor-pointer text-sm font-medium text-primario">Ver el texto extraído</summary>
                  <pre className="mt-2 max-h-80 overflow-y-auto rounded-lg bg-lavanda p-3 font-sans text-sm whitespace-pre-wrap">{d.textoExtraido}</pre>
                </details>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">Aún no hay documentos en esta área.</p>
        )}
      </section>
    </div>
  );
}

export default function PaginaDocumentos(props: PageProps<"/areas/[codigo]/documentos">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando documentos…</p>}>
      <Documentos params={props.params} />
    </Suspense>
  );
}
