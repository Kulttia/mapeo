import Link from "next/link";
import { ETIQUETA_ESTADO, type Oficina } from "@/lib/mapa/oficinas";

/** Lo mismo que muestra la vista 3D, en texto: para lectores de pantalla y para quien no vea el canvas. */
export function ListaOficinas({ oficinas, general = false }: { oficinas: Oficina[]; general?: boolean }) {
  return (
    <section id="en-texto" className="space-y-4" aria-labelledby="titulo-en-texto">
      <h2 id="titulo-en-texto" className="text-[23px] leading-[30px] font-bold text-titulo">
        En texto
      </h2>
      <div className={general ? "grid gap-4 lg:grid-cols-2" : ""}>
        {oficinas.map((o) => {
          const nombre = new Map(o.procesos.map((p) => [p.codigo, p.nombre]));
          return (
            <article key={o.codigo} className="space-y-3 rounded-media border border-borde p-5">
              <h3 className="text-lg font-bold text-titulo">
                {general ? (
                  <Link href={`/areas/${o.codigo}/3d`} className="hover:text-primario">
                    {o.nombre}
                  </Link>
                ) : (
                  o.nombre
                )}
              </h3>
              <p className="text-sm text-texto-suave">
                {o.procesos.length} procesos · {o.cargos.reduce((s, c) => s + c.personas, 0)} personas registradas ·{" "}
                {o.entrevistas.completadas} de {o.entrevistas.total} entrevistas completadas
              </p>

              <h4 className="text-sm font-bold text-titulo">Procesos</h4>
              {o.procesos.length ? (
                <ul className="space-y-1 text-sm">
                  {o.procesos.map((p) => (
                    <li key={p.codigo}>
                      <Link href={`/procesos/${p.codigo}`} className="font-bold text-primario hover:text-primario-hover">
                        {p.codigo}
                      </Link>{" "}
                      {p.nombre} — levantamiento: {p.levantamiento ? ETIQUETA_ESTADO[p.levantamiento] : "sin levantamiento"}; modelo:{" "}
                      {p.modelo ? ETIQUETA_ESTADO[p.modelo] : "pendiente"}; {p.actividades} {p.actividades === 1 ? "actividad" : "actividades"}; {p.entrevistas}{" "}
                      {p.entrevistas === 1 ? "entrevista completada" : "entrevistas completadas"}.
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-texto-suave">Sin procesos.</p>
              )}

              <h4 className="text-sm font-bold text-titulo">Personas por cargo</h4>
              {o.cargos.length ? (
                <ul className="space-y-1 text-sm">
                  {o.cargos.map((c) => (
                    <li key={c.nombre}>
                      {c.nombre}: {c.personas} {c.personas === 1 ? "persona" : "personas"}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-texto-suave">Aún no hay cargos registrados.</p>
              )}

              <h4 className="text-sm font-bold text-titulo">Relaciones entre procesos</h4>
              {o.relaciones.length ? (
                <ul className="space-y-1 text-sm">
                  {o.relaciones.map((r) => (
                    <li key={`${r.origen}-${r.destino}`}>
                      {r.origen} ({nombre.get(r.origen)}) entrega a {r.destino} ({nombre.get(r.destino)}): {r.objeto}
                      {r.certeza === "inferido" ? " — deducida por la IA." : " — confirmada."}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-sm text-texto-suave">
                  {o.mapaVersion ? "El mapa integrado no encontró relaciones." : "El área aún no tiene mapa integrado."}
                </p>
              )}
            </article>
          );
        })}
      </div>
    </section>
  );
}
