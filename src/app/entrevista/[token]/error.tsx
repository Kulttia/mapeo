"use client";

import Image from "next/image";
import { useEffect } from "react";
import { Icono } from "@/components/icono";

/**
 * Error inesperado en la entrevista pública. La persona no tiene cuenta en Mapeo: nada de mandarla
 * al inicio de la plataforma (pediría ingreso). Puede reintentar o volver al mismo enlace después.
 */
export default function ErrorEntrevista({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="pantalla-publica fixed inset-0 z-50 flex flex-col overflow-y-auto bg-pagina">
      <header className="sticky top-0 z-10 bg-primario text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-4">
          <Image src="/brand/logo-comfama-white.svg" alt="Comfama" width={112} height={19} className="h-auto" />
          <span className="h-6 w-px bg-white/40" aria-hidden />
          <span className="flex items-center gap-2 font-bold">
            <Icono nombre="chatbot-alt" /> Entrevista con Map
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8">
        <div role="alert" className="mx-auto max-w-lg space-y-4 rounded-media bg-lavanda p-6 text-center sm:p-8">
          <span className="mx-auto grid size-14 place-items-center rounded-full bg-error-suave text-2xl text-error">
            <Icono nombre="exclamation-triangle" />
          </span>
          <h1 className="text-2xl font-bold text-titulo">No pudimos cargar tu entrevista</h1>
          <p className="text-texto-suave">
            Lo que ya respondiste está guardado. Intenta de nuevo en un momento o vuelve a abrir el mismo enlace más tarde.
          </p>
          <div className="flex flex-col items-center gap-3 pt-2">
            <button
              type="button"
              onClick={() => retry()}
              className="inline-flex h-11 items-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover"
            >
              <Icono nombre="redo" /> Intentar de nuevo
            </button>
            <a href="https://www.comfama.com" className="text-sm font-medium text-primario hover:text-primario-hover">
              Ir a comfama.com
            </a>
          </div>
        </div>
      </main>
    </div>
  );
}
