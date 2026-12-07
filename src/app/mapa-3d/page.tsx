import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { ListaOficinas } from "@/components/mapa/oficinas-3d/lista";
import { Vista3D } from "@/components/mapa/oficinas-3d/vista";
import { cargarOficinas } from "@/lib/mapa/oficinas-servicio";

async function Oficinas() {
  await connection();
  const oficinas = await cargarOficinas();
  if (!oficinas.length) {
    return (
      <p className="rounded-media border border-dashed border-borde-input p-6 text-texto-suave">
        Aún no hay áreas para mostrar.
      </p>
    );
  }
  return (
    <>
      <Vista3D oficinas={oficinas} general />
      <ListaOficinas oficinas={oficinas} general />
    </>
  );
}

export default function Pagina() {
  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
          <Icono nombre="arrow-left" /> Procesos
        </Link>
        <p className="text-lg font-bold text-primario">Mapa en 3D</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">Las áreas como oficinas</h1>
        <p className="max-w-2xl text-texto-suave">
          Cada área es una oficina con sus procesos, su gente por cargo y las relaciones entre procesos. Toca el piso de una
          oficina para entrar.{" "}
          <a href="#en-texto" className="font-medium text-primario hover:text-primario-hover">
            Ver en texto
          </a>
        </p>
      </div>
      <Suspense fallback={<p className="text-texto-suave">Cargando oficinas…</p>}>
        <Oficinas />
      </Suspense>
    </div>
  );
}
