import { sql } from 'drizzle-orm';
import { baseDeDatos } from '../base-de-datos';

/** Tablas que se vacían entre pruebas de integración. Cada módulo agrega aquí las suyas. */
const TABLAS: readonly string[] = [
  'repasos',
  'anulaciones',
  'reinicios',
  'estados_de_memoria',
  'ajustes',
  'tarjetas',
  'contenidos',
  'mazos',
];

/** Vacía las tablas entre pruebas de integración (solo la base *_test). */
export async function limpiarBaseDeDatos() {
  if (TABLAS.length === 0) return;
  await baseDeDatos().execute(sql.raw(`truncate ${TABLAS.join(', ')} cascade`));
}
