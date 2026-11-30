CREATE TYPE "public"."canal_envio" AS ENUM('correo', 'whatsapp', 'meet');--> statement-breakpoint
CREATE TYPE "public"."estado_entrevista" AS ENUM('convocada', 'en_curso', 'completada', 'vencida');--> statement-breakpoint
CREATE TYPE "public"."tipo_documento" AS ENUM('manual', 'formato', 'norma', 'otro');--> statement-breakpoint
ALTER TYPE "public"."origen_sesion" ADD VALUE 'entrevista';--> statement-breakpoint
ALTER TYPE "public"."tipo_hallazgo" ADD VALUE 'brecha_documento';--> statement-breakpoint
CREATE TABLE "adjunto" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"entrevista_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"tipo" text NOT NULL,
	"ruta" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cargo" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"nombre" text NOT NULL,
	"descripcion" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "documento" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"tipo" "tipo_documento" NOT NULL,
	"titulo" text NOT NULL,
	"archivo" text NOT NULL,
	"texto_extraido" text,
	"vigente_desde" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "entrevista" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"persona_id" uuid NOT NULL,
	"proceso_id" uuid,
	"token" text NOT NULL,
	"estado" "estado_entrevista" DEFAULT 'convocada' NOT NULL,
	"ronda" smallint DEFAULT 1 NOT NULL,
	"guion" jsonb,
	"mensajes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"sesion_id" uuid,
	"enviada_en" timestamp with time zone,
	"completada_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "entrevista_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "envio" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"canal" "canal_envio" NOT NULL,
	"destinatarios" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"asunto" text,
	"estado" text NOT NULL,
	"enlace" text,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "persona" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"area_id" uuid NOT NULL,
	"cargo_id" uuid,
	"nombre" text NOT NULL,
	"correo" text,
	"telefono" text,
	"consentimiento_en" timestamp with time zone,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "actividad" ADD COLUMN "cargo" text;--> statement-breakpoint
ALTER TABLE "actividad" ADD COLUMN "documento" text;--> statement-breakpoint
ALTER TABLE "actividad" ADD COLUMN "norma" text;--> statement-breakpoint
ALTER TABLE "adjunto" ADD CONSTRAINT "adjunto_entrevista_id_entrevista_id_fk" FOREIGN KEY ("entrevista_id") REFERENCES "public"."entrevista"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cargo" ADD CONSTRAINT "cargo_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "documento" ADD CONSTRAINT "documento_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entrevista" ADD CONSTRAINT "entrevista_persona_id_persona_id_fk" FOREIGN KEY ("persona_id") REFERENCES "public"."persona"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entrevista" ADD CONSTRAINT "entrevista_proceso_id_proceso_id_fk" FOREIGN KEY ("proceso_id") REFERENCES "public"."proceso"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "entrevista" ADD CONSTRAINT "entrevista_sesion_id_sesion_id_fk" FOREIGN KEY ("sesion_id") REFERENCES "public"."sesion"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "envio" ADD CONSTRAINT "envio_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona" ADD CONSTRAINT "persona_area_id_area_id_fk" FOREIGN KEY ("area_id") REFERENCES "public"."area"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "persona" ADD CONSTRAINT "persona_cargo_id_cargo_id_fk" FOREIGN KEY ("cargo_id") REFERENCES "public"."cargo"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cargo_area_nombre" ON "cargo" USING btree ("area_id","nombre");