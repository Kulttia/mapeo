import Link from "next/link";
import { Icono } from "@/components/icono";
import { diaBogota, type EventoCalendario, semanasDelMes, TIPOS_EVENTO } from "@/lib/panel/metricas";

const DIAS = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const MAX_POR_DIA = 3;

function hora(d: Date) {
  return d.toLocaleTimeString("es-CO", { hour: "numeric", minute: "2-digit", timeZone: "America/Bogota" });
}

function Chip({ e }: { e: EventoCalendario }) {
  const t = TIPOS_EVENTO[e.tipo];
  const contenido = (
    <>
      <Icono nombre={t.icono} className="shrink-0" />
      <span className="truncate">{e.titulo}</span>
    </>
  );
  const clase = `flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium ${t.clase}`;
  const titulo = `${t.etiqueta} · ${hora(e.en)} · ${e.titulo}`;
  if (!e.enlace) return <span className={clase} title={titulo}>{contenido}</span>;
  const externo = e.enlace.startsWith("http");
  return externo ? (
    <a href={e.enlace} target="_blank" rel="noopener noreferrer" className={`${clase} hover:underline`} title={titulo}>
      {contenido}
    </a>
  ) : (
    <Link href={e.enlace} className={`${clase} hover:underline`} title={titulo}>
      {contenido}
    </Link>
  );
}

/** Calendario mensual (lunes a domingo) con los eventos de cada día. */
export function Calendario({ anio, mes, porDia }: { anio: number; mes: number; porDia: Map<string, EventoCalendario[]> }) {
  const hoy = diaBogota(new Date());
  return (
    <div className="overflow-x-auto rounded-media border border-borde">
      <table className="w-full min-w-[720px] table-fixed border-collapse text-sm">
        <thead className="bg-baldosa">
          <tr>
            {DIAS.map((d) => (
              <th key={d} scope="col" className="py-2 text-center text-xs font-bold text-texto-suave">
                {d}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {semanasDelMes(anio, mes).map((semana, i) => (
            <tr key={i}>
              {semana.map((dia, j) => {
                if (!dia) return <td key={j} className="h-28 border-t border-borde bg-pagina" />;
                const eventos = porDia.get(dia) ?? [];
                const esHoy = dia === hoy;
                return (
                  <td key={dia} className={`h-28 border-t border-l border-borde p-1.5 align-top first:border-l-0 ${esHoy ? "bg-primario-suave/40" : "bg-tarjeta"}`}>
                    <span className={`mb-1 inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${esHoy ? "bg-primario text-white" : "text-titulo"}`}>
                      {Number(dia.slice(8))}
                    </span>
                    <div className="space-y-0.5">
                      {eventos.slice(0, MAX_POR_DIA).map((e, k) => (
                        <Chip key={k} e={e} />
                      ))}
                      {eventos.length > MAX_POR_DIA && (
                        <a href={`#dia-${dia}`} className="block px-1.5 text-[11px] font-medium text-primario hover:underline">
                          +{eventos.length - MAX_POR_DIA} más
                        </a>
                      )}
                    </div>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** La misma información en lista, día por día (para el celular y lectores de pantalla). */
export function Agenda({ porDia }: { porDia: Map<string, EventoCalendario[]> }) {
  const dias = [...porDia.keys()].sort();
  if (!dias.length) return <p className="rounded-media bg-lavanda p-5 text-sm text-texto-suave">No hay actividad registrada en este mes.</p>;
  return (
    <ol className="space-y-4">
      {dias.map((dia) => (
        <li key={dia} id={`dia-${dia}`} className="scroll-mt-6 space-y-2">
          <h3 className="text-sm font-bold text-titulo first-letter:uppercase">
            {new Date(`${dia}T12:00:00-05:00`).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" })}
          </h3>
          <ul className="space-y-1.5">
            {porDia.get(dia)!.map((e, k) => {
              const t = TIPOS_EVENTO[e.tipo];
              return (
                <li key={k} className="flex flex-wrap items-center gap-2 rounded-media border border-borde bg-tarjeta px-3 py-2 text-sm">
                  <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-bold ${t.clase}`}>
                    <Icono nombre={t.icono} /> {t.etiqueta}
                  </span>
                  <span className="text-texto-suave">{hora(e.en)}</span>
                  {e.enlace ? (
                    e.enlace.startsWith("http") ? (
                      <a href={e.enlace} target="_blank" rel="noopener noreferrer" className="font-medium text-primario hover:underline">
                        {e.titulo}
                      </a>
                    ) : (
                      <Link href={e.enlace} className="font-medium text-primario hover:underline">
                        {e.titulo}
                      </Link>
                    )
                  ) : (
                    <span className="font-medium text-titulo">{e.titulo}</span>
                  )}
                  <span className="ml-auto text-xs text-texto-tenue">{e.area}</span>
                </li>
              );
            })}
          </ul>
        </li>
      ))}
    </ol>
  );
}
