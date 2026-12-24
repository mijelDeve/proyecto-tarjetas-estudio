import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  doublePrecision,
  index,
  integer,
  pgTable,
  smallint,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { listaSql } from '@/compartido/infraestructura/esquema';
import { tablaDeTarjetas } from '@/modulos/tarjetas';
import { FASES } from '../dominio/estado-de-memoria';

/** Fuente de verdad: no se edita ni se borra. El `id` lo genera el dispositivo. */
export const repasos = pgTable(
  'repasos',
  {
    id: uuid('id').primaryKey(),
    tarjetaId: uuid('tarjeta_id')
      .notNull()
      .references(() => tablaDeTarjetas.id, { onDelete: 'restrict' }),
    calificacion: smallint('calificacion').notNull(),
    repasadaEn: timestamp('repasada_en', { withTimezone: true }).notNull(),
    duracionMs: integer('duracion_ms').notNull(),
    recibidoEn: timestamp('recibido_en', { withTimezone: true }).notNull(),
    /** La hora del dispositivo estaba adelantada: `repasada_en` es la de recepción. */
    horaCorregida: boolean('hora_corregida').notNull().default(false),
    fasePrevia: text('fase_previa', { enum: FASES }).notNull(),
  },
  (t) => [
    index('repasos_tarjeta_idx').on(t.tarjetaId, t.repasadaEn),
    index('repasos_repasada_idx').on(t.repasadaEn),
    check('repasos_calificacion_check', sql`${t.calificacion} between 1 and 4`),
    check('repasos_duracion_check', sql`${t.duracionMs} between 0 and 60000`),
    check('repasos_fase_check', sql`${t.fasePrevia} in (${listaSql(FASES)})`),
  ],
);

/**
 * Deshacer anula un repaso. Va aparte y sin clave foránea: la anulación puede llegar antes que
 * su repaso (TARJETAS.md §8).
 */
export const anulaciones = pgTable('anulaciones', {
  repasoId: uuid('repaso_id').primaryKey(),
  anuladoEn: timestamp('anulado_en', { withTimezone: true }).notNull(),
});

/** «Reiniciar avance»: el estado se calcula con los repasos posteriores al último reinicio. */
export const reinicios = pgTable(
  'reinicios',
  {
    id: integer('id').primaryKey().generatedAlwaysAsIdentity(),
    tarjetaId: uuid('tarjeta_id')
      .notNull()
      .references(() => tablaDeTarjetas.id, { onDelete: 'restrict' }),
    en: timestamp('en', { withTimezone: true }).notNull(),
  },
  (t) => [index('reinicios_tarjeta_idx').on(t.tarjetaId)],
);

/** Derivado de los repasos: se puede borrar y reconstruir. */
export const estadosDeMemoria = pgTable(
  'estados_de_memoria',
  {
    tarjetaId: uuid('tarjeta_id')
      .primaryKey()
      .references(() => tablaDeTarjetas.id, { onDelete: 'cascade' }),
    fase: text('fase', { enum: FASES }).notNull(),
    estabilidad: doublePrecision('estabilidad').notNull(),
    estabilidadRapida: doublePrecision('estabilidad_rapida').notNull(),
    dificultad: doublePrecision('dificultad').notNull(),
    repeticiones: integer('repeticiones').notNull(),
    fallos: integer('fallos').notNull(),
    diasProgramados: doublePrecision('dias_programados').notNull(),
    pasoDeAprendizaje: integer('paso_de_aprendizaje').notNull(),
    marca: text('marca').notNull(),
    proximoRepasoEn: timestamp('proximo_repaso_en', { withTimezone: true }).notNull(),
    ultimoRepasoEn: timestamp('ultimo_repaso_en', { withTimezone: true }),
  },
  (t) => [
    index('estados_proximo_idx').on(t.proximoRepasoEn),
    check('estados_fase_check', sql`${t.fase} in (${listaSql(FASES)})`),
  ],
);

/** Una sola fila (id = 1). */
export const ajustes = pgTable(
  'ajustes',
  {
    id: smallint('id').primaryKey().default(1),
    limiteNuevas: integer('limite_nuevas').notNull(),
    limiteRepasos: integer('limite_repasos').notNull(),
    retencion: doublePrecision('retencion').notNull(),
    horaDeCambio: smallint('hora_de_cambio').notNull(),
    zonaHoraria: text('zona_horaria').notNull(),
    nuevasConAtraso: boolean('nuevas_con_atraso').notNull(),
  },
  (t) => [
    check('ajustes_una_fila', sql`${t.id} = 1`),
    check('ajustes_retencion_check', sql`${t.retencion} between 0.8 and 0.95`),
    check('ajustes_hora_check', sql`${t.horaDeCambio} between 0 and 23`),
  ],
);
