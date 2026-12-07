import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { cargarAreaEntrevistas } from "@/lib/entrevista/servicio";
import { ESTADO_ENTREVISTA, estadoVisible } from "./estados";
import { FormularioEntrevista } from "./formulario";

export const maxDuration = 120;

async function Entrevistas({ params }: { params: PageProps<"/areas/[codigo]/entrevistas">["params"] }) {
  await connection();
  const { codigo } = await params;
  const datos = await cargarAreaEntrevistas(codigo);
  if (!datos) notFound();
  const { area, cargos, procesos, entrevistas } = datos;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <Link
          href={`/areas/${area.codigo}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover"
        >
          <Icono nombre="arrow-left" /> Mapa del área
        </Link>
        <p className="text-lg font-bold text-primario">Entrevistas con Map</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{area.nombre}</h1>
        <p className="max-w-2xl text-texto-suave">
          Map entrevista a cada persona del área con un guion según su cargo. Cada entrevista completada entra al proceso
          como una sesión más y la IA la suma al levantamiento para que lo revises.
        </p>
      </div>

      <FormularioEntrevista
        codigoArea={area.codigo}
        cargos={cargos.map((c) => ({ id: c.id, nombre: c.nombre }))}
        procesos={procesos.map((p) => ({ id: p.id, nombre: `${p.codigo} · ${p.nombre}` }))}
      />

      <section className="space-y-3">
        <h2 className="flex items-baseline gap-2 text-[23px] leading-[30px] font-bold text-titulo">
          Entrevistas <span className="text-base font-medium text-texto-tenue">{entrevistas.length}</span>
        </h2>
        {entrevistas.length ? (
          <ul className="divide-y divide-borde rounded-media border border-borde">
            {entrevistas.map((e) => {
              const estado = ESTADO_ENTREVISTA[estadoVisible(e)];
              const respuestas = e.mensajes.filter((m) => m.rol === "persona").length;
              return (
                <li key={e.id}>
                  <Link
                    href={`/areas/${area.codigo}/entrevistas/${e.id}`}
                    className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 hover:bg-lavanda"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-titulo">{e.persona}</p>
                      <p className="text-sm text-texto-suave">
                        {e.cargo ?? "Sin cargo"} · {e.proceso ?? "Sin proceso"}
                        {e.ronda > 1 && ` · ronda ${e.ronda}`}
                      </p>
                    </div>
                    <span className="text-sm text-texto-suave">{respuestas} respuestas</span>
                    <span className={`rounded-full px-3 py-1 text-xs font-bold ${estado.clase}`}>{estado.texto}</span>
                    <Icono nombre="arrow-right" className="text-primario" />
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">Aún no hay entrevistas en esta área.</p>
        )}
      </section>
    </div>
  );
}

export default function PaginaEntrevistas(props: PageProps<"/areas/[codigo]/entrevistas">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando entrevistas…</p>}>
      <Entrevistas params={props.params} />
    </Suspense>
  );
}
