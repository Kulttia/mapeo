import type { Metadata } from "next";
import Image from "next/image";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { cargarPorToken } from "@/lib/entrevista/servicio";
import { hayVoz } from "@/lib/voz/proveedor";
import { Bienvenida } from "./bienvenida";
import { Conversacion } from "./conversacion";

export const metadata: Metadata = { title: "Entrevista con Map · Comfama", robots: { index: false, follow: false } };

export const maxDuration = 120;

function Aviso({ icono, titulo, children }: { icono: string; titulo: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-media bg-lavanda p-8 text-center">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-primario-suave text-2xl text-primario">
        <Icono nombre={icono} />
      </span>
      <h1 className="text-2xl font-bold text-titulo">{titulo}</h1>
      <div className="space-y-2 text-texto-suave">{children}</div>
    </div>
  );
}

async function Entrevista({ params }: { params: PageProps<"/entrevista/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const c = await cargarPorToken(token);

  if (!c) {
    return (
      <Aviso icono="unlink" titulo="Este enlace no funciona">
        <p>Revisa que lo hayas copiado completo o pide uno nuevo a quien te invitó.</p>
      </Aviso>
    );
  }
  if (c.pantalla === "vencida") {
    return (
      <Aviso icono="clock" titulo="Este enlace venció">
        <p>Si todavía quieres participar, pide un enlace nuevo a quien te invitó.</p>
      </Aviso>
    );
  }
  if (c.pantalla === "completada") {
    return (
      <Aviso icono="check-circle" titulo="¡Gracias por tu tiempo!">
        <p>Tu entrevista quedó guardada. El equipo de Excelencia Operativa la revisa y, si hace falta, te busca para aclarar algo.</p>
        <p>Ya puedes cerrar esta página.</p>
      </Aviso>
    );
  }
  if (c.pantalla === "bienvenida") {
    return <Bienvenida token={token} cargo={c.cargo} proceso={c.proceso.nombre} proposito={c.guion.proposito} />;
  }
  return (
    <Conversacion
      token={token}
      cargo={c.cargo}
      proceso={c.proceso.nombre}
      mensajes={c.entrevista.mensajes.map(({ rol, texto, cierre }) => ({ rol, texto, cierre: Boolean(cierre) }))}
      confirmar={c.pantalla === "confirmar"}
      vozDisponible={hayVoz()}
    />
  );
}

/** Pantalla pública: la persona entra con el enlace, sin cuenta. Cubre el encabezado de la app. */
export default function PaginaEntrevista(props: PageProps<"/entrevista/[token]">) {
  return (
    <div className="pantalla-publica fixed inset-0 z-50 flex flex-col overflow-y-auto bg-pagina">
      <header className="sticky top-0 z-10 bg-primario text-white">
        <div className="mx-auto flex h-16 max-w-3xl items-center gap-4 px-4">
          <Image src="/brand/logo-comfama-white.svg" alt="Comfama" width={112} height={19} priority className="h-auto" />
          <span className="h-6 w-px bg-white/40" aria-hidden />
          <span className="flex items-center gap-2 font-bold">
            <Icono nombre="chatbot-alt" /> Entrevista con Map
          </span>
        </div>
      </header>
      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 py-8">
        <Suspense
          fallback={
            <p className="flex items-center gap-2 text-texto-suave">
              <span className="size-4 animate-spin rounded-full border-2 border-primario border-t-transparent" />
              Cargando tu entrevista…
            </p>
          }
        >
          <Entrevista params={props.params} />
        </Suspense>
      </main>
    </div>
  );
}
