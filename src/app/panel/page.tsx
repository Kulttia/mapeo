import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { agruparPorDia, duracion, mesValido, otroMes, TIPOS_EVENTO } from "@/lib/panel/metricas";
import { cargarPanel } from "@/lib/panel/servicio";
import { Agenda, Calendario } from "./calendario";

export const metadata: Metadata = { title: "Panel · Mapeo" };

function Tarjeta({ icono, titulo, valor, detalle }: { icono: string; titulo: string; valor: string; detalle?: string }) {
  return (
    <div className="space-y-1 rounded-media border border-borde bg-tarjeta p-5">
      <p className="flex items-center gap-2 text-sm font-medium text-texto-suave">
        <Icono nombre={icono} className="text-primario" /> {titulo}
      </p>
      <p className="text-[33px] leading-[43px] font-bold text-titulo">{valor}</p>
      {detalle && <p className="text-xs text-texto-tenue">{detalle}</p>}
    </div>
  );
}

function Barra({ valor, etiqueta }: { valor: number; etiqueta: string }) {
  const color = valor >= 80 ? "bg-exito" : valor >= 40 ? "bg-primario" : "bg-alerta";
  return (
    <div className="space-y-1">
      <div className="flex justify-between text-xs">
        <span className="text-texto-suave">{etiqueta}</span>
        <span className="font-bold text-titulo">{valor}%</span>
      </div>
      <div className="h-2 overflow-hidden rounded-full bg-lavanda" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={100} aria-label={etiqueta}>
        <div className={`h-full rounded-full ${color}`} style={{ width: `${valor}%` }} />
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

  return (
    <div className="space-y-10">
      <div className="space-y-3">
        <p className="text-lg font-bold text-primario">Panel administrativo</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo first-letter:uppercase">{nombreMes}</h1>
        <p className="max-w-2xl text-texto-suave">
          Cuánto levantamiento se ha hecho, en qué áreas y qué tan cerca está cada una de tener sus procesos validados. Las
          horas y entrevistas son del mes; el cumplimiento de procesos es el avance acumulado a hoy.
        </p>
      </div>

      <div className="flex flex-wrap items-end gap-3">
        <nav aria-label="Cambiar de mes" className="flex items-center gap-1">
          <Link href={consulta(otroMes(anio, mes, -1))} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primario hover:bg-lavanda" aria-label="Mes anterior">
            <Icono nombre="chevron-left" />
          </Link>
          <Link href={consulta(otroMes(anio, mes, 1))} className="inline-flex h-10 w-10 items-center justify-center rounded-full text-primario hover:bg-lavanda" aria-label="Mes siguiente">
            <Icono nombre="chevron-right" />
          </Link>
          <Link href={codigoArea ? `/panel?area=${encodeURIComponent(codigoArea)}` : "/panel"} className="rounded-full px-3 py-2 text-sm font-medium text-primario hover:bg-lavanda">
            Este mes
          </Link>
        </nav>
        <form action="/panel" className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="mes" value={mesActual} />
          <label className="space-y-1 text-sm">
            <span className="block font-medium text-texto-suave">Área</span>
            <select name="area" defaultValue={codigoArea ?? ""} className="h-10 rounded-full border border-borde-input bg-tarjeta px-4 text-sm">
              <option value="">Todas las áreas</option>
              {d.areas.map((a) => (
                <option key={a.id} value={a.codigo}>
                  {a.nombre}
                </option>
              ))}
            </select>
          </label>
          <button type="submit" className="h-10 rounded-full bg-primario px-5 text-sm font-bold text-white hover:bg-primario-hover">
            Ver
          </button>
        </form>
        <div className="ml-auto flex flex-wrap gap-2">
          <a href={informe("xlsx")} className="inline-flex h-10 items-center gap-2 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave">
            <Icono nombre="download" /> Informe Excel
          </a>
          <a href={informe("csv")} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-sm font-medium text-primario hover:bg-lavanda">
            CSV
          </a>
        </div>
      </div>

      <section aria-label="Resumen" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Tarjeta
          icono="clock"
          titulo="Tiempo de levantamiento"
          valor={duracion(r.minutos)}
          detalle={`${duracion(r.minutosSesiones)} en sesiones · ${duracion(r.minutosEntrevistas)} con Map${r.sesionesSinDuracion ? ` · ${r.sesionesSinDuracion} sesiones sin duración` : ""}`}
        />
        <Tarjeta icono="comments" titulo="Entrevistas completadas" valor={`${r.completadas} de ${r.convocadas}`} detalle={`${r.cumplimientoEntrevistas}% de las convocadas en el mes`} />
        <Tarjeta icono="building" titulo="Áreas con actividad" valor={`${r.areasConActividad} de ${r.areasTotal}`} detalle="Con sesiones, entrevistas o convocatorias en el mes" />
        <Tarjeta icono="check-circle" titulo="Procesos levantados" valor={`${r.cumplimientoProcesos}%`} detalle={`${r.levantados} de ${r.procesos} validados o publicados`} />
      </section>

      <section className="space-y-3">
        <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Cumplimiento por área</h2>
        {d.porArea.length ? (
          <ul className="grid gap-4 md:grid-cols-2">
            {d.porArea.map((f) => (
              <li key={f.codigo} className="space-y-3 rounded-media border border-borde bg-tarjeta p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <Link href={`/areas/${f.codigo}`} className="font-bold text-titulo hover:text-primario">
                    {f.nombre}
                  </Link>
                  <span className="text-xs text-texto-tenue">{duracion(f.minutos)} en el mes</span>
                </div>
                <Barra valor={f.cumplimientoProcesos} etiqueta={`Procesos levantados (${f.levantados} de ${f.procesos}${f.enCurso ? `, ${f.enCurso} en curso` : ""})`} />
                <Barra valor={f.cumplimientoEntrevistas} etiqueta={`Entrevistas completadas en el mes (${f.completadas} de ${f.convocadas})`} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">Aún no hay áreas.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Calendario</h2>
        <ul className="flex flex-wrap gap-2" aria-label="Convenciones">
          {Object.entries(TIPOS_EVENTO).map(([k, t]) => (
            <li key={k} className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${t.clase}`}>
              <Icono nombre={t.icono} /> {t.etiqueta}
            </li>
          ))}
        </ul>
        <div className="hidden md:block">
          <Calendario anio={anio} mes={mes} porDia={porDia} />
        </div>
      </section>

      <section className="space-y-3">
        <h2 className="text-[23px] leading-[30px] font-bold text-titulo">Actividad del mes, día por día</h2>
        <Agenda porDia={porDia} />
      </section>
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
