CREATE TABLE "conexion_google" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"usuario" text NOT NULL,
	"correo" text NOT NULL,
	"refresh_cifrado" text NOT NULL,
	"access_cifrado" text,
	"access_vence" timestamp with time zone,
	"permisos" text NOT NULL,
	"creado_en" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "conexion_google_usuario_unique" UNIQUE("usuario")
);
--> statement-breakpoint
ALTER TABLE "envio" ADD COLUMN "entrevista_id" uuid;--> statement-breakpoint
ALTER TABLE "envio" ADD COLUMN "usuario" text;--> statement-breakpoint
ALTER TABLE "envio" ADD CONSTRAINT "envio_entrevista_id_entrevista_id_fk" FOREIGN KEY ("entrevista_id") REFERENCES "public"."entrevista"("id") ON DELETE set null ON UPDATE no action;