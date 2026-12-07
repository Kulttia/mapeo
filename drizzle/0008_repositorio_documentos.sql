ALTER TABLE "documento" ADD COLUMN "contenido" text;--> statement-breakpoint
ALTER TABLE "documento" ADD COLUMN "tamano" integer DEFAULT 0 NOT NULL;