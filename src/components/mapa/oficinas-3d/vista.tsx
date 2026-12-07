"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import { Icono } from "@/components/icono";
import { ETIQUETA_ESTADO, type Oficina } from "@/lib/mapa/oficinas";
import type { Seleccion } from "./tipos";

// three.js solo en el navegador: nada de WebGL en el servidor.
const Escena = dynamic(() => import("./escena"), {
  ssr: false,
  loading: () => <p className="grid h-full place-items-center text-sm text-texto-suave">Armando las oficinas…</p>,
});

const LEYENDA = [
  { clase: "bg-[var(--cf-gray-400)]", texto: "Sin levantamiento" },
  { clase: "bg-alerta", texto: ETIQUETA_ESTADO.borrador_ia },
  { clase: "bg-info", texto: ETIQUETA_ESTADO.en_revision },
  { clase: "bg-exito", texto: ETIQUETA_ESTADO.validado },
  { clase: "bg-primario", texto: ETIQUETA_ESTADO.publicado },
];

function Dato({ etiqueta, valor }: { etiqueta: string; valor: string | number }) {
  return (
    <div className="flex justify-between gap-3 border-b border-borde py-1.5 text-sm last:border-0">
      <dt className="text-texto-suave">{etiqueta}</dt>
      <dd className="text-right font-bold text-titulo">{valor}</dd>
    </div>
  );
}

function Detalle({ oficinas, seleccion, general }: { oficinas: Oficina[]; seleccion: Seleccion | null; general: boolean }) {
  if (!seleccion) {
    return (
      <div className="space-y-2 text-sm text-texto-suave">
        <p className="font-bold text-titulo">Explora {general ? "las oficinas" : "la oficina"}</p>
        <p>Arrastra para girar, usa la rueda o pellizca para acercar. Toca un escritorio, un grupo de personas o el piso de una oficina para ver el detalle.</p>
      </div>
    );
  }

  if (seleccion.tipo === "oficina") {
    const o = oficinas.find((x) => x.codigo === seleccion.codigo);
    if (!o) return null;
    const personas = o.cargos.reduce((s, c) => s + c.personas, 0);
    return (
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold text-primario">Oficina</p>
          <h3 className="text-lg font-bold text-titulo">{o.nombre}</h3>
        </div>
        <dl>
          <Dato etiqueta="Procesos" valor={o.procesos.length} />
          <Dato etiqueta="Con levantamiento" valor={o.procesos.filter((p) => p.levantamiento).length} />
          <Dato etiqueta="Cargos" valor={o.cargos.length} />
          <Dato etiqueta="Personas registradas" valor={personas} />
          <Dato etiqueta="Entrevistas completadas" valor={`${o.entrevistas.completadas} de ${o.entrevistas.total}`} />
          <Dato etiqueta="Relaciones entre procesos" valor={o.relaciones.length} />
        </dl>
        <div className="flex flex-wrap gap-2">
          {general && (
            <Link
              href={`/areas/${o.codigo}/3d`}
              className="inline-flex h-10 items-center gap-2 rounded-full bg-primario px-4 text-sm font-bold text-white hover:bg-primario-hover"
            >
              <Icono nombre="arrow-right" /> Entrar a la oficina
            </Link>
          )}
          <Link
            href={`/areas/${o.codigo}`}
            className="inline-flex h-10 items-center gap-2 rounded-full border border-primario px-4 text-sm font-bold text-primario hover:bg-primario-suave"
          >
            <Icono nombre="sitemap" /> Mapa del área
          </Link>
        </div>
      </div>
    );
  }

  if (seleccion.tipo === "cargo") {
    const o = oficinas.find((x) => x.codigo === seleccion.area);
    const c = o?.cargos.find((x) => x.nombre === seleccion.nombre);
    if (!o || !c) return null;
    return (
      <div className="space-y-3">
        <div>
          <p className="text-xs font-bold text-primario">Cargo · {o.nombre}</p>
          <h3 className="text-lg font-bold text-titulo">{c.nombre}</h3>
        </div>
        <dl>
          <Dato etiqueta="Personas" valor={c.personas} />
        </dl>
        <p className="text-xs text-texto-suave">El mapa se lee por cargo: aquí no aparecen nombres de personas.</p>
      </div>
    );
  }

  const o = oficinas.find((x) => x.codigo === seleccion.area);
  const p = o?.procesos.find((x) => x.codigo === seleccion.codigo);
  if (!o || !p) return null;
  const nombre = new Map(o.procesos.map((x) => [x.codigo, x.nombre]));
  const salen = o.relaciones.filter((r) => r.origen === p.codigo);
  const llegan = o.relaciones.filter((r) => r.destino === p.codigo);
  return (
    <div className="space-y-3">
      <div>
        <p className="text-xs font-bold text-primario">
          {p.codigo} · {o.nombre}
        </p>
        <h3 className="text-lg leading-snug font-bold text-titulo">{p.nombre}</h3>
      </div>
      <dl>
        <Dato etiqueta="Levantamiento" valor={p.levantamiento ? ETIQUETA_ESTADO[p.levantamiento] : "Sin levantamiento"} />
        <Dato etiqueta="Modelo BPMN" valor={p.modelo ? ETIQUETA_ESTADO[p.modelo] : "Pendiente"} />
        <Dato etiqueta="Actividades" valor={p.actividades} />
        <Dato etiqueta="Entrevistas completadas" valor={p.entrevistas} />
      </dl>
      {(salen.length > 0 || llegan.length > 0) && (
        <ul className="space-y-1.5 text-sm">
          {salen.map((r) => (
            <li key={`s${r.destino}`}>
              <span className="font-bold text-titulo">
                Entrega a {r.destino}
                {r.certeza === "inferido" && <span className="font-normal text-texto-tenue"> (deducida)</span>}
              </span>
              <span className="block text-xs text-texto-suave">
                {nombre.get(r.destino)} · {r.objeto}
              </span>
            </li>
          ))}
          {llegan.map((r) => (
            <li key={`l${r.origen}`}>
              <span className="font-bold text-titulo">
                Recibe de {r.origen}
                {r.certeza === "inferido" && <span className="font-normal text-texto-tenue"> (deducida)</span>}
              </span>
              <span className="block text-xs text-texto-suave">
                {nombre.get(r.origen)} · {r.objeto}
              </span>
            </li>
          ))}
        </ul>
      )}
      <Link
        href={`/procesos/${p.codigo}`}
        className="inline-flex h-10 items-center gap-2 rounded-full bg-primario px-4 text-sm font-bold text-white hover:bg-primario-hover"
      >
        <Icono nombre="arrow-right" /> Abrir proceso
      </Link>
    </div>
  );
}

