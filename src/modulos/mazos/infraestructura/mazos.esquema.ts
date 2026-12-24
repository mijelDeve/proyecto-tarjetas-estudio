import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const mazos = pgTable(
  'mazos',
  {
    id: uuid('id').primaryKey(),
    nombre: text('nombre').notNull(),
    mazoPadreId: uuid('mazo_padre_id'),
    posicion: integer('posicion').notNull(),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull(),
    actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull(),
    archivadoEn: timestamp('archivado_en', { withTimezone: true }),
  },
  (t) => [
    foreignKey({ columns: [t.mazoPadreId], foreignColumns: [t.id] }).onDelete('restrict'),
    index('mazos_padre_idx').on(t.mazoPadreId),
    check('mazos_nombre_check', sql`length(${t.nombre}) between 1 and 80`),
    check('mazos_no_es_su_padre', sql`${t.mazoPadreId} is distinct from ${t.id}`),
  ],
);
