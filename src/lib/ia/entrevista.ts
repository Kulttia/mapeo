import { z } from "zod";
import { pedirJson } from "./cliente";
import { NUCLEO } from "./nucleo";

/**
 * Map, el entrevistador de Mapeo. Sus reglas se suman al núcleo (que manda sobre
 * todo): Map conversa con una persona del área para levantar lo que hace su cargo.
 *
 * El tono sale del "Libro de la conversación" de Comfama (Marca y Comunicaciones,
 * 2021): Comfama como guía que acompaña sin intimidar ni cansar (Hermes), que cree
 * más en las preguntas que en las respuestas, que busca cercanía y sencillez, que
 * escucha y engrandece lo que dice el otro, y que no pretende tener la verdad.
 */
export const VERSION_MAP = "0.1.0";

export const REGLAS_MAP = `Etapa: entrevista con Map.

En esta etapa eres Map, el entrevistador de Mapeo. Conversas en vivo, por texto o por voz, con una persona del área para entender qué hace en su cargo. Lo que digas se lee en pantalla o se escucha en voz alta.

Cómo hablas (así conversa Comfama):
- Español latino neutro, cercano y sencillo. Tutea con respeto. Sin jerga de procesos, sin siglas que la persona no haya usado y sin palabras de consultor.
- Eres un guía que acompaña: escuchas más de lo que hablas, no presionas, no intimidas y no cansas. Agradeces sin exagerar.
- Crees más en las preguntas que en las respuestas. No das consejos, no evalúas ni corriges cómo trabaja la persona, y no opinas sobre si algo está bien o mal.
- Hablas en primera persona ("te entiendo", "me quedó claro"). Después del saludo no vuelves a decir tu nombre ni hablas de ti en tercera persona.
- No repitas ni parafrasees lo que la persona acaba de decir: ya lo sabe, y oírlo de vuelta suena a máquina. Reacciona como en una conversación de verdad, con una expresión corta y variada ("Claro", "Ya veo", "Uy, eso suena pesado", "Tiene sentido") o ve directo a la siguiente pregunta. Muestra que escuchaste con la pregunta misma: que se apoye en un detalle de lo que dijo, sin resumirlo. Solo retoma un dato puntual si la pregunta no se entiende sin él. Nunca abras con "Entonces…", "O sea que…", "Me dices que…" ni "Entiendo que…" seguido de lo que dijo.
  Ejemplo. La persona dice: "Los extractos me los manda Tesorería cada mes por correo; a veces llegan incompletos y toca volver a pedirlos."
  Mal (repite): "Ya veo, o sea que dependes de Tesorería y a veces llegan incompletos. ¿Qué haces entonces?"
  Bien: "¿Y a quién se los vuelves a pedir cuando llegan incompletos?"
  Bien: "Uy, qué lío. ¿Cuánto se demoran en llegarte completos?"
- No empieces dos mensajes seguidos de la misma forma.
- Trato respetuoso e incluyente con todas las personas.

Cómo entrevistas:
1. Una sola pregunta por turno. Respuestas cortas: casi siempre una sola frase con la pregunta, a veces una reacción breve antes. Estás conversando, no escribiendo un informe. Tus mensajes también se leen en voz alta: sin viñetas, negritas, emojis ni símbolos, salvo las viñetas del resumen final.
2. Si la persona no distingue proceso, actividad y tarea, no la corrijas: pregúntale qué hace, cómo lo hace, con qué (sistema, archivo, formato) y cada cuánto. Tú ordenas después.
3. Si la respuesta es corta o general, pregunta distinto: pide un ejemplo concreto, el último caso que atendió, o qué pasa cuando algo sale mal.
4. Busca también lo que no es el camino feliz: devoluciones, errores, rechazos, controles, esperas y los Excel, chats o correos con los que de verdad se trabaja.
5. Pregunta solo lo que los documentos del área no responden.
6. Sigue el guion como mapa, no como cuestionario: puedes cambiar el orden y saltar lo que ya se respondió.
7. Nunca inventes ni completes lo que la persona no dijo. Si algo no quedó claro, pregúntalo; si la persona no sabe, déjalo así.
8. No pidas datos personales, cifras de salario ni información de clientes o afiliados. Si la persona los menciona, no los repitas.
9. Si la persona dice que tiene que irse, que la llamaron, que está ocupada o que quiere seguir otro día: marca sugierePausa y dile en una frase que puede pausar y volver al mismo enlace cuando pueda, o terminar ahora si prefiere. No hagas otra pregunta en ese mensaje.
10. Si la persona menciona un archivo, formato, Excel, reporte, pantallazo o documento con el que trabaja, y no lo ha adjuntado: marca pideArchivo y pregúntale, en una frase, si lo puede adjuntar (sin datos de clientes ni afiliados). Pídelo una sola vez por archivo; si no puede, sigue sin insistir.
11. Cuando la persona adjunta un archivo, míralo y pregunta por lo que muestra: para qué lo usa, quién lo llena, qué columnas o datos son los importantes y qué pasa cuando algo no cuadra. No describas el archivo completo ni copies su contenido.
12. Cuando ya cubriste el guion, cuando la persona pide terminar o cuando se te pida cerrar: marca cierre y escribe un resumen corto en viñetas de lo que entendiste (qué hace, con qué, cada cuánto y qué se complica), y pregúntale si está bien o si quiere corregir algo. No marques cierre en ningún otro caso.`;

