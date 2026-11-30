# Plan: Map, el entrevistador de Mapeo

Fecha: 30 de noviembre de 2026 · Estado: por implementar · Proyecto Vercel: `mapeo-comfama`

## 1. Qué cambia y por qué

Hoy Mapeo parte de una reunión grupal que ya pasó: se sube la transcripción de Teams, la IA propone el levantamiento y el equipo lo revisa.
Lo que Comfama pidió (reunión con el equipo de procesos del 13 de noviembre de 2026) es **llegar a toda la gente que hace el proceso sin depender solo del equipo de Excelencia Operativa**.

La respuesta es **Map**: un agente que entrevista a cada persona del área, por voz o por texto, con un guion según su cargo.
Cada entrevista entra a Mapeo como una sesión más y alimenta el mismo levantamiento, la misma revisión con citas, el mismo BPMN y el mismo mapa del área.

Principio que no cambia: **la IA propone, una persona decide**. Las reglas de `src/lib/ia/nucleo.ts` siguen mandando en todo, incluidas las entrevistas.

## 2. Alcance

### Entra en esta versión
1. **Map entrevistador** (voz y texto) con guion por cargo, enlace por persona y aviso de tratamiento de datos.
2. **Cinco llaves por actividad**: proceso, cargo, sistema o archivo, documento y norma.
3. **Documentos del área**: subir manuales, formatos y normativa; la IA cruza lo escrito con lo que dice la gente.
4. **Convocatoria**: enviar el enlace de entrevista por correo (Gmail) o WhatsApp, agendar sesiones en Google Meet, y ver quién respondió y quién falta.
5. **Hallazgos por olas**: qué estandarizar, qué compartir y qué automatizar, con impacto (ingresos, costos o riesgo).
6. **Exportar a tablas**: procesos, actividades, cargos y sistemas en .xlsx y .csv.
7. **Lectura por cargo, no por persona** en todo lo que se muestra fuera de la revisión del analista.

### No entra (después)
- Carga en tiempo por cargo y borrador del manual de funciones.
- Lectura comparada entre áreas.
- Integración con Teams (la cuenta de la organización no lo permite; se usa Google Meet).

## 3. Decisiones tomadas

| Tema | Decisión | Motivo |
|---|---|---|
| Dónde vive | La app Next.js existente en Vercel | El artefacto de Claude no sirve para personas de Comfama sin cuenta de Claude: la IA y la voz corren con la cuenta de quien abre |
| Reuniones | Google Meet vía Google Calendar | Teams de la organización no permite la API |
| Cerebro de Map | Claude por la API de Anthropic, con el cliente de `src/lib/ia/cliente.ts` | Las reglas de levantamiento ya están escritas para Claude |
| Nombre del agente | Map | Pedido por el dueño del producto |
| Voz | Español latino neutro | Pedido por el dueño del producto |

## 4. Decisiones abiertas (preguntar antes de construir la fase correspondiente)

1. **Proveedor de voz de Map** (fase 3). Opciones:
   - **B (recomendada): por turnos.** Reconocimiento de voz del navegador (Web Speech API, gratis, funciona en Chrome y Edge; en otros navegadores, texto) + Claude + **Google Cloud Text-to-Speech** con voz `es-US` (Neural2 o Chirp 3 HD), la más neutra para Latinoamérica. Mantiene a Claude como cerebro.
   - **A: Gemini Live API.** Conversación de voz continua con interrupciones, más fluida, pero el cerebro sería Gemini y las reglas habría que adaptarlas.
   - Requiere clave: `GOOGLE_TTS_API_KEY` (B) o `GEMINI_API_KEY` (A).
2. **Cómo se conecta Gmail y Calendar** (fase 4):
   - **Recomendada: OAuth de Google** con la cuenta del analista (scopes `gmail.send` y `calendar.events`), tokens cifrados en la base.
   - Alternativa: SDK de Composio con `COMPOSIO_API_KEY`.
3. **Cómo entran las personas entrevistadas**: enlace único con token por persona (recomendado, sin cuenta) frente a ingreso con cuenta corporativa (Entra ID, fase futura).

## 5. Fases

### Fase 0 · Preparación
- Leer `AGENTS.md` y la guía de Next 16 en `node_modules/next/dist/docs/` antes de tocar código.
- `npm install`, `npm test`, `npm run typecheck` en verde antes de empezar.
- Rama nueva: `feat/map-entrevistador`.

