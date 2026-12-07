"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { PuntoDia } from "@/lib/panel/metricas";

const ALTO = 260;
const M = { arriba: 12, derecha: 16, abajo: 30, izquierda: 48 };
const MAGENTA = "#db0061";

function fechaCorta(dia: string) {
  return new Date(`${dia}T12:00:00-05:00`).toLocaleDateString("es-CO", { day: "numeric", month: "short", timeZone: "America/Bogota" }).replace(".", "");
}

function fechaLarga(dia: string) {
  return new Date(`${dia}T12:00:00-05:00`).toLocaleDateString("es-CO", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Bogota" });
}

function tiempo(minutos: number) {
  if (minutos < 60) return `${minutos} min`;
  const h = Math.floor(minutos / 60);
  const m = minutos % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

/** Tope "redondo" del eje y cuatro divisiones. */
function escala(max: number, enHoras: boolean) {
  const unidad = enHoras ? 60 : 1;
  const valor = Math.max(max / unidad, enHoras ? 1 : 10);
  const paso0 = valor / 4;
  const potencia = 10 ** Math.floor(Math.log10(paso0));
  const paso = ([1, 2, 2.5, 5, 10].find((f) => f * potencia >= paso0) ?? 10) * potencia;
  return { tope: paso * 4 * unidad, marcas: [0, 1, 2, 3, 4].map((i) => i * paso), unidad: enHoras ? "h" : "min" };
}

/** Curva monótona (no se sale por debajo de cero ni inventa picos entre días). */
function curva(p: { x: number; y: number }[]) {
  if (p.length < 2) return p.length ? `M${p[0].x},${p[0].y}` : "";
  const n = p.length;
  const d = p.slice(0, -1).map((a, i) => (p[i + 1].y - a.y) / (p[i + 1].x - a.x));
  const t = p.map((_, i) => {
    if (i === 0) return d[0];
    if (i === n - 1) return d[n - 2];
    return d[i - 1] * d[i] <= 0 ? 0 : (d[i - 1] + d[i]) / 2;
  });
  for (let i = 0; i < n - 1; i++) {
    if (d[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / d[i];
    const b = t[i + 1] / d[i];
    const h = a * a + b * b;
    if (h > 9) {
      const k = 3 / Math.sqrt(h);
      t[i] = k * a * d[i];
      t[i + 1] = k * b * d[i];
    }
  }
  let ruta = `M${p[0].x},${p[0].y}`;
  for (let i = 0; i < n - 1; i++) {
    const dx = (p[i + 1].x - p[i].x) / 3;
    ruta += ` C${p[i].x + dx},${p[i].y + t[i] * dx} ${p[i + 1].x - dx},${p[i + 1].y - t[i + 1] * dx} ${p[i + 1].x},${p[i + 1].y}`;
  }
  return ruta;
}

/** Tiempo de levantamiento por día del mes: área suave con cruz y detalle al pasar el cursor. */
export function GraficaTiempo({ serie }: { serie: PuntoDia[] }) {
  const caja = useRef<HTMLDivElement>(null);
  const [ancho, setAncho] = useState(800);
  const [activo, setActivo] = useState<number | null>(null);
  const idDegradado = useId();

  useEffect(() => {
    const el = caja.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setAncho(Math.max(320, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const max = Math.max(0, ...serie.map((p) => p.minutos));
  const { tope, marcas, unidad } = escala(max, max >= 120);
  const anchoUtil = ancho - M.izquierda - M.derecha;
  const altoUtil = ALTO - M.arriba - M.abajo;
  const x = (i: number) => M.izquierda + (serie.length > 1 ? (i / (serie.length - 1)) * anchoUtil : anchoUtil / 2);
  const y = (min: number) => M.arriba + altoUtil - (min / tope) * altoUtil;
  const puntos = serie.map((p, i) => ({ x: x(i), y: y(p.minutos) }));
  const linea = curva(puntos);
  const base = M.arriba + altoUtil;
  const area = puntos.length ? `${linea} L${puntos.at(-1)!.x},${base} L${puntos[0].x},${base} Z` : "";
  const cadaCuanto = Math.max(1, Math.ceil(serie.length / Math.floor(anchoUtil / 64)));
  const p = activo === null ? null : serie[activo];

  function mover(clientX: number) {
    const r = caja.current?.getBoundingClientRect();
    if (!r || !serie.length) return;
    const rel = (clientX - r.left - M.izquierda) / anchoUtil;
    setActivo(Math.min(serie.length - 1, Math.max(0, Math.round(rel * (serie.length - 1)))));
  }

  return (
    <div ref={caja} className="relative select-none">
      <svg
        width={ancho}
        height={ALTO}
        role="img"
        aria-label={`Tiempo de levantamiento por día. Máximo del mes: ${tiempo(max)}.`}
        onMouseMove={(e) => mover(e.clientX)}
        onMouseLeave={() => setActivo(null)}
        onTouchStart={(e) => mover(e.touches[0].clientX)}
        onTouchMove={(e) => mover(e.touches[0].clientX)}
        className="block"
      >
        <defs>
          <linearGradient id={idDegradado} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={MAGENTA} stopOpacity={0.22} />
            <stop offset="100%" stopColor={MAGENTA} stopOpacity={0} />
          </linearGradient>
        </defs>
        {marcas.map((m) => (
          <g key={m}>
            <line x1={M.izquierda} x2={ancho - M.derecha} y1={y(m * (unidad === "h" ? 60 : 1))} y2={y(m * (unidad === "h" ? 60 : 1))} stroke="#e8e8e8" strokeDasharray="4 4" />
            <text x={M.izquierda - 10} y={y(m * (unidad === "h" ? 60 : 1))} dy="0.32em" textAnchor="end" className="fill-texto-tenue text-[12px]">
              {m.toLocaleString("es-CO")}
              {m === marcas.at(-1) ? ` ${unidad}` : ""}
            </text>
          </g>
        ))}
        {serie.map((d, i) =>
          i % cadaCuanto === 0 ? (
            <text key={d.dia} x={x(i)} y={ALTO - 8} textAnchor="middle" className="fill-texto-tenue text-[12px]">
              {fechaCorta(d.dia)}
            </text>
          ) : null,
        )}
        <path d={area} fill={`url(#${idDegradado})`} />
        <path d={linea} fill="none" stroke={MAGENTA} strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" />
        {p && activo !== null && (
          <g>
            <line x1={x(activo)} x2={x(activo)} y1={M.arriba} y2={base} stroke="#cfcfcf" />
            <circle cx={x(activo)} cy={y(p.minutos)} r={5} fill={MAGENTA} stroke="#ffffff" strokeWidth={2} />
          </g>
        )}
      </svg>
      {p && activo !== null && (
        <div
          className="pointer-events-none absolute top-2 z-10 w-56 rounded-baldosa border border-borde bg-pagina p-3 text-sm shadow-lg"
          style={{ left: Math.min(Math.max(x(activo) - 112, 0), ancho - 224) }}
          role="status"
        >
          <p className="font-bold text-titulo first-letter:uppercase">{fechaLarga(p.dia)}</p>
          <p className="mt-1 text-[22px] leading-7 font-bold text-titulo">{tiempo(p.minutos)}</p>
          <p className="mt-1 text-xs text-texto-suave">
            {tiempo(p.sesiones)} en sesiones · {tiempo(p.entrevistas)} con Map
          </p>
        </div>
      )}
      <table className="sr-only">
        <caption>Tiempo de levantamiento por día</caption>
        <thead>
          <tr>
            <th>Día</th>
            <th>Total</th>
            <th>Sesiones</th>
            <th>Con Map</th>
          </tr>
        </thead>
        <tbody>
          {serie
            .filter((d) => d.minutos > 0)
            .map((d) => (
              <tr key={d.dia}>
                <td>{fechaLarga(d.dia)}</td>
                <td>{tiempo(d.minutos)}</td>
                <td>{tiempo(d.sesiones)}</td>
                <td>{tiempo(d.entrevistas)}</td>
              </tr>
            ))}
        </tbody>
      </table>
    </div>
  );
}
