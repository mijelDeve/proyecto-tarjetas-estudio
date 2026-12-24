import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { entorno } from './entorno';

export type BaseDeDatos = NodePgDatabase;

const global = globalThis as unknown as { __tarjetasBd?: { pool: Pool; bd: BaseDeDatos } };

/** Conexión compartida: un solo pool por proceso, también tras las recargas en desarrollo. */
export function baseDeDatos(): BaseDeDatos {
  if (!global.__tarjetasBd) {
    const pool = new Pool({ connectionString: entorno().DATABASE_URL, max: 10 });
    global.__tarjetasBd = { pool, bd: drizzle(pool) };
  }
  return global.__tarjetasBd.bd;
}

export async function cerrarBaseDeDatos(): Promise<void> {
  await global.__tarjetasBd?.pool.end();
  global.__tarjetasBd = undefined;
}
