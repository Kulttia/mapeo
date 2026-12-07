# Mapeo · Arquitectura

Plataforma web para levantar procesos a partir de reuniones de Microsoft Teams, modelarlos en BPMN 2.0 e integrar el mapa de cada área. Inspirada en herramientas como Bizagi, pero centrada en el paso que ellas no resuelven: pasar de una conversación con un área a un flujo documentado y validado.

Este documento describe lo que está construido. La guía para usuarios está en [GUIA.md](GUIA.md).

---

## 1. Recorrido del producto

```mermaid
flowchart LR
  A[Reunión en Teams<br/>con transcripción] --> B[Subir .docx o .vtt]
  B --> C[IA propone el levantamiento:<br/>ficha, actividades,<br/>casuísticas, pendientes]
  C --> D[Analista revisa con la<br/>transcripción al lado]
  D -->|faltan datos| E[Nueva sesión con el área]
  E --> B
  D -->|completo| F[Validar levantamiento]
  F --> G[Generar flujo BPMN]
  G --> H[Ajustar en el editor<br/>y descargar para Bizagi]
  H --> I[Mapa del área:<br/>relaciones e inconsistencias]
```

Cada proceso pasa por tres pasos que la interfaz muestra siempre: **Levantar → Modelar → Integrar**. Cada artefacto tiene estado: `Borrador IA → En revisión → Validado`.

### Conceptos

- **Área**: agrupa procesos (p. ej. Gestión Financiera).
- **Proceso**: tiene código (`P-FIN-01`), sesiones, una ficha viva versionada y un flujo BPMN versionado.
- **Sesión**: una reunión de levantamiento con su transcripción, dividida en segmentos (hablante, minuto, texto).
- **Ficha viva**: el levantamiento acumulado del proceso. Cada sesión procesada crea una versión nueva que integra lo dicho en la sesión con lo que ya se sabía.
- **Flujo levantado vs. flujo modelado**: el levantamiento es lo que el área dijo, con citas y marcas de certeza; el flujo modelado es su traducción a BPMN 2.0.

## 2. Reglas de levantamiento

Viven en `src/lib/ia/nucleo.ts` y se anteponen a toda llamada a la IA:

1. No inventar: cada dato es *confirmado*, *inferido* o *pendiente*.
2. Citar la fuente: sesión y segmento exactos de la transcripción.
3. No quedarse en el camino feliz: variantes, errores, rechazos, controles.
4. Separar lo formal de lo real: Excel locales, chats, correos, controles paralelos.
5. Mostrar las contradicciones con las citas de cada versión.
6. Detectar errores de transcripción con el glosario del área ("efe ciento diez" → F110).
7. La IA propone; una persona decide.
8. Escribir en español claro, con los nombres del área.
9. Si lo que dice la persona contradice un documento del área, registrarlo como brecha con la cita y el documento, sin elegir cuál tiene razón.

## 3. Módulos

| Módulo | Qué hace | Dónde está |
|---|---|---|
| Procesos por área | Inventario de áreas y procesos con su estado | `src/app/page.tsx` |
| Subir transcripción | Recibe .docx, .vtt o .txt de Teams; crea área, proceso y sesión | `src/app/nuevo`, `src/lib/transcripcion` |
| Levantamiento con IA | Extrae ficha, actividades, casuísticas, diagnóstico y pendientes | `src/lib/ia/levantamiento.ts`, `src/lib/levantamiento` |
| Revisión | Aceptar, rechazar o corregir cada dato con la transcripción al lado | `src/components/levantamiento/revision.tsx` |
| Flujo modelado | Genera BPMN 2.0 sin IA, editor bpmn-js, descarga .bpmn y .svg | `src/lib/bpmn`, `src/app/procesos/[codigo]/flujo` |
| Mapa del área | Relaciones e inconsistencias entre procesos (IA), oportunidades por olas (estandarizar, compartir, automatizar) con evidencia, matrices de roles y sistemas; exportación a Excel y CSV por cargo | `src/lib/ia/mapa.ts`, `src/lib/mapa`, `src/app/areas` |
| Documentos del área | Manuales, formatos y normas (PDF, Word, texto): se guarda el texto; los vigentes acompañan a la IA y las diferencias salen como `brecha_documento` | `src/lib/documentos`, `src/app/areas/[codigo]/documentos` |
| Convocatoria | Enlace por correo (Gmail) o WhatsApp, reuniones en Google Meet, historial de envíos; siempre con vista previa y confirmación | `src/lib/convocatoria`, `src/lib/google`, `src/app/areas/[codigo]/convocatoria` |
| Map, el entrevistador | Guion por cargo (IA), entrevista por enlace con aviso de datos, y la conversación entra como sesión del proceso | `src/lib/ia/entrevista.ts`, `src/lib/entrevista`, `src/app/entrevista/[token]`, `src/app/areas/[codigo]/entrevistas` |