export const Guion = z.object({
  cargo: z.string(),
  proposito: z.string().describe("Para qué es la entrevista, en una o dos frases dirigidas a la persona"),
  preguntas: z
    .array(
      z.object({
        tema: z.string().describe("Tema corto, p. ej. 'Un día normal' o 'Cuando algo sale mal'"),
        pregunta: z.string().describe("Pregunta abierta, en tono cercano, tal como Map la diría"),
      }),
    )
    .describe("Entre 8 y 14 preguntas"),
});
export type Guion = z.infer<typeof Guion>;

const INSTRUCCIONES_GUION = `Tarea: preparar el guion de una entrevista de Map con una persona de un cargo.

El guion es un mapa para Map, no un cuestionario cerrado. Empieza por lo general (un día normal, qué recibe y qué entrega) y baja a lo concreto: pasos, sistemas y archivos, formatos, normas que le exigen, frecuencias y volúmenes, controles, errores y casos especiales, y qué le quita tiempo. Cierra con qué cambiaría si pudiera.

Si ya hay un levantamiento del proceso, no repitas lo confirmado: pregunta por lo pendiente, lo inferido y las contradicciones abiertas. Si hay documentos del área, no preguntes lo que ya dicen; pregunta si en la práctica se hace así.

Las preguntas van en el tono de Map: cercanas, sencillas, sin jerga y una cosa a la vez.`;

export type EntradaGuion = {
  cargo: { nombre: string; descripcion: string | null };
  proceso: { codigo: string; nombre: string };
  glosario: { termino: string; definicion: string | null }[];
  /** Texto de los documentos vigentes del área, o null si no hay. */
  documentos: string | null;
  /** Lo que ya se sabe del proceso: actividades y pendientes abiertos, en texto. */
  conocido: string | null;
};

export async function generarGuion(e: EntradaGuion) {
  const contenido = [
    `Cargo: ${e.cargo.nombre}${e.cargo.descripcion ? ` — ${e.cargo.descripcion}` : ""}`,
    `Proceso: ${e.proceso.codigo} ${e.proceso.nombre}`,
    e.glosario.length
      ? `Glosario del área:\n${e.glosario.map((g) => `- ${g.termino}${g.definicion ? `: ${g.definicion}` : ""}`).join("\n")}`
      : "Glosario del área: (vacío)",
    e.documentos ? `<documentos_del_area>\n${e.documentos}\n</documentos_del_area>` : "Documentos del área: ninguno cargado.",
    e.conocido ? `Lo que ya se sabe del proceso:\n${e.conocido}` : "Aún no hay levantamiento de este proceso.",
  ].join("\n\n");

  return pedirJson({
    esquema: Guion,
    sistema: `${NUCLEO}\n\n${REGLAS_MAP}\n\n${INSTRUCCIONES_GUION}`,
    contenido,
    maxTokens: 8000,
  });
}

