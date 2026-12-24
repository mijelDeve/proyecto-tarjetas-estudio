CREATE TABLE "mazos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nombre" text NOT NULL,
	"mazo_padre_id" uuid,
	"posicion" integer NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"archivado_en" timestamp with time zone,
	CONSTRAINT "mazos_nombre_check" CHECK (length("mazos"."nombre") between 1 and 80),
	CONSTRAINT "mazos_no_es_su_padre" CHECK ("mazos"."mazo_padre_id" is distinct from "mazos"."id")
);
--> statement-breakpoint
CREATE TABLE "contenidos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"mazo_id" uuid NOT NULL,
	"tipo" text NOT NULL,
	"frente" text NOT NULL,
	"reverso" text NOT NULL,
	"nota_extra" text,
	"frente_comparable" text NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	"actualizado_en" timestamp with time zone NOT NULL,
	"eliminado_en" timestamp with time zone,
	CONSTRAINT "contenidos_tipo_check" CHECK ("contenidos"."tipo" in ('pregunta', 'ida_y_vuelta', 'completar'))
);
--> statement-breakpoint
CREATE TABLE "tarjetas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"contenido_id" uuid NOT NULL,
	"variante" text NOT NULL,
	"estado" text NOT NULL,
	"creada_en" timestamp with time zone NOT NULL,
	"actualizada_en" timestamp with time zone NOT NULL,
	CONSTRAINT "tarjetas_contenido_variante_unica" UNIQUE("contenido_id","variante"),
	CONSTRAINT "tarjetas_estado_check" CHECK ("tarjetas"."estado" in ('activa', 'pausada', 'retirada'))
);
--> statement-breakpoint
ALTER TABLE "mazos" ADD CONSTRAINT "mazos_mazo_padre_id_mazos_id_fk" FOREIGN KEY ("mazo_padre_id") REFERENCES "public"."mazos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "contenidos" ADD CONSTRAINT "contenidos_mazo_id_mazos_id_fk" FOREIGN KEY ("mazo_id") REFERENCES "public"."mazos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tarjetas" ADD CONSTRAINT "tarjetas_contenido_id_contenidos_id_fk" FOREIGN KEY ("contenido_id") REFERENCES "public"."contenidos"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mazos_padre_idx" ON "mazos" USING btree ("mazo_padre_id");--> statement-breakpoint
CREATE INDEX "contenidos_mazo_idx" ON "contenidos" USING btree ("mazo_id");--> statement-breakpoint
CREATE INDEX "contenidos_comparable_idx" ON "contenidos" USING btree ("frente_comparable");