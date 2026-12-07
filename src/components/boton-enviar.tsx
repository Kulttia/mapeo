"use client";

import { useFormStatus } from "react-dom";

/** Botón de envío para formularios de servidor: se deshabilita y cambia el texto mientras se envía. */
export function BotonEnviar({
  children,
  enviando,
  className = "",
}: {
  children: React.ReactNode;
  enviando: string;
  className?: string;
}) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} aria-busy={pending} className={`${className} disabled:opacity-60`}>
      {pending ? enviando : children}
    </button>
  );
}
