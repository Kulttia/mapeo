import type { Metadata } from "next";
import { cookies } from "next/headers";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { Icono } from "@/components/icono";
import { cargarPorToken } from "@/lib/entrevista/servicio";
import { COOKIE_SESION, verificarToken } from "@/lib/sesion";
import { hayVoz } from "@/lib/voz/proveedor";
import { Bienvenida } from "./bienvenida";
import { Conversacion } from "./conversacion";
import { Pausada } from "./pausa";

export const metadata: Metadata = { title: "Entrevista con Map · Comfama", robots: { index: false, follow: false } };

export const maxDuration = 120;

const BOTON =
  "inline-flex h-11 items-center justify-center gap-2 rounded-full bg-primario px-6 text-sm font-bold text-white hover:bg-primario-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primario";

/**
 * Salida de las pantallas finales. La persona entrevistada no tiene cuenta en Mapeo: nunca la
 * mandamos a una pantalla de ingreso. Si quien mira es un analista con sesión (probando el
 * enlace), le ofrecemos volver a Mapeo.
 */
async function Salida({ volverA }: { volverA: string }) {
  const analista = await verificarToken((await cookies()).get(COOKIE_SESION)?.value);
  if (analista) {
    return (
      <Link href={volverA} className={BOTON}>
        <Icono nombre="arrow-left" /> Volver a Mapeo
      </Link>
    );
  }
  return (
    <>
      <a href="https://www.comfama.com" className={BOTON}>
        Ir a comfama.com <Icono nombre="external-link-alt" />
      </a>
      <p className="text-sm text-texto-suave">O simplemente cierra esta pestaña.</p>
    </>
  );
}

function Aviso({
  icono,
  titulo,
  volverA,
  children,
}: {
  icono: string;
  titulo: string;
  volverA: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto max-w-lg space-y-4 rounded-media bg-lavanda p-6 text-center sm:p-8">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-primario-suave text-2xl text-primario">
        <Icono nombre={icono} />
      </span>
      <h1 className="text-2xl font-bold text-titulo">{titulo}</h1>
      <div className="space-y-2 text-texto-suave">{children}</div>
      <div className="flex flex-col items-center gap-3 pt-2">
        <Salida volverA={volverA} />
      </div>
    </div>
  );
}

async function Entrevista({ params }: { params: PageProps<"/entrevista/[token]">["params"] }) {
  await connection();
  const { token } = await params;
  const c = await cargarPorToken(token);

  if (!c) {
    return (
      <Aviso icono="unlink" titulo="Este enlace no funciona" volverA="/">
        <p>Revisa que lo hayas copiado completo o pide uno nuevo a quien te invitó.</p>
      </Aviso>
    );
  }
  const volverA = `/areas/${c.area}/entrevistas/${c.entrevista.id}`;
  if (c.pantalla === "vencida") {
    return (
      <Aviso icono="clock" titulo="Este enlace venció" volverA={volverA}>
        <p>Si todavía quieres participar, pide un enlace nuevo a quien te invitó.</p>
      </Aviso>
    );
  }
  if (c.pantalla === "completada") {
    return (
      <Aviso icono="check-circle" titulo="¡Gracias por tu tiempo!" volverA={volverA}>
        <p>Tu entrevista quedó guardada. El equipo de Excelencia Operativa la revisa y, si hace falta, te busca para aclarar algo.</p>
      </Aviso>
    );
  }
  if (c.pantalla === "bienvenida") {
    return <Bienvenida token={token} cargo={c.cargo} proceso={c.proceso.nombre} proposito={c.guion.proposito} />;
  }
  if (c.pantalla === "pausada") {
    return (
      <Pausada
        token={token}
        proceso={c.proceso.nombre}
        retomarEn={c.entrevista.retomarEn?.toISOString() ?? null}
        mensaje={c.entrevista.mensajes.at(-1)?.texto ?? ""}
      />
    );
  }
  return (
    <Conversacion
      token={token}
      cargo={c.cargo}
      proceso={c.proceso.nombre}
      mensajes={c.entrevista.mensajes.map(({ rol, texto, cierre, pideArchivo, sugierePausa, adjuntoId }) => ({
        rol,
        texto,
        cierre: Boolean(cierre),
        pideArchivo: Boolean(pideArchivo),
        sugierePausa: Boolean(sugierePausa),
        adjunto: Boolean(adjuntoId),
      }))}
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