## 4. Arquitectura técnica

```mermaid
flowchart TB
  U[Navegador] --> APP[Next.js 16<br/>páginas + server actions]
  APP --> DB[(PostgreSQL<br/>Neon o PGlite local)]
  APP -->|en segundo plano| IA[Claude API<br/>Haiku 5.5 por defecto]
  APP --> BPMN[Generador BPMN<br/>sin IA]
```

| Capa | Elección | Por qué |
|---|---|---|
| Framework | Next.js 16 (App Router, Cache Components) + TypeScript | UI y servidor en un proyecto; despliegue directo en Vercel |
| Estilos | Tailwind 4 con los tokens del sistema de diseño en `src/app/globals.css` | Cambiar de marca es cambiar variables |
| Base de datos | PostgreSQL con Drizzle ORM. Neon en la nube; PGlite embebido en local | Relacional y portable a Azure Database for PostgreSQL |
| IA | Claude por la API de Anthropic con salidas estructuradas validadas con Zod | Lo que no cumple el esquema no entra a la base |
| Modelo | `claude-haiku-5-5` por defecto; se cambia con `MAPEO_MODELO_IA` | El piloto prioriza costo; Sonnet u Opus dan más calidad |
| BPMN | Generador propio (texto XML) + bpmn-js para ver y editar | Determinístico, gratis e importable en Bizagi Modeler |
| Mapa | React Flow | Diagrama interactivo de procesos y relaciones |

### Pipeline de IA

| Etapa | Entrada | Salida | Archivo |
|---|---|---|---|
| Leer transcripción | .docx / .vtt / .txt de Teams | Segmentos (hablante, minuto, texto) | `src/lib/transcripcion/leer.ts` |
| Extraer levantamiento | Segmentos + glosario + ficha anterior | Ficha completa con citas y certezas | `src/lib/ia/levantamiento.ts` |
| Generar BPMN | Levantamiento sin lo rechazado | BPMN 2.0 con diagrama | `src/lib/bpmn/generar.ts` |
| Integrar área | Levantamientos del área | Relaciones, inconsistencias, roles equivalentes | `src/lib/ia/mapa.ts` |

Todas las llamadas pasan por `src/lib/ia/cliente.ts`: usa salidas estructuradas y, si la API rechaza el esquema, reintenta pidiendo JSON y lo valida con el mismo esquema Zod.

El levantamiento corre después de responder la petición (`after()` de Next) para no bloquear la pantalla; la página consulta el estado cada 10 segundos. Cada corrida queda en la tabla `ejecucion_ia` con modelo, tokens y duración.

### Reglas del BPMN generado

- Un carril por responsable, en orden de aparición.
- Una tarea por actividad (tarea de usuario si tiene sistema).
- Una compuerta exclusiva tras cada actividad con casuísticas o variantes (secuencias como `4-A1`); la rama por defecto es "Normal".
- Evento de inicio con el disparador y de fin con el hito de cierre de la ficha.
- Lo que la persona rechazó en la revisión no entra al diagrama.

### Modelo de datos

