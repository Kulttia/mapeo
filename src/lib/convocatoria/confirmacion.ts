/**
 * Nada sale (correo, invitación de Meet) sin que la persona haya visto destinatarios y
 * contenido y confirmado. La pantalla manda el campo "confirmado" solo desde la vista previa.
 */
export function confirmado(form: FormData) {
  return form.get("confirmado") === "si";
}

export const SIN_CONFIRMAR = "Revisa los destinatarios y el contenido y confirma antes de enviar.";
