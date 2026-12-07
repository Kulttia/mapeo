import type { MensajeEntrevista } from "@/db/schema";

export const ESTADO_ENTREVISTA: Record<string, { texto: string; clase: string }> = {
  convocada: { texto: "Sin empezar", clase: "bg-baldosa text-terciario" },
  en_curso: { texto: "En curso", clase: "bg-alerta-suave text-alerta" },
  pausada: { texto: "En pausa", clase: "bg-info-suave text-info" },
  completada: { texto: "Completada", clase: "bg-exito-suave text-exito" },
  vencida: { texto: "Vencida", clase: "bg-error-suave text-error" },
};

/** Estado para mostrar: una entrevista en curso cuyo último mensaje es la pausa se ve "En pausa". */
export function estadoVisible(e: { estado: string; mensajes: MensajeEntrevista[] | null }) {
  return e.estado === "en_curso" && e.mensajes?.at(-1)?.pausa ? "pausada" : e.estado;
}
