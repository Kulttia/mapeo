import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { ListaOficinas } from "@/components/mapa/oficinas-3d/lista";
import { Vista3D } from "@/components/mapa/oficinas-3d/vista";
import { SelectorVista } from "@/components/mapa/selector-vista";
import { cargarOficina } from "@/lib/mapa/oficinas-servicio";

async function Oficina3D({ params }: PageProps<"/areas/[codigo]/3d">) {
  await connection();
  const { codigo } = await params;
  const oficina = await cargarOficina(codigo);
  if (!oficina) notFound();

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <div className="flex flex-wrap gap-x-5 gap-y-1">
          <Link href="/" className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
            <Icono nombre="arrow-left" /> Procesos
          </Link>
          <Link href="/mapa-3d" className="inline-flex items-center gap-1.5 text-sm font-medium text-primario hover:text-primario-hover">
            <Icono nombre="building" /> Todas las áreas en 3D
          </Link>
        </div>
        <p className="text-lg font-bold text-primario">Mapa del área</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">{oficina.nombre}</h1>
        <p className="text-texto-suave">
          La oficina del área: sus procesos son escritorios, su gente aparece por cargo y las líneas unen los procesos que se
          entregan algo.{" "}
          <a href="#en-texto" className="font-medium text-primario hover:text-primario-hover">
            Ver en texto
          </a>
        </p>
        <SelectorVista codigo={oficina.codigo} actual="3d" />
      </div>
      <Vista3D oficinas={[oficina]} />
      <ListaOficinas oficinas={[oficina]} />
    </div>
  );
}

export default function Pagina(props: PageProps<"/areas/[codigo]/3d">) {
  return (
    <Suspense fallback={<p className="text-texto-suave">Cargando oficina…</p>}>
      <Oficina3D {...props} />
    </Suspense>
  );
}
