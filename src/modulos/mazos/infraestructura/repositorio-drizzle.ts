import { eq, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { RepositorioDeMazos } from '../aplicacion/puertos/repositorio-de-mazos';
import type { Mazo } from '../dominio/mazo';
import { mazos } from './mazos.esquema';

type Ejecutor = BaseDeDatos | Parameters<Parameters<BaseDeDatos['transaction']>[0]>[0];

/** Serializa los cambios del árbol: evita ciclos con dos movimientos a la vez. */
const BLOQUEO_DEL_ARBOL = sql`select pg_advisory_xact_lock(hashtext('tarjetas:mazos'))`;

const aMazo = (f: typeof mazos.$inferSelect): Mazo => ({ ...f });

export class RepositorioDrizzleDeMazos implements RepositorioDeMazos {
  constructor(private readonly bd: Ejecutor) {}

  async todos() {
    return (await this.bd.select().from(mazos)).map(aMazo);
  }

  async buscar(id: string) {
    const [fila] = await this.bd.select().from(mazos).where(eq(mazos.id, id));
    return fila ? aMazo(fila) : null;
  }

  async crear(mazo: Mazo) {
    await this.bd.insert(mazos).values(mazo);
  }

  async actualizar(mazo: Mazo) {
    await this.bd
      .update(mazos)
      .set({
        nombre: mazo.nombre,
        mazoPadreId: mazo.mazoPadreId,
        posicion: mazo.posicion,
        actualizadoEn: mazo.actualizadoEn,
        archivadoEn: mazo.archivadoEn,
      })
      .where(eq(mazos.id, mazo.id));
  }

  async actualizarPosiciones(cambios: ReadonlyArray<{ id: string; posicion: number }>) {
    for (const { id, posicion } of cambios) {
      await this.bd.update(mazos).set({ posicion }).where(eq(mazos.id, id));
    }
  }

  async enTransaccion<T>(trabajo: (repositorio: RepositorioDeMazos) => Promise<T>): Promise<T> {
    if (!('transaction' in this.bd)) return trabajo(this);
    return this.bd.transaction(async (tx) => {
      await tx.execute(BLOQUEO_DEL_ARBOL);
      return trabajo(new RepositorioDrizzleDeMazos(tx));
    });
  }
}
