export const ESTADO_ENTREVISTA: Record<string, { texto: string; clase: string }> = {
  convocada: { texto: "Sin empezar", clase: "bg-baldosa text-terciario" },
  en_curso: { texto: "En curso", clase: "bg-alerta-suave text-alerta" },
  completada: { texto: "Completada", clase: "bg-exito-suave text-exito" },
  vencida: { texto: "Vencida", clase: "bg-error-suave text-error" },
};
