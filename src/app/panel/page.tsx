import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import type { ReactNode } from "react";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { agruparPorDia, duracion, mesValido, otroMes, TIPOS_EVENTO } from "@/lib/panel/metricas";
import { cargarPanel } from "@/lib/panel/servicio";
import { Agenda, Calendario } from "./calendario";
import { GraficaTiempo } from "./grafica-tiempo";

export const metadata: Metadata = { title: "Panel · Mapeo" };

/** Tarjeta de sección: título a la izquierda, contexto (periodo) a la derecha. */
function Tarjeta({ titulo, contexto, children }: { titulo: string; contexto?: string; children: ReactNode }) {
  return (
    <section className="space-y-6 rounded-media border border-borde bg-pagina p-6 shadow-[0_1px_2px_rgba(0,0,0,0.04)] sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-bold text-titulo">{titulo}</h2>
        {contexto && <p className="text-sm text-texto-suave">{contexto}</p>}
      </div>
      {children}
    </section>
  );
}

/** Indicador: punto de color + etiqueta, cifra grande y una línea de detalle. */
function Indicador({ color, etiqueta, valor, detalle }: { color: string; etiqueta: string; valor: string; detalle?: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-baldosa border border-borde p-5">
      <p className="flex items-center gap-2 text-sm text-texto-suave">
        <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: color }} aria-hidden />
        {etiqueta}
      </p>
      <p className="text-[30px] leading-9 font-bold tracking-tight text-titulo">{valor}</p>
      {detalle && <p className="text-xs leading-4 text-texto-tenue">{detalle}</p>}
    </div>
  );
}

function Barra({ valor, color, etiqueta, detalle }: { valor: number; color: string; etiqueta: string; detalle: string }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3 text-sm">
        <span className="text-texto-suave">{etiqueta}</span>
        <span className="shrink-0">
          <span className="font-bold text-titulo">{valor}%</span> <span className="text-xs text-texto-tenue">{detalle}</span>
        </span>
      </div>
      <div className="h-1.5 rounded-full bg-baldosa" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={`${etiqueta}: ${valor}%`}>
        <div className="h-full rounded-full" style={{ width: `${Math.max(valor, valor > 0 ? 2 : 0)}%`, background: color }} />
      </div>
    </div>
  );
}