/** Mapa de áreas en 3D: cada área es una oficina. Tocar un objeto muestra su detalle al lado. */
export function Vista3D({ oficinas, general = false }: { oficinas: Oficina[]; general?: boolean }) {
  const [seleccion, setSeleccion] = useState<Seleccion | null>(null);
  return (
    <div className="space-y-3">
      <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
        <div
          role="region"
          aria-label="Vista 3D de las oficinas. Se maneja con el mouse o con el dedo; la misma información está en la lista en texto más abajo."
          className="h-[420px] overflow-hidden rounded-media border border-borde bg-lavanda sm:h-[580px]"
        >
          <Escena oficinas={oficinas} general={general} seleccion={seleccion} onSeleccion={setSeleccion} />
        </div>
        <aside aria-live="polite" className="rounded-media border border-borde-baldosa bg-baldosa p-5">
          <Detalle oficinas={oficinas} seleccion={seleccion} general={general} />
        </aside>
      </div>
      <ul className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-texto-suave" aria-label="Leyenda">
        {LEYENDA.map((l) => (
          <li key={l.texto} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-sm ${l.clase}`} aria-hidden /> {l.texto}
          </li>
        ))}
        <li>Escritorio más alto: más actividades · pantalla: ya tiene modelo BPMN</li>
        <li>Figuras: personas por cargo, sin nombres</li>
        <li>Línea continua: relación confirmada · punteada: deducida por la IA</li>
      </ul>
    </div>
  );
}