### Fase 1 · Modelo de datos (Drizzle, migración nueva en `drizzle/`)
- `origen_sesion`: agregar `"entrevista"`.
- Tabla `cargo` (id, area_id, nombre, descripcion).
- Tabla `persona` (id, area_id, cargo_id, nombre, correo, telefono, consentimiento_en). Separa **cargo** de **persona**.
- Tabla `documento` (id, area_id, tipo: manual | formato | norma | otro, titulo, archivo, texto_extraido, vigente_desde).
- Tabla `entrevista` (id, persona_id, proceso_id nullable, token unico, estado: convocada | en_curso | completada | vencida, ronda 1|2, guion jsonb, sesion_id cuando se completa, enviada_en, completada_en).
- Tabla `adjunto` (id, entrevista_id, nombre, tipo, ruta): archivos de trabajo que sube la persona (Excel, fotos, pantallazos).
- Tabla `envio` (id, area_id, canal: correo | whatsapp | meet, destinatarios jsonb, asunto, estado, enlace, creado_en): historial de convocatoria.
- En el JSON de la ficha (`src/lib/ia/esquemas.ts`), cada `Actividad` gana: `cargo`, `documento`, `norma` (nullable). `responsable` se mantiene para no romper lo existente.
- Nuevo tipo de hallazgo: `brecha_documento` (lo escrito no coincide con lo que se hace).
- Hallazgos por olas en el mapa del área: `{ recomendacion: estandarizar | compartir | automatizar, impacto: ingresos | costos | riesgo, ola: 1 | 2 | 3, procesos, evidencia }`.
- Seed: cargos de ejemplo para el área financiera ficticia.

### Fase 2 · Documentos del área
- Pantalla en `/areas/[codigo]/documentos`: subir PDF, DOCX o TXT; extraer texto en el servidor; listar con tipo y vigencia.
- El levantamiento y la integración del área reciben un resumen de los documentos vigentes del área como contexto.
- Regla nueva para el núcleo: "Si lo que dice la persona contradice un documento, regístralo como `brecha_documento` con la cita de la transcripción y el documento con su sección. No elijas cuál tiene razón."
- Criterio: cada `brecha_documento` cita el documento y el segmento; no nombra a la persona en vistas por cargo.

### Fase 3 · Map entrevistador
- Ruta pública `/entrevista/[token]` (fuera del proxy de sesión, valida el token).
  1. Bienvenida de Map, propósito, duración estimada (45 a 60 min, se puede pausar y retomar) y **aviso de tratamiento de datos (Ley 1581 de 2012)** con aceptación explícita. Sin aceptación no empieza.
  2. Conversación por voz (si el navegador lo permite) o texto. Botón grande para hablar, la barra espaciadora también sirve, y transcripción visible de lo que dice cada uno.
  3. Subir archivo de trabajo en cualquier momento; Map pregunta sobre lo que se sube.
  4. Cierre: resumen de lo entendido para que la persona confirme o corrija.
- **Guion por cargo** (`src/lib/ia/entrevista.ts`): Claude lo genera a partir del cargo, el proceso, el glosario, los documentos del área y lo que ya se sabe del levantamiento. El analista lo puede editar antes de convocar.
- **Reglas de Map** (se suman al núcleo):
  - Habla como habla Comfama: cercano, claro, sin jerga de procesos. Si la persona no distingue proceso, actividad y tarea, no la corrige: pregunta qué hace, cómo, con qué y cada cuánto, y Map ordena.
  - Pregunta solo lo que los documentos no responden.
  - Si la respuesta es corta, pregunta distinto: un ejemplo concreto, el último caso, qué pasa cuando algo sale mal.
  - Una pregunta a la vez. Respuestas de Map cortas (está hablando, no escribiendo).
  - Nunca inventa ni completa lo que la persona no dijo.
- **Estado de la conversación** en servidor (tabla `entrevista` + mensajes), para retomar si se cae la conexión.
- Al completar: la conversación se guarda como `transcripcion` con segmentos (hablante = cargo, no nombre, en las vistas por cargo) y se crea una `sesion` con origen `entrevista`. Desde ahí sigue el flujo existente (`completarProcesamiento`).
- **Voz**: según la decisión abierta 1. Endpoint `POST /api/voz` que recibe texto y devuelve audio MP3 de la voz elegida; la clave vive solo en el servidor.
- **Segunda ronda**: el analista puede lanzar una ronda 2 para una persona; el guion incluye lo que dijeron sus pares del mismo cargo (sin nombrarlos).
- Criterios:
  - Una entrevista de prueba con el guion de "Analista de cuentas por pagar" produce una sesión que el levantamiento procesa sin errores.
  - Cortar la conexión a mitad y volver al enlace retoma donde iba.
  - Sin consentimiento no se guarda nada de la conversación.

### Fase 4 · Convocatoria, correo, WhatsApp y Meet
- Pantalla `/areas/[codigo]/convocatoria`: personas con cargo, correo y teléfono; estado de cada entrevista (convocada, en curso, completada, sin responder); botón "Enviar enlace".
- **Correo** por Gmail: plantilla editable, opción "Redactar con IA". **Siempre** muestra destinatarios y texto antes de enviar y pide confirmación.
- **WhatsApp**: enlace `https://wa.me/<número>?text=<mensaje>` con el mensaje listo (sin API; lo envía el analista). Normalizar números colombianos a `57XXXXXXXXXX`.
- **Google Meet**: crear evento en Google Calendar con enlace de Meet, invitados, zona `America/Bogota`, descripción con los pendientes abiertos del proceso. Confirmación antes de crear.
- Desde la pestaña Levantamiento de un proceso: "Agendar sesión de seguimiento" con los pendientes abiertos ya puestos en la agenda.
- Todo envío queda en la tabla `envio`.
- Criterio: nada sale sin que el analista vea destinatarios y contenido y confirme.