`area`, `usuario`, `membresia`, `glosario`, `cargo`, `persona`, `documento`, `entrevista`, `adjunto`, `envio`, `proceso`, `sesion`, `transcripcion`, `segmento`, `ficha_version` (la ficha viva, en JSON), `modelo_bpmn`, `relacion_proceso`, `mapa_area`, `ejecucion_ia`, `auditoria`. Esquema completo en `src/db/schema.ts`; migraciones en `drizzle/`.

### Seguridad del piloto

- Ingreso simulado: toda la app pide usuario y contraseña (por defecto `prueba` / `prueba`, configurables con `MAPEO_USUARIO` y `MAPEO_CLAVE`). La sesión es una cookie `httpOnly` firmada con HMAC que dura 8 horas; `src/proxy.ts` la revisa en cada página y en la API. Es una simulación: el ingreso real de Comfama será con Microsoft Entra ID (sección 5).
- La única ruta sin ingreso es `/entrevista/[token]`: la persona entrevistada entra con un enlace personal de 32 caracteres aleatorios y cada acción valida el token en el servidor. Sin aceptar el aviso de tratamiento de datos no se guarda nada de la conversación.
- La convocatoria usa OAuth de Google con la cuenta del analista y solo pide enviar correo (no leerlo) y crear eventos. Los tokens se guardan cifrados (AES-256-GCM) con `MAPEO_CIFRADO_TOKENS`; desconectar revoca el permiso en Google y borra los tokens. Ningún correo ni invitación sale sin vista previa y confirmación.
- Además, toda acción que crea datos o gasta API (subir transcripción, procesar con IA, integrar el área) exige la clave del piloto (`MAPEO_CLAVE_PILOTO`).
- Las claves viven solo en variables de entorno; `/api/estado` informa si están configuradas sin mostrarlas.
- Lectura por cargo: fuera de la revisión del analista (mapa del área, matrices y exportaciones) no se muestran nombres de personas; se cambian por su cargo o por "una persona del área", y en los textos de hallazgos un cargo de una sola persona se cambia por "un cargo del área" (`src/lib/privacidad`). La revisión con la transcripción y las pantallas del analista sí muestran nombres.
- Las transcripciones contienen datos personales de colaboradores: en un despliegue real aplica la política de tratamiento de datos de la organización (en Colombia, Ley 1581 de 2012).

## 5. Integración con Microsoft 365

El piloto corre en Vercel. Estas son las rutas para llevarlo al entorno Microsoft, de menor a mayor esfuerzo:

| Opción | Qué es | Qué requiere de TI |
|---|---|---|
| A. Login con Entra ID | Inicio de sesión con la cuenta corporativa (Auth.js con proveedor Microsoft Entra ID) | Registrar la aplicación y asignar usuarios |
| B. Pestaña en Teams | Mapeo como pestaña personal o de canal, con inicio de sesión único | Publicar la app en el catálogo de la organización |
| C. Transcripciones desde Teams | Leer reuniones y transcripciones con Microsoft Graph en lugar de subir archivos | Consentimiento para `OnlineMeetings.Read` y `OnlineMeetingTranscript.Read.All` |
| D. Entregables en SharePoint | Guardar el .bpmn y la ficha en una biblioteca del área | Permiso `Sites.Selected` sobre un sitio |
| E. Datos e IA en Azure | Azure Database for PostgreSQL y Claude por Microsoft Foundry | Suscripción de Azure |
| F. Todo en Azure | Mover la app a Azure App Service o Static Web Apps | Suscripción y DevOps |

El código no depende de servicios exclusivos de Vercel: la base se cambia con `DATABASE_URL` y el cliente de IA está en un solo archivo (`src/lib/ia/cliente.ts`).

## 6. Estado y siguientes pasos

Hecho en el piloto: subida de transcripciones, levantamiento con IA multi-sesión, revisión, BPMN con editor y exportación, mapa del área.

Siguiente: login con Entra ID (opción A), lectura directa de transcripciones de Teams (C), exportación de la ficha a Word con la plantilla corporativa, línea base de productividad (FTE) y diseño TO-BE.
