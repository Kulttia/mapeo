# Mapeo · Documento de entrega

Fecha de corte: 7 de diciembre de 2026 · Versión en producción: rama `main` de este repositorio.

Este documento resume qué se entrega, dónde está, cómo se usa, cómo se opera y qué queda pendiente. Los detalles paso a paso están en la [guía de uso](GUIA.md) y los técnicos en la [arquitectura](ARQUITECTURA.md) y el [plan de Map](PLAN-MAP.md).

> Las credenciales de acceso **no** están en este repositorio (es público). Se entregan por un canal aparte.

---

## 1. Qué es Mapeo

Mapeo es la plataforma de Comfama para levantar, modelar e integrar los procesos de un área. Hace dos cosas:

1. **Convierte reuniones en procesos.** A partir de la transcripción de una reunión (Teams, Word, texto), la IA propone el levantamiento del proceso: ficha, actividades, casuísticas, hallazgos y pendientes, cada dato con su cita. El equipo lo revisa y lo valida, se genera el flujo BPMN 2.0 y se integra en el mapa del área.
2. **Entrevista a las personas con Map.** Map es un agente que conversa con cada persona del área (por texto o por voz), le pregunta cómo hace su trabajo según su cargo y entrega una transcripción que entra al levantamiento como una sesión más.

Regla de fondo en todo el sistema: **la IA propone; una persona decide.** Nada se valida, publica ni envía sin que alguien lo revise y lo confirme.

## 2. Enlaces

| Qué | Dónde |
|---|---|
| Plataforma en producción | https://mapeo-comfama.vercel.app |
| Panel administrativo | https://mapeo-comfama.vercel.app/panel |
| Mapa 3D de todas las áreas | https://mapeo-comfama.vercel.app/mapa-3d |
| Código fuente | https://github.com/Kulttia/mapeo (rama `main`) |
| Estado de la configuración (requiere sesión) | https://mapeo-comfama.vercel.app/api/estado |

Las entrevistas con Map se abren con un enlace único por persona (`/entrevista/<token>`), que no pide usuario ni contraseña y vence a los 45 días.

## 3. Qué se entrega

### 3.1 Levantamiento desde reuniones
- Carga de transcripciones (.docx, .vtt, .txt) por área y proceso.
- Levantamiento AS IS con IA: ficha, actividades, casuísticas, diagnóstico y pendientes, cada dato con su cita y su nivel de certeza (confirmado, inferido, pendiente).
- Revisión dato por dato con la transcripción al lado; validación del levantamiento.
- Varias sesiones alimentan la misma ficha (versiones).

### 3.2 Modelado e integración
- Flujo BPMN 2.0 generado (un carril por responsable, una compuerta por casuística), editable y descargable para Bizagi Modeler.
- Mapa del área: relaciones entre procesos, inconsistencias, matriz de quién participa en qué y oportunidades de mejora.
- **Vista 3D del mapa**: cada área es una oficina; los procesos son escritorios con su estado, las personas aparecen por cargo y las líneas unen los procesos que se entregan algo. Se rota, se acerca y se toca un proceso para abrirlo. Tiene versión en texto para lectores de pantalla.
- Exportación del área a Excel o CSV.

### 3.3 Map, el entrevistador
- Guion por cargo, generado con los documentos vigentes del área y lo que ya se sabe del proceso, editable antes de enviar.
- Conversación por texto o por voz (voz de Google, español latino). Map no repite lo que dice la persona: sigue la conversación.
- **Modo conversación (manos libres)**: Map escucha sin tocar el micrófono, envía cuando la persona termina de hablar y se le puede interrumpir mientras habla. Recomendado con audífonos.
- **Archivos**: cuando la persona menciona un archivo, Map se lo pide y la persona lo adjunta (imágenes, PDF, Word, Excel, CSV, texto; hasta 4 MB y 8 por entrevista). Map lee el contenido y pregunta por él.
- **Pausa y reagendar**: la persona puede pausar, elegir cuándo sigue (recibe un recordatorio para su calendario) y retomar en el mismo enlace, o terminar y ver el resumen.
- Al final Map muestra un resumen, la persona lo confirma o lo corrige, y la entrevista entra al proceso como una sesión de levantamiento.
- Aviso de tratamiento de datos (Ley 1581 de 2012) antes de empezar.

### 3.4 Convocatoria
- Envío de la invitación por correo (Gmail de quien envía), WhatsApp (enlace listo para enviar) o reunión de Google Meet.
- Antes de enviar, la pantalla muestra destinatarios y contenido y pide confirmación. Queda un historial de cada envío.

### 3.5 Documentos del área
- Carga de manuales, formatos y normas; los vigentes acompañan a la IA en el levantamiento, el mapa y las entrevistas.
- **Repositorio del área**: reúne los documentos del equipo y los archivos que adjuntan las personas en las entrevistas, con búsqueda por nombre y por contenido, filtros por origen, tipo y proceso, y descarga. De los adjuntos se muestra el cargo de quien lo subió, no su nombre.

### 3.6 Panel administrativo
- Por mes y por área: tiempo de levantamiento (sesiones y conversaciones con Map, sin contar pausas largas), entrevistas completadas frente a convocadas, áreas con actividad y procesos levantados.
- Gráfica del tiempo de levantamiento por día, cumplimiento por área y calendario con entrevistas, sesiones, convocatorias, reuniones de Meet y retomas de entrevistas en pausa.
- Informe del mes en Excel o CSV (resumen por área y detalle).