async function Panel({ searchParams }: { searchParams: PageProps<"/panel">["searchParams"] }) {
  await connection();
  const sp = await searchParams;
  const { anio, mes } = mesValido(typeof sp.mes === "string" ? sp.mes : undefined);
  const codigoArea = typeof sp.area === "string" && sp.area ? sp.area : undefined;
  const d = await cargarPanel({ anio, mes, area: codigoArea });
  const r = d.resumen;

  const nombreMes = new Date(Date.UTC(anio, mes - 1, 15)).toLocaleDateString("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });
  const consulta = (m: string) => `/panel?mes=${m}${codigoArea ? `&area=${encodeURIComponent(codigoArea)}` : ""}`;
  const mesActual = `${anio}-${String(mes).padStart(2, "0")}`;
  const porDia = agruparPorDia(d.eventos);
  const informe = (formato: string) => `/panel/informe?mes=${mesActual}${codigoArea ? `&area=${encodeURIComponent(codigoArea)}` : ""}&formato=${formato}`;
  const periodo = `${nombreMes.charAt(0).toUpperCase()}${nombreMes.slice(1)}${d.areaElegida ? ` · ${d.areaElegida.nombre}` : " · Todas las áreas"}`;

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-6">
        <div className="space-y-2">
          <p className="text-lg font-bold text-primario">Panel administrativo</p>
          <h1 className="text-[33px] leading-[43px] font-bold text-titulo first-letter:uppercase">{nombreMes}</h1>
          <p className="max-w-2xl text-texto-suave">Cuánto levantamiento se ha hecho, en qué áreas y qué tan cerca está cada una de tener sus procesos validados.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a href={informe("xlsx")} className="inline-flex h-10 items-center gap-2 rounded-full bg-primario px-5 text-sm font-bold text-white hover:bg-primario-hover">
            <Icono nombre="download" /> Informe Excel
          </a>
          <a href={informe("csv")} className="inline-flex h-10 items-center rounded-full border border-borde px-4 text-sm font-medium text-texto-suave hover:border-primario hover:text-primario">
            CSV
          </a>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3 rounded-full border border-borde bg-pagina p-1.5 pr-4 sm:w-fit">
        <nav aria-label="Cambiar de mes" className="flex items-center">
          <Link href={consulta(otroMes(anio, mes, -1))} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-texto-suave hover:bg-lavanda hover:text-primario" aria-label="Mes anterior">
            <Icono nombre="chevron-left" />
          </Link>
          <span className="min-w-36 text-center text-sm font-bold text-titulo first-letter:uppercase">{nombreMes}</span>
          <Link href={consulta(otroMes(anio, mes, 1))} className="inline-flex h-9 w-9 items-center justify-center rounded-full text-texto-suave hover:bg-lavanda hover:text-primario" aria-label="Mes siguiente">
            <Icono nombre="chevron-right" />
          </Link>
          <Link href={codigoArea ? `/panel?area=${encodeURIComponent(codigoArea)}` : "/panel"} className="ml-1 rounded-full px-3 py-1.5 text-xs font-medium text-primario hover:bg-lavanda">
            Hoy
          </Link>
        </nav>
        <span className="hidden h-6 w-px bg-borde sm:block" aria-hidden />
        <form action="/panel" className="flex items-center gap-2">
          <input type="hidden" name="mes" value={mesActual} />
          <label className="sr-only" htmlFor="filtro-area">
            Área
          </label>
          <select id="filtro-area" name="area" defaultValue={codigoArea ?? ""} className="h-9 rounded-full border border-borde-input bg-pagina px-3 text-sm">
            <option value="">Todas las áreas</option>
            {d.areas.map((a) => (
              <option key={a.id} value={a.codigo}>
                {a.nombre}
              </option>
            ))}
          </select>
          <button type="submit" className="h-9 rounded-full px-3 text-sm font-bold text-primario hover:bg-lavanda">
            Ver
          </button>
        </form>
      </div>

      <Tarjeta titulo="Tiempo de levantamiento por día" contexto={periodo}>
        <GraficaTiempo serie={d.serie} />
      </Tarjeta>

      <Tarjeta titulo="Resumen del mes" contexto="El cumplimiento de procesos es el avance acumulado a hoy">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Indicador
            color="#db0061"
            etiqueta="Tiempo de levantamiento"
            valor={duracion(r.minutos)}
            detalle={`${duracion(r.minutosSesiones)} en sesiones · ${duracion(r.minutosEntrevistas)} con Map${r.sesionesSinDuracion ? ` · ${r.sesionesSinDuracion} sesiones sin duración` : ""}`}
          />
          <Indicador color="#257de0" etiqueta="Entrevistas completadas" valor={`${r.completadas} de ${r.convocadas}`} detalle={`${r.cumplimientoEntrevistas}% de las convocadas en el mes`} />
          <Indicador color="#00b894" etiqueta="Áreas con actividad" valor={`${r.areasConActividad} de ${r.areasTotal}`} detalle="Con sesiones, entrevistas o convocatorias" />
          <Indicador color="#6a4ce2" etiqueta="Procesos levantados" valor={`${r.cumplimientoProcesos}%`} detalle={`${r.levantados} de ${r.procesos} validados o publicados`} />
        </div>
      </Tarjeta>

      <Tarjeta titulo="Cumplimiento por área" contexto={`${d.porArea.length} ${d.porArea.length === 1 ? "área" : "áreas"}`}>
        {d.porArea.length ? (
          <ul className="divide-y divide-borde">
            {d.porArea.map((f) => (
              <li key={f.codigo} className="grid gap-4 py-5 first:pt-0 last:pb-0 md:grid-cols-[220px_1fr]">
                <div>
                  <Link href={`/areas/${f.codigo}`} className="font-bold text-titulo hover:text-primario">
                    {f.nombre}
                  </Link>
                  <p className="text-xs text-texto-tenue">{duracion(f.minutos)} de levantamiento en el mes</p>
                </div>
                <div className="space-y-3">
                  <Barra
                    color="#6a4ce2"
                    etiqueta="Procesos levantados"
                    valor={f.cumplimientoProcesos}
                    detalle={`${f.levantados} de ${f.procesos}${f.enCurso ? ` · ${f.enCurso} en curso` : ""}`}
                  />
                  <Barra color="#257de0" etiqueta="Entrevistas completadas en el mes" valor={f.cumplimientoEntrevistas} detalle={`${f.completadas} de ${f.convocadas}`} />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-texto-suave">Aún no hay áreas.</p>
        )}
      </Tarjeta>

      <Tarjeta titulo="Calendario" contexto={periodo}>
        <ul className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Convenciones">
          {Object.entries(TIPOS_EVENTO).map(([k, t]) => (
            <li key={k} className="flex items-center gap-2 text-sm text-texto-suave">
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} aria-hidden />
              {t.etiqueta}
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
          <Calendario anio={anio} mes={mes} porDia={porDia} />
        </div>
      </Tarjeta>

      <Tarjeta titulo="Actividad del mes, día por día" contexto={`${d.eventos.length} ${d.eventos.length === 1 ? "evento" : "eventos"}`}>
        <Agenda porDia={porDia} />
      </Tarjeta>
    </div>
  );
}

export default function PaginaPanel(props: PageProps<"/panel">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando panel…</p>}>
      <Panel searchParams={props.searchParams} />
    </Suspense>
  );
}
