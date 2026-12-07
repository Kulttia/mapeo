ALTER TABLE "adjunto" ADD COLUMN "tamano" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "adjunto" ADD COLUMN "contenido" text;--> statement-breakpoint
ALTER TABLE "adjunto" ADD COLUMN "texto_extraido" text;--> statement-breakpoint
ALTER TABLE "entrevista" ADD COLUMN "retomar_en" timestamp with time zone;