import Link from "next/link";
import type { ReactNode } from "react";
import { Icono } from "@/components/icono";
import { diaBogota, type EventoCalendario, semanasDelMes, TIPOS_EVENTO } from "@/lib/panel/metricas";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MAX_POR_DIA = 3;

function hora(d: Date) {
  return d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
}

function Enlace({ e, className, children }: { e: EventoCalendario; className: string; children: ReactNode }) {
  if (!e.enlace) return <span className={className}>{children}</span>;
  return e.enlace.startsWith("http") ? (
    <a href={e.enlace} target="_blank" rel="noopener noreferrer" className={className}>
      {children}
    </a>
  ) : (
    <Link href={e.enlace} className={className}>
      {children}
    </Link>
  );
}

/** Calendario mensual (lunes a domingo): cada evento es un punto de color con su texto. */
export function Calendario({ anio, mes, porDia }: { anio: number; mes: number; porDia: Map<string, EventoCalendario[]> }) {
  const hoy = diaBogota(new Date());
  return (
    <div className="overflow-hidden rounded-baldosa border border-borde">
      <div className="grid grid-cols-7 border-b border-borde bg-tarjeta">
        {DIAS.map((d) => (
          <p key={d} className="py-2.5 text-center text-xs font-medium tracking-wide text-texto-tenue uppercase">
            {d}
          </p>
        ))}
      </div>
      {semanasDelMes(anio, mes).map((semana, i) => (
        <div key={i} className="grid grid-cols-7 border-b border-borde last:border-b-0">
          {semana.map((dia, j) => {
            if (!dia) return <div key={j} className="min-h-28 border-l border-borde bg-tarjeta/60 first:border-l-0" />;
            const eventos = porDia.get(dia) ?? [];
            const esHoy = dia === hoy;
            return (
              <div key={dia} className="min-h-28 space-y-1.5 border-l border-borde p-2 first:border-l-0 hover:bg-lavanda/60">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-sm ${esHoy ? "bg-primario font-bold text-white" : eventos.length ? "font-bold text-titulo" : "text-texto-tenue"}`}
                  >
                    {Number(dia.slice(8))}
                  </span>
                  {eventos.length > 0 && <span className="text-[11px] text-texto-tenue">{eventos.length}</span>}
                </div>
                <ul className="space-y-1">
                  {eventos.slice(0, MAX_POR_DIA).map((e, k) => {
                    const t = TIPOS_EVENTO[e.tipo];
                    return (
                      <li key={k}>
                        <Enlace e={e} className="flex items-center gap-1.5 rounded-md px-1 py-0.5 text-[12px] leading-4 text-texto hover:bg-pagina">
                          <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: t.color }} aria-hidden />
                          <span className="truncate" title={`${t.etiqueta} · ${hora(e.en)} · ${e.titulo}`}>
                            <span className="sr-only">{t.etiqueta}: </span>
                            {e.titulo}
                          </span>
                        </Enlace>
                      </li>
                    );
                  })}
                </ul>
                {eventos.length > MAX_POR_DIA && (
                  <a href={`#dia-${dia}`} className="block px-1 text-[12px] font-medium text-primario hover:underline">
                    +{eventos.length - MAX_POR_DIA} más
                  </a>
                )}
              </div>
            );
          })}
        </div>
      ))}
    </div>
  );
}

/** La misma información en lista, día por día (celular y lectores de pantalla). */
export function Agenda({ porDia }: { porDia: Map<string, EventoCalendario[]> }) {
  const dias = [...porDia.keys()].sort();
  if (!dias.length) return <p className="text-sm text-texto-suave">No hay actividad registrada en este mes.</p>;
  return (
    <ol className="space-y-6">
      {dias.map((dia) => (
        <li key={dia} id={`dia-${dia}`} className="scroll-mt-6 space-y-2">
          <h3 className="text-xs font-bold tracking-wide text-texto-tenue uppercase">
            {new Date(`${dia}T12:00:00-05:00`).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" })}
          </h3>
          <ul className="divide-y divide-borde rounded-baldosa border border-borde">
            {porDia.get(dia)!.map((e, k) => {
              const t = TIPOS_EVENTO[e.tipo];
              return (
                <li key={k} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 text-sm">
                  <span className="w-20 shrink-0 text-texto-tenue tabular-nums">{hora(e.en)}</span>
                  <span className="flex items-center gap-2 text-texto-suave">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: t.color }} aria-hidden />
                    <Icono nombre={t.icono} className="text-texto-tenue" />
                    {t.etiqueta}
                  </span>
                  <Enlace e={e} className={`font-medium ${e.enlace ? "text-primario hover:underline" : "text-titulo"}`}>
                    {e.titulo}
                  </Enlace>
                  <span className="ml-auto rounded-full bg-baldosa px-2 py-0.5 text-xs text-texto-suave">{e.area}</span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
