CREATE TABLE "ajustes" (
	"id" smallint PRIMARY KEY DEFAULT 1 NOT NULL,
	"limite_nuevas" integer NOT NULL,
	"limite_repasos" integer NOT NULL,
	"retencion" double precision NOT NULL,
	"hora_de_cambio" smallint NOT NULL,
	"zona_horaria" text NOT NULL,
	"nuevas_con_atraso" boolean NOT NULL,
	CONSTRAINT "ajustes_una_fila" CHECK ("ajustes"."id" = 1),
	CONSTRAINT "ajustes_retencion_check" CHECK ("ajustes"."retencion" between 0.8 and 0.95),
	CONSTRAINT "ajustes_hora_check" CHECK ("ajustes"."hora_de_cambio" between 0 and 23)
);
--> statement-breakpoint
CREATE TABLE "anulaciones" (
	"repaso_id" uuid PRIMARY KEY NOT NULL,
	"anulado_en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "estados_de_memoria" (
	"tarjeta_id" uuid PRIMARY KEY NOT NULL,
	"fase" text NOT NULL,
	"estabilidad" double precision NOT NULL,
	"estabilidad_rapida" double precision NOT NULL,
	"dificultad" double precision NOT NULL,
	"repeticiones" integer NOT NULL,
	"fallos" integer NOT NULL,
	"dias_programados" double precision NOT NULL,
	"paso_de_aprendizaje" integer NOT NULL,
	"marca" text NOT NULL,
	"proximo_repaso_en" timestamp with time zone NOT NULL,
	"ultimo_repaso_en" timestamp with time zone,
	CONSTRAINT "estados_fase_check" CHECK ("estados_de_memoria"."fase" in ('nueva', 'aprendizaje', 'repaso', 'reaprendizaje'))
);
--> statement-breakpoint
CREATE TABLE "reinicios" (
	"id" integer PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "reinicios_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1 CACHE 1),
	"tarjeta_id" uuid NOT NULL,
	"en" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "repasos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"tarjeta_id" uuid NOT NULL,
	"calificacion" smallint NOT NULL,
	"repasada_en" timestamp with time zone NOT NULL,
	"duracion_ms" integer NOT NULL,
	"recibido_en" timestamp with time zone NOT NULL,
	"hora_corregida" boolean DEFAULT false NOT NULL,
	"fase_previa" text NOT NULL,
	CONSTRAINT "repasos_calificacion_check" CHECK ("repasos"."calificacion" between 1 and 4),
	CONSTRAINT "repasos_duracion_check" CHECK ("repasos"."duracion_ms" between 0 and 60000),
	CONSTRAINT "repasos_fase_check" CHECK ("repasos"."fase_previa" in ('nueva', 'aprendizaje', 'repaso', 'reaprendizaje'))
);
--> statement-breakpoint
ALTER TABLE "estados_de_memoria" ADD CONSTRAINT "estados_de_memoria_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reinicios" ADD CONSTRAINT "reinicios_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "repasos" ADD CONSTRAINT "repasos_tarjeta_id_tarjetas_id_fk" FOREIGN KEY ("tarjeta_id") REFERENCES "public"."tarjetas"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "estados_proximo_idx" ON "estados_de_memoria" USING btree ("proximo_repaso_en");--> statement-breakpoint
CREATE INDEX "reinicios_tarjeta_idx" ON "reinicios" USING btree ("tarjeta_id");--> statement-breakpoint
CREATE INDEX "repasos_tarjeta_idx" ON "repasos" USING btree ("tarjeta_id","repasada_en");--> statement-breakpoint
CREATE INDEX "repasos_repasada_idx" ON "repasos" USING btree ("repasada_en");