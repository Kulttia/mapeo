import Link from "next/link";
import { Icono } from "@/components/icono";

export const metadata = { title: "No encontramos esta página · Mapeo · Comfama" };

/** 404 de la plataforma (analistas con sesión). La entrevista pública maneja sus propios avisos. */
export default function NoEncontrada() {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-media bg-lavanda p-6 text-center sm:p-8">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-primario-suave text-2xl text-primario">
        <Icono nombre="search" />
      </span>
      <h1 className="text-2xl font-bold text-titulo">No encontramos esta página</h1>
      <p className="text-texto-suave">
        Puede que el enlace esté incompleto o que el área, el proceso o la entrevista ya no exista.
      </p>
      <Link
        href="/"
        className="inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover"
      >
        <Icono nombre="arrow-left" /> Ir a procesos por área
      </Link>
    </div>
  );
}
