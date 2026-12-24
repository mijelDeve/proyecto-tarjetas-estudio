import { sql } from 'drizzle-orm';
import { check, index, pgTable, text, timestamp, unique, uuid } from 'drizzle-orm/pg-core';
import { listaSql } from '@/compartido/infraestructura/esquema';
import { tablaDeMazos as mazos } from '@/modulos/mazos';
import { ESTADOS, TIPOS } from '../dominio/contenido';

/** Lo que escribo. Un contenido genera una o varias tarjetas. */
export const contenidos = pgTable(
  'contenidos',
  {
    id: uuid('id').primaryKey(),
    mazoId: uuid('mazo_id')
      .notNull()
      .references(() => mazos.id, { onDelete: 'restrict' }),
    tipo: text('tipo', { enum: TIPOS }).notNull(),
    frente: text('frente').notNull(),
    reverso: text('reverso').notNull(),
    notaExtra: text('nota_extra'),
    /** El frente normalizado, para avisar de posibles duplicados. */
    frenteComparable: text('frente_comparable').notNull(),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull(),
    eliminadoEn: timestamp('eliminado_en', { withTimezone: true }),
  },
  (t) => [
    index('contenidos_mazo_idx').on(t.mazoId),
    index('contenidos_comparable_idx').on(t.frenteComparable),
    check('contenidos_tipo_check', sql`${t.tipo} in (${listaSql(TIPOS)})`),
  ],
);

/** Lo que repaso. Cada una tiene su propio avance (etapa 2). */
export const tarjetas = pgTable(
  'tarjetas',
  {
    id: uuid('id').primaryKey(),
    contenidoId: uuid('contenido_id')
      .notNull()
      .references(() => contenidos.id, { onDelete: 'restrict' }),
    variante: text('variante').notNull(),
    estado: text('estado', { enum: ESTADOS }).notNull(),
    creadaEn: timestamp('creada_en', { withTimezone: true }).notNull(),
    actualizadaEn: timestamp('actualizada_en', { withTimezone: true }).notNull(),
  },
  (t) => [
    unique('tarjetas_contenido_variante_unica').on(t.contenidoId, t.variante),
    check('tarjetas_estado_check', sql`${t.estado} in (${listaSql(ESTADOS)})`),
  ],
);