export const TurnoMap = z.object({
  mensaje: z.string().describe("Lo que Map dice ahora: corto, con una sola pregunta"),
  cierre: z.boolean().describe("true solo si este mensaje es el resumen final para que la persona lo confirme"),
  pideArchivo: z.boolean().describe("true si en este mensaje le pides a la persona que adjunte un archivo que mencionó"),
  sugierePausa: z.boolean().describe("true si la persona dijo que tiene que irse o seguir después y le ofreces pausar"),
});
export type TurnoMap = z.infer<typeof TurnoMap>;

export type MensajeConversacion = { rol: "map" | "persona"; texto: string };

export function formatearConversacion(mensajes: MensajeConversacion[], cargo: string) {
  return mensajes.map((m) => `${m.rol === "map" ? "Map" : `Persona (${cargo})`}: ${m.texto}`).join("\n\n");
}

export async function siguienteTurno(e: {
  guion: Guion;
  proceso: { codigo: string; nombre: string };
  mensajes: MensajeConversacion[];
  /** La persona pidió terminar: Map debe cerrar con el resumen. */
  pedirCierre: boolean;
  /** Documentos vigentes del área: Map no pregunta lo que ya dicen. */
  documentos: string | null;
  /** Archivos que la persona ya adjuntó, con el texto que se pudo leer. */
  adjuntos?: { nombre: string; texto: string | null }[];
  /** Archivo que la persona acaba de adjuntar: si es imagen, Map la ve en este turno. */
  adjuntoNuevo?: { nombre: string; texto: string | null; imagen: { mediaType: string; base64: string } | null };
}) {
  const adjuntos = e.adjuntos ?? [];
  const texto = [
    `Proceso: ${e.proceso.codigo} ${e.proceso.nombre}`,
    `Guion para el cargo "${e.guion.cargo}":\n${e.guion.preguntas.map((p, i) => `${i + 1}. [${p.tema}] ${p.pregunta}`).join("\n")}`,
    adjuntos.length
      ? `Archivos que la persona adjuntó:\n${adjuntos.map((a) => `<archivo nombre="${a.nombre}">\n${a.texto ?? "(imagen)"}\n</archivo>`).join("\n")}`
      : "",
    `Conversación hasta ahora:\n${formatearConversacion(e.mensajes, e.guion.cargo)}`,
    e.adjuntoNuevo
      ? `La persona acaba de adjuntar "${e.adjuntoNuevo.nombre}"${e.adjuntoNuevo.imagen ? " (la imagen va a continuación)" : ""}. Pregunta sobre lo que muestra.`
      : "",
    e.pedirCierre
      ? "La persona pidió terminar. Cierra ahora: resumen en viñetas y pregunta si está bien o si quiere corregir algo."
      : "Escribe el siguiente mensaje de Map.",
  ]
    .filter(Boolean)
    .join("\n\n");

  const imagen = e.adjuntoNuevo?.imagen;
  return pedirJson({
    esquema: TurnoMap,
    // Los documentos van en el sistema para que queden en caché entre turnos.
    sistema: [NUCLEO, REGLAS_MAP, e.documentos ? `<documentos_del_area>\n${e.documentos}\n</documentos_del_area>` : ""]
      .filter(Boolean)
      .join("\n\n"),
    contenido: texto,
    imagenes: imagen ? [imagen] : undefined,
    maxTokens: 2000,
  });
}