## 4. Cómo se entra

1. Abrir https://mapeo-comfama.vercel.app e ingresar con el usuario y la contraseña entregados por canal aparte. La sesión dura 8 horas.
2. Las acciones que crean datos o gastan créditos de IA (subir transcripciones, crear entrevistas, enviar invitaciones) piden además la **clave del piloto**, también entregada por canal aparte.
3. Para Gmail y Meet, cada analista conecta su cuenta de Google desde la página de convocatoria del área.

## 5. Cómo está construido

| Pieza | Tecnología |
|---|---|
| Aplicación | Next.js 16 (App Router, Server Actions), React 19, TypeScript, Tailwind CSS 4 |
| Base de datos | PostgreSQL en Neon (producción) con Drizzle ORM; PGlite en local |
| IA | Claude Haiku 5.5 (Anthropic), con salidas estructuradas y lectura de imágenes |
| Voz | Google Cloud Text-to-Speech (voz Chirp 3 HD "Kore") y reconocimiento de voz del navegador |
| Correo y reuniones | Gmail y Google Calendar/Meet por OAuth; tokens cifrados con AES-256-GCM |
| Vista 3D | three.js con React Three Fiber |
| Despliegue | Vercel, proyecto `mapeo-comfama`, con despliegue automático al hacer push a `main` |
| Diseño | Sistema de diseño de Comfama (`src/app/globals.css`, `src/app/icons.css`, `public/brand`) |

La configuración se hace solo con variables de entorno (ver [README](../README.md#variables-de-entorno) y `.env.example`); ninguna clave está en el código.

## 6. Cómo se opera

- **Publicar un cambio**: hacer push a `main`. Vercel despliega solo en cerca de un minuto.
- **Cambios de base de datos**: las migraciones están en `drizzle/` (0000 a 0008). Antes de publicar un cambio que las incluya, aplicarlas en Neon con `npx tsx --env-file=.env.local scripts/migrate.ts`. Todas las migraciones hasta la 0008 ya están aplicadas en producción.
- **Desarrollo local sin tocar producción**: `MAPEO_BD_LOCAL=1 npm run dev` usa una base PGlite en el equipo. Nunca correr `npm run db:seed` contra Neon: reemplaza el área de ejemplo.
- **Verificación**: `npm test` (131 pruebas), `npm run typecheck` y `npm run lint`.
- **Estado**: `/api/estado` (con sesión) dice qué servicios están configurados sin mostrar las claves.

## 7. Costos de operación

La IA se cobra por uso. Con Claude Haiku 5.5 (US$0,10 por millón de tokens de entrada y US$0,50 por millón de salida), lo medido el 7 de diciembre de 2026 en producción fue:

| Qué | Costo aproximado |
|---|---|
| Una entrevista con Map (8 a 27 mensajes) | US$0,004 a US$0,016 |
| Un levantamiento con IA de una sesión | US$0,015 |
| Todo el día (3 entrevistas y 1 levantamiento) | US$0,04 |

No incluye la voz de Google (se cobra por caracteres y se ve en la facturación de Google Cloud) ni los planes de Vercel y Neon. Cada entrevista tiene un tope de consumo para evitar gastos inesperados.

## 8. Seguridad y datos

- Las entrevistas tienen datos personales reales del piloto (Ley 1581 de 2012): la persona acepta el aviso de tratamiento de datos antes de empezar.
- Toda la plataforma, salvo el enlace de entrevista, pide sesión; cada acción del servidor revisa la sesión por su cuenta.
- Las descargas de archivos y adjuntos piden sesión y se entregan como descarga, nunca para abrir en el navegador.
- Las exportaciones a Excel y CSV neutralizan textos que Excel podría ejecutar como fórmula.
- Cabeceras de seguridad activas (sin marcos externos, micrófono solo en el propio sitio).

**Pendientes de seguridad (recomendados antes de abrir el uso):**
1. Cambiar el usuario y la contraseña de producción por unos propios (variables `MAPEO_USUARIO`, `MAPEO_CLAVE` y `MAPEO_SECRETO_SESION` en Vercel) y migrar después a la cuenta corporativa de Comfama.
2. Decidir si el repositorio debe ser privado y proteger la rama `main`.
3. Separar la base de datos de los previews de la de producción.
4. Poner topes de gasto en Anthropic y Google Cloud y límites de uso en Vercel.
5. Limitar a quién se puede enviar correo o reunión desde la plataforma.
6. Actualizar Next.js a la versión 16.5.1 o superior.

## 9. Limitaciones conocidas

- El ingreso es simulado (un usuario compartido); no hay roles por persona todavía.
- El modo manos libres depende del reconocimiento de voz del navegador: funciona mejor en Chrome o Edge y con audífonos.
- Las reuniones de Meet enviadas antes del 7 de diciembre de 2026 no aparecen en el calendario del panel (antes no se guardaba la fecha), y los documentos cargados antes de esa fecha no tienen el archivo original para descargar.
- Los archivos se guardan en la misma base de datos (hasta 4 MB cada uno); para volumen alto conviene moverlos a un almacenamiento de archivos.

## 10. Siguientes pasos sugeridos

1. Cerrar los pendientes de seguridad de la sección 8.
2. Ingreso con la cuenta corporativa (Microsoft Entra ID) y roles por área.
3. Importar las reuniones directamente desde Microsoft Teams.
4. Llevar el piloto a una segunda área y comparar tiempos y cumplimiento en el panel.
