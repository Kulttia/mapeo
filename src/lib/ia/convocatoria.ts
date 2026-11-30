import { z } from "zod";
import { pedirJson } from "./cliente";
import { NUCLEO } from "./nucleo";
import { REGLAS_MAP } from "./entrevista";

const Correo = z.object({
  asunto: z.string().describe("Asunto corto y cercano, sin signos de exclamación"),
  cuerpo: z.string().describe("Texto plano del correo, con el enlace exacto en una línea propia"),
});

const INSTRUCCIONES = `Tarea: redactar el correo con el que Excelencia Operativa invita a una persona del área a conversar con Map.

Escribe como habla Comfama (cercano, claro, sin jerga), en español latino neutro y tuteando con respeto. Debe decir: para qué es (entender cómo se hace el proceso, con sus palabras), que es con Map y que puede hablarle o escribirle, que toma entre 45 y 60 minutos y se puede pausar, que el enlace es personal y no se comparte, y agradecer. Máximo 120 palabras. No inventes fechas límite, premios ni nombres de personas distintos al de quien recibe. El enlace va exacto, sin cambiarlo.`;

export async function redactarConvocatoria(e: { nombre: string; cargo: string; proceso: string; enlace: string }) {
  const r = await pedirJson({
    esquema: Correo,
    sistema: `${NUCLEO}\n\n${REGLAS_MAP}\n\n${INSTRUCCIONES}`,
    contenido: `Nombre: ${e.nombre}\nCargo: ${e.cargo}\nProceso: ${e.proceso}\nEnlace: ${e.enlace}`,
    maxTokens: 1000,
  });
  // El enlace es lo único que no puede faltar ni cambiar.
  const cuerpo = r.datos.cuerpo.includes(e.enlace) ? r.datos.cuerpo : `${r.datos.cuerpo.trim()}\n\nEntra aquí: ${e.enlace}`;
  return { ...r, datos: { asunto: r.datos.asunto.replace(/[\r\n]+/g, " ").trim(), cuerpo } };
}
