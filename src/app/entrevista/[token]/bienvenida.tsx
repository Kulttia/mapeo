"use client";

import { useActionState } from "react";
import { Icono } from "@/components/icono";
import { aceptar, type EstadoEntrevista } from "./acciones";

const puntos = [
  { icono: "clock", texto: "Toma entre 45 y 60 minutos. Puedes pausar y volver al mismo enlace cuando quieras; sigues donde ibas." },
  { icono: "comments", texto: "Map te pregunta una cosa a la vez. No hay respuestas buenas ni malas: cuéntale cómo lo haces en el día a día." },
  { icono: "check-circle", texto: "Al final Map te muestra un resumen de lo que entendió para que lo confirmes o lo corrijas." },
];

export function Bienvenida({ token, cargo, proceso, proposito }: { token: string; cargo: string; proceso: string; proposito: string }) {
  const [estado, accion, enviando] = useActionState<EstadoEntrevista, FormData>(aceptar.bind(null, token), null);

  return (
    <div className="space-y-8">
      <div className="space-y-3">
        <p className="text-lg font-bold text-primario">{cargo}</p>
        <h1 className="text-[33px] leading-[43px] font-bold text-titulo">Hola, soy Map</h1>
        <p className="text-lg text-texto-suave">
          Voy a conversar contigo sobre tu trabajo en <strong className="text-titulo">{proceso}</strong>. {proposito}
        </p>
      </div>

      <ul className="space-y-3">
        {puntos.map((p) => (
          <li key={p.texto} className="flex gap-3 rounded-baldosa bg-baldosa p-4">
            <Icono nombre={p.icono} className="mt-0.5 text-primario" />
            <span>{p.texto}</span>
          </li>
        ))}
      </ul>

      <form action={accion} className="space-y-4 rounded-media border border-borde p-6">
        <h2 className="flex items-center gap-2 text-lg font-bold text-titulo">
          <Icono nombre="shield-alt" className="text-primario" /> Aviso de tratamiento de datos
        </h2>
        <div className="space-y-2 text-sm text-texto-suave">
          <p>
            Comfama trata tus datos personales según la Ley 1581 de 2012 y su política de tratamiento de datos. Lo que
            cuentes en esta entrevista se usa solo para documentar cómo se hace el proceso y encontrar mejoras.
          </p>
          <p>
            Se guarda el texto de la conversación, no el audio. En los mapas y reportes del área lo que dices aparece por
            cargo, no con tu nombre. Solo el equipo que analiza el proceso ve la conversación completa.
          </p>
          <p>
            Puedes conocer, actualizar, rectificar o pedir que se borren tus datos a través del equipo de Excelencia
            Operativa que te envió este enlace. Por favor no compartas datos de clientes, afiliados ni información
            personal de otras personas.
          </p>
        </div>
        <label className="flex items-start gap-3 rounded-baldosa bg-lavanda p-4">
          <input type="checkbox" name="acepto" required className="mt-1 size-5 accent-primario" />
          <span className="font-medium text-titulo">Leí el aviso y acepto el tratamiento de mis datos para esta entrevista.</span>
        </label>
        {estado?.error && (
          <p role="alert" className="rounded-lg bg-error-suave px-4 py-3 text-sm text-error">
            {estado.error}
          </p>
        )}
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-full bg-primario px-6 font-bold text-white transition hover:bg-primario-hover disabled:opacity-60 sm:w-auto"
        >
          {enviando ? "Empezando…" : "Acepto y empiezo"}
          {!enviando && <Icono nombre="arrow-right" />}
        </button>
      </form>
    </div>
  );
}
