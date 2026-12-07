"use client";

import Link from "next/link";
import { useEffect } from "react";
import { Icono } from "@/components/icono";

/** Error inesperado en la plataforma: explica en claro y deja reintentar o volver al inicio. */
export default function ErrorPlataforma({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div role="alert" className="mx-auto max-w-lg space-y-4 rounded-media bg-lavanda p-6 text-center sm:p-8">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-error-suave text-2xl text-error">
        <Icono nombre="exclamation-triangle" />
      </span>
      <h1 className="text-2xl font-bold text-titulo">Algo salió mal</h1>
      <p className="text-texto-suave">
        No pudimos cargar esta pantalla. Intenta de nuevo; si sigue pasando, avísale al equipo de Excelencia Operativa.
      </p>
      <div className="flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => retry()}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover"
        >
          <Icono nombre="redo" /> Intentar de nuevo
        </button>
        <Link
          href="/"
          className="inline-flex h-11 items-center gap-2 rounded-full border border-primario px-6 text-sm font-bold text-primario hover:bg-primario-suave"
        >
          Ir al inicio
        </Link>
      </div>
    </div>
  );
}