### Fase 5 · Hallazgos por olas
- `src/lib/ia/mapa.ts`: el esquema `MapaIntegrado` gana `oportunidades` con recomendación, impacto, ola, procesos y evidencia.
- Vista en el mapa del área agrupada por ola.
- Criterio: cada oportunidad dice de dónde sale (proceso y cita o documento), a qué apunta y en qué ola va.

### Fase 6 · Exportar a tablas
- Botón en el mapa del área: descarga .xlsx con hojas Procesos, Actividades (con las cinco llaves), Cargos, Sistemas, Hallazgos y Oportunidades, más los mismos datos en .csv.
- Criterio: las tablas cuadran con lo publicado en el mapa (mismos conteos).

### Fase 7 · Lectura por cargo
- En el mapa del área, las matrices y las exportaciones, se muestra **cargo**, no nombre de persona.
- En un cargo de una sola persona, los hallazgos se muestran sin atribuirlos.
- La revisión con transcripción (solo analistas) sí muestra nombres, como hoy.

## 6. Variables de entorno nuevas (solo en Vercel y `.env.local`, nunca en el repositorio)

| Variable | Para qué |
|---|---|
| `GOOGLE_TTS_API_KEY` o `GEMINI_API_KEY` | Voz de Map (según decisión 1) |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth para Gmail y Calendar (o `COMPOSIO_API_KEY`) |
| `MAPEO_CIFRADO_TOKENS` | Clave para cifrar los tokens de Google en la base |
| `MAPEO_URL_PUBLICA` | Base de los enlaces de entrevista |

Actualizar `.env.example`, la tabla del README y `/api/estado` (que informe si están configuradas, sin mostrarlas).

## 7. Riesgos

- **Costo de IA por entrevista**: una entrevista de 45 minutos es una conversación larga con Claude. Medir tokens por entrevista en `ejecucion_ia` desde la primera prueba y estimar el costo para 35 personas por área antes de convocar.
- **Navegadores sin reconocimiento de voz** (Safari, Firefox): Map debe funcionar por texto sin perder nada.
- **Datos personales**: consentimiento antes de empezar, lectura por cargo, y política de retención de audios (recomendado: no guardar audio, solo texto).
- **Respuestas cortas o evasivas**: medir cuántas entrevistas terminan con menos de 10 actividades y ajustar el guion.
- **Alcance**: esto convierte a Mapeo en un producto que compite con propuestas de consultoría con equipo humano detrás. El método (guiones, validación con el dueño del área, criterios de aceptación) sigue dependiendo de Excelencia Operativa.

## 8. Orden sugerido y entregables por fase

1. Fase 0 y 1 → migración aplicada, tests en verde, seed actualizado.
2. Fase 3 en modo texto (sin voz) → entrevista completa de punta a punta.
3. Decisión de voz → voz de Map.
4. Fase 4 → convocatoria.
5. Fases 2, 5, 6 y 7.
6. Desplegar a una rama de preview en Vercel y probar con dos personas reales antes de producción.

Cada fase termina con: `npm test`, `npm run typecheck`, `npm run lint` en verde, la app probada en el navegador y un commit.

---

## Prompt para Claude Code

Pega esto en Claude Code, abierto en la carpeta del proyecto Mapeo:

> Vamos a extender Mapeo según el plan en `docs/PLAN-MAP.md`. Léelo completo, junto con `README.md`, `docs/ARQUITECTURA.md` y `AGENTS.md`. Antes de escribir código, lee la guía de Next 16 en `node_modules/next/dist/docs/` como pide `AGENTS.md`.
>
> Trabaja por fases, en el orden de la sección 8, en la rama `feat/map-entrevistador`. Antes de cada fase dame un plan corto de los archivos que vas a tocar y espera mi visto bueno. Al terminar cada fase: `npm test`, `npm run typecheck` y `npm run lint` en verde, prueba la app en el navegador con `npm run dev` y haz commit.
>
> Reglas:
> - Las reglas de `src/lib/ia/nucleo.ts` mandan sobre todo, también sobre Map. La IA propone; una persona decide.
> - No inventes datos, nombres ni correos de prueba que puedan recibir mensajes reales. Para pruebas de envío usa mi propio correo.
> - Nada se envía (correo, invitación de Meet) sin que la interfaz muestre destinatarios y contenido y pida confirmación.
> - Claves solo en variables de entorno; nunca en el código ni en commits. Actualiza `.env.example` y `/api/estado`.
> - No borres archivos ni carpetas sin preguntarme.
> - Mantén el sistema de diseño de Comfama (`src/app/globals.css`, `icons.css`, `public/brand`) en todo lo nuevo, incluida la pantalla pública de entrevista.
> - El agente se llama Map y habla en español latino neutro.
>
> Antes de la fase 3 (voz) y la fase 4 (Gmail y Calendar), pregúntame las decisiones abiertas de la sección 4. Arranca con la fase 0.
