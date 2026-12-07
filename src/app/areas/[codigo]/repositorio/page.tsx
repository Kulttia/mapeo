import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { filtrarRepositorio, FORMATOS, fragmento, leerFiltros, tamanoLegible, type Formato } from "@/lib/documentos/repositorio";
import { cargarRepositorio } from "@/lib/documentos/servicio";
import { TIPOS_DOCUMENTO, type TipoDocumento } from "@/lib/documentos/tipos";

type Props = PageProps<"/areas/[codigo]/repositorio">;

const campo =
  "h-11 w-full rounded-lg border border-borde-input bg-pagina px-3 text-sm outline-none focus:border-primario focus:ring-2 focus:ring-primario/20";

const fecha = (d: Date) => d.toLocaleDateString("es-CO", { dateStyle: "medium", timeZone: "America/Bogota" });

async function Repositorio({ params, searchParams }: { params: Props["params"]; searchParams: Props["searchParams"] }) {
  await connection();
  const { codigo } = await params;
  const datos = await cargarRepositorio(codigo);
  if (!datos) notFound();
  const { area, archivos, procesos } = datos;
  const filtros = leerFiltros(await searchParams);
  const lista = filtrarRepositorio(archivos, filtros);
  const hayFiltros = Boolean(filtros.q || filtros.origen || filtros.formato || filtros.proceso);
  const delEquipo = archivos.filter((a) => a.origen === "equipo").length;

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <Link href={`/areas/${area.codigo}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
          <Icono nombre="arrow-left" /> Mapa del área
        </Link>
        <p className="text-lg font-bold text-primario">Repositorio del área</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{area.nombre}</h1>
        <p className="max-w-2xl text-texto-suave">
          Todos los archivos que se han cargado en el área: los documentos que sube el equipo y los que adjuntan las personas
          en sus entrevistas con Map. De los adjuntos se muestra el cargo de quien lo subió, no su nombre.
        </p>
        <p className="text-sm text-texto-suave">
          {delEquipo} del equipo · {archivos.length - delEquipo} de entrevistas ·{" "}
          <Link href={`/areas/${area.codigo}/documentos`} className="font-bold text-primario hover:text-primario-hover">
            Subir un documento
          </Link>
        </p>
      </div>

      <form method="get" role="search" className="space-y-3 rounded-media bg-lavanda p-5">
        <p className="flex items-center gap-2 font-bold text-titulo">
          <Icono nombre="search" className="text-primario" /> Buscar
        </p>
        <div className="grid gap-3 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <label className="space-y-1 text-sm font-bold text-titulo">
            Nombre o texto
            <input name="q" type="search" defaultValue={filtros.q} maxLength={120} placeholder="Ej.: conciliación, factura" className={campo} />
          </label>
          <label className="space-y-1 text-sm font-bold text-titulo">
            Origen
            <select name="origen" defaultValue={filtros.origen ?? ""} className={campo}>
              <option value="">Todos</option>
              <option value="equipo">Equipo</option>
              <option value="entrevista">Entrevistas</option>
            </select>
          </label>
          <label className="space-y-1 text-sm font-bold text-titulo">
            Tipo de archivo
            <select name="formato" defaultValue={filtros.formato ?? ""} className={campo}>
              <option value="">Todos</option>
              {Object.entries(FORMATOS).map(([v, f]) => (
                <option key={v} value={v}>
                  {f.etiqueta}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-bold text-titulo">
            Proceso
            <select name="proceso" defaultValue={filtros.proceso ?? ""} className={campo}>
              <option value="">Todos</option>
              {procesos.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigo} · {p.nombre}
                </option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button type="submit" className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover">
            <Icono nombre="filter" /> Filtrar
          </button>
          {hayFiltros && (
            <Link href={`/areas/${area.codigo}/repositorio`} className="text-sm font-bold text-primario hover:text-primario-hover">
              Quitar filtros
            </Link>
          )}
        </div>
      </form>

      <section className="space-y-3">
        <h2 className="flex items-baseline gap-2 text-[23px] leading-[30px] font-bold text-titulo">
          Archivos{" "}
          <span className="text-base font-medium text-texto-tenue">
            {hayFiltros ? `${lista.length} de ${archivos.length}` : archivos.length}
          </span>
        </h2>
        {lista.length ? (
          <ul className="divide-y divide-borde rounded-media border border-borde">
            {lista.map((a) => {
              const f = FORMATOS[a.formato as Formato];
              const trozo = fragmento(a.texto, filtros.q);
              return (
                <li key={`${a.origen}-${a.id}`} className={`flex flex-wrap items-start gap-x-4 gap-y-2 p-4 ${a.vigente === false ? "opacity-60" : ""}`}>
                  <Icono nombre={f.icono} className="mt-1 text-2xl text-primario" />
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-3 py-1 text-xs font-bold ${a.origen === "equipo" ? "bg-primario-suave text-primario" : "bg-info-suave text-info"}`}
                      >
                        {a.origen === "equipo" ? "Equipo" : "Entrevista"}
                      </span>
                      {a.tipoDocumento && (
                        <span className="rounded-full border border-borde px-3 py-1 text-xs font-bold text-texto-suave">
                          {TIPOS_DOCUMENTO[a.tipoDocumento as TipoDocumento] ?? a.tipoDocumento}
                        </span>
                      )}
                      <p className="min-w-0 font-bold break-words text-titulo">{a.titulo}</p>
                    </div>
                    <p className="text-sm text-texto-suave">
                      {f.etiqueta} · {tamanoLegible(a.tamano)} · {fecha(a.creadoEn)}
                      {a.origen === "equipo" ? (
                        <>
                          {" · "}
                          {a.vigente ? "vigente" : "no vigente"}
                          {a.vigenteDesde && ` desde ${fecha(a.vigenteDesde)}`}
                          {" · subido por el equipo"}
                        </>
                      ) : (
                        <>
                          {" · adjuntado por "}
                          {a.cargo ?? "una persona del área"}
                          {" · "}
                          {a.proceso ? (
                            <Link href={`/procesos/${a.proceso.codigo}`} className="font-medium text-primario hover:text-primario-hover">
                              {a.proceso.codigo} · {a.proceso.nombre}
                            </Link>
                          ) : (
                            "sin proceso"
                          )}
                        </>
                      )}
                    </p>
                    {a.archivo !== a.titulo && <p className="text-xs text-texto-tenue">{a.archivo}</p>}
                    {trozo && (
                      <p className="rounded-lg bg-lavanda px-3 py-2 text-sm text-texto-suave">
                        {trozo.antes}
                        <mark className="rounded bg-alerta-suave px-0.5 font-bold text-titulo">{trozo.coincidencia}</mark>
                        {trozo.despues}
                      </p>
                    )}
                  </div>
                  {a.descarga ? (
                    <a
                      href={a.descarga}
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
                    >
                      <Icono nombre="download" /> Descargar
                    </a>
                  ) : (
                    <span className="max-w-48 text-xs text-texto-tenue">Sin archivo original: se cargó antes de que se guardara.</span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">
            {archivos.length ? "Ningún archivo coincide con la búsqueda." : "Aún no hay archivos en esta área."}
          </p>
        )}
      </section>
    </div>
  );
}

export default function PaginaRepositorio(props: Props) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando el repositorio…</p>}>
      <Repositorio params={props.params} searchParams={props.searchParams} />
    </Suspense>
  );
}
