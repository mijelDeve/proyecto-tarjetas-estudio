import { and, desc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type {
  CambiosDeContenido,
  ContenidoConTarjetas,
  RepositorioDeContenidos,
} from '../aplicacion/puertos';
import {
  normalizarParaComparar,
  type Contenido,
  type EstadoDeTarjeta,
  type Tarjeta,
} from '../dominio/contenido';
import { contenidos, tarjetas } from './tarjetas.esquema';

type Ejecutor = BaseDeDatos | Parameters<Parameters<BaseDeDatos['transaction']>[0]>[0];

/** Las filas no salen de la infraestructura. */
const aContenido = ({ frenteComparable: _, ...f }: typeof contenidos.$inferSelect): Contenido => f;
const aTarjeta = (f: typeof tarjetas.$inferSelect): Tarjeta => ({ ...f });
const aFila = (c: Contenido) => ({ ...c, frenteComparable: normalizarParaComparar(c.frente) });

export class RepositorioDrizzleDeContenidos implements RepositorioDeContenidos {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string): Promise<ContenidoConTarjetas | null> {
    const [fila] = await this.bd.select().from(contenidos).where(eq(contenidos.id, id));
    if (!fila) return null;
    const suyas = await this.bd.select().from(tarjetas).where(eq(tarjetas.contenidoId, id));
    return { contenido: aContenido(fila), tarjetas: suyas.map(aTarjeta) };
  }

  async crear(items: readonly ContenidoConTarjetas[]) {
    if (items.length === 0) return;
    await this.bd.transaction(async (tx) => {
      // Por tandas: una lista pegada puede traer cientos de filas
      for (let i = 0; i < items.length; i += 200) {
        const tanda = items.slice(i, i + 200);
        await tx.insert(contenidos).values(tanda.map((it) => aFila(it.contenido)));
        const suyas = tanda.flatMap((it) => it.tarjetas);
        if (suyas.length > 0) await tx.insert(tarjetas).values(suyas);
      }
    });
  }

  async guardar({ contenido, crear, estados, eliminar }: CambiosDeContenido) {
    await this.bd.transaction(async (tx) => {
      const { id, ...resto } = aFila(contenido);
      await tx.update(contenidos).set(resto).where(eq(contenidos.id, id));
      if (eliminar.length > 0) await tx.delete(tarjetas).where(inArray(tarjetas.id, [...eliminar]));
      if (crear.length > 0) await tx.insert(tarjetas).values([...crear]);
      await cambiar(tx, estados, contenido.actualizadoEn);
    });
  }

  async cambiarEstados(cambios: ReadonlyArray<{ id: string; estado: EstadoDeTarjeta }>) {
    await this.bd.transaction((tx) => cambiar(tx, cambios, new Date()));
  }

  async parecidos(frenteNormalizado: string, excluirId: string | null) {
    return this.bd
      .select({ id: contenidos.id, mazoId: contenidos.mazoId, frente: contenidos.frente })
      .from(contenidos)
      .where(
        and(
          eq(contenidos.frenteComparable, frenteNormalizado),
          isNull(contenidos.eliminadoEn),
          excluirId ? ne(contenidos.id, excluirId) : undefined,
        ),
      )
      .limit(3);
  }

  async deMazos(mazoIds: readonly string[]) {
    if (mazoIds.length === 0) return [];
    const cuenta = (estado: EstadoDeTarjeta) =>
      sql<number>`count(*) filter (where ${tarjetas.estado} = ${estado})`.mapWith(Number);
    return this.bd
      .select({
        id: contenidos.id,
        mazoId: contenidos.mazoId,
        tipo: contenidos.tipo,
        frente: contenidos.frente,
        reverso: contenidos.reverso,
        actualizadoEn: contenidos.actualizadoEn,
        activas: cuenta('activa'),
        pausadas: cuenta('pausada'),
      })
      .from(contenidos)
      .leftJoin(tarjetas, eq(tarjetas.contenidoId, contenidos.id))
      .where(and(inArray(contenidos.mazoId, [...mazoIds]), isNull(contenidos.eliminadoEn)))
      .groupBy(contenidos.id)
      .orderBy(desc(contenidos.creadoEn), desc(contenidos.id));
  }

  async activasPorMazo() {
    const filas = await this.bd
      .select({ mazoId: contenidos.mazoId, cantidad: sql<number>`count(*)`.mapWith(Number) })
      .from(tarjetas)
      .innerJoin(contenidos, eq(tarjetas.contenidoId, contenidos.id))
      .where(and(eq(tarjetas.estado, 'activa'), isNull(contenidos.eliminadoEn)))
      .groupBy(contenidos.mazoId);
    return new Map(filas.map((f) => [f.mazoId, f.cantidad]));
  }
}

async function cambiar(
  tx: Ejecutor,
  cambios: ReadonlyArray<{ id: string; estado: EstadoDeTarjeta }>,
  ahora: Date,
) {
  for (const { id, estado } of cambios) {
    await tx.update(tarjetas).set({ estado, actualizadaEn: ahora }).where(eq(tarjetas.id, id));
  }
}
