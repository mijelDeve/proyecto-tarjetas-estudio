import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { tablaDeContenidos, tablaDeTarjetas } from '@/modulos/tarjetas';
import type {
  NuevoRepaso,
  RepositorioDeRepasos,
} from '../aplicacion/puertos/repositorio-de-repasos';
import { AJUSTES_POR_DEFECTO, type Ajustes } from '../dominio/ajustes';
import type { EstadoDeMemoria } from '../dominio/estado-de-memoria';
import type { Calificacion, Repaso } from '../dominio/repaso';
import { ajustes, anulaciones, estadosDeMemoria, reinicios, repasos } from './repaso.esquema';

type Ejecutor = BaseDeDatos | Parameters<Parameters<BaseDeDatos['transaction']>[0]>[0];

const aEstado = (f: typeof estadosDeMemoria.$inferSelect): EstadoDeMemoria => ({ ...f });

/** Repasos recientes que cuentan para estimar el tiempo por tarjeta. */
const MUESTRA_DE_DURACION = 200;

export class RepositorioDrizzleDeRepasos implements RepositorioDeRepasos {
  constructor(private readonly bd: Ejecutor) {}

  async ajustes(): Promise<Ajustes> {
    const [fila] = await this.bd.select().from(ajustes).where(eq(ajustes.id, 1));
    if (!fila) return AJUSTES_POR_DEFECTO;
    const { id: _, ...resto } = fila;
    return resto;
  }

  async guardarAjustes(a: Ajustes) {
    await this.bd
      .insert(ajustes)
      .values({ id: 1, ...a })
      .onConflictDoUpdate({ target: ajustes.id, set: a });
  }

  async existeTarjeta(tarjetaId: string) {
    const [fila] = await this.bd
      .select({ id: tablaDeTarjetas.id })
      .from(tablaDeTarjetas)
      .where(eq(tablaDeTarjetas.id, tarjetaId));
    return Boolean(fila);
  }

  async buscarRepaso(id: string): Promise<Repaso | null> {
    const [fila] = await this.bd
      .select({
        id: repasos.id,
        tarjetaId: repasos.tarjetaId,
        calificacion: repasos.calificacion,
        repasadaEn: repasos.repasadaEn,
        duracionMs: repasos.duracionMs,
        recibidoEn: repasos.recibidoEn,
        anuladoEn: anulaciones.anuladoEn,
      })
      .from(repasos)
      .leftJoin(anulaciones, eq(anulaciones.repasoId, repasos.id))
      .where(eq(repasos.id, id));
    return fila ? { ...fila, calificacion: fila.calificacion as Calificacion } : null;
  }

  async insertarRepaso(r: NuevoRepaso) {
    const insertados = await this.bd
      .insert(repasos)
      .values(r)
      .onConflictDoNothing()
      .returning({ id: repasos.id });
    return insertados.length === 1;
  }

  async anular(repasoId: string, en: Date) {
    await this.bd.insert(anulaciones).values({ repasoId, anuladoEn: en }).onConflictDoNothing();
  }

  async reiniciar(tarjetaId: string, en: Date) {
    await this.bd.insert(reinicios).values({ tarjetaId, en });
  }

  async historial(tarjetaId: string) {
    const filas = await this.bd
      .select({
        id: repasos.id,
        tarjetaId: repasos.tarjetaId,
        calificacion: repasos.calificacion,
        repasadaEn: repasos.repasadaEn,
        duracionMs: repasos.duracionMs,
        recibidoEn: repasos.recibidoEn,
        anuladoEn: anulaciones.anuladoEn,
      })
      .from(repasos)
      .leftJoin(anulaciones, eq(anulaciones.repasoId, repasos.id))
      .where(eq(repasos.tarjetaId, tarjetaId));
    const [reinicio] = await this.bd
      .select({ en: reinicios.en })
      .from(reinicios)
      .where(eq(reinicios.tarjetaId, tarjetaId))
      .orderBy(desc(reinicios.en))
      .limit(1);
    return {
      repasos: filas.map((f) => ({ ...f, calificacion: f.calificacion as Calificacion })),
      reinicioEn: reinicio?.en ?? null,
    };
  }

  async estado(tarjetaId: string) {
    const [fila] = await this.bd
      .select()
      .from(estadosDeMemoria)
      .where(eq(estadosDeMemoria.tarjetaId, tarjetaId));
    return fila ? aEstado(fila) : null;
  }

  async guardarEstado(tarjetaId: string, estado: EstadoDeMemoria | null) {
    if (estado === null) {
      await this.bd.delete(estadosDeMemoria).where(eq(estadosDeMemoria.tarjetaId, tarjetaId));
      return;
    }
    const { tarjetaId: _, ...resto } = estado;
    await this.bd
      .insert(estadosDeMemoria)
      .values({ tarjetaId, ...resto })
      .onConflictDoUpdate({ target: estadosDeMemoria.tarjetaId, set: resto });
  }

  async candidatas(mazoIds: readonly string[]) {
    if (mazoIds.length === 0) return [];
    const filas = await this.bd
      .select({
        tarjetaId: tablaDeTarjetas.id,
        contenidoId: tablaDeContenidos.id,
        mazoId: tablaDeContenidos.mazoId,
        creadaEn: tablaDeTarjetas.creadaEn,
        estado: estadosDeMemoria,
      })
      .from(tablaDeTarjetas)
      .innerJoin(tablaDeContenidos, eq(tablaDeContenidos.id, tablaDeTarjetas.contenidoId))
      .leftJoin(estadosDeMemoria, eq(estadosDeMemoria.tarjetaId, tablaDeTarjetas.id))
      .where(
        and(
          eq(tablaDeTarjetas.estado, 'activa'),
          isNull(tablaDeContenidos.eliminadoEn),
          inArray(tablaDeContenidos.mazoId, [...mazoIds]),
        ),
      );
    return filas.map((f) => ({ ...f, estado: f.estado ? aEstado(f.estado) : null }));
  }

  async hechoDesde(desde: Date) {
    const filas = await this.bd
      .select({ fase: repasos.fasePrevia, contenidoId: tablaDeTarjetas.contenidoId })
      .from(repasos)
      .innerJoin(tablaDeTarjetas, eq(tablaDeTarjetas.id, repasos.tarjetaId))
      .leftJoin(anulaciones, eq(anulaciones.repasoId, repasos.id))
      .where(and(gte(repasos.repasadaEn, desde), isNull(anulaciones.repasoId)));
    return {
      nuevas: filas.filter((f) => f.fase === 'nueva').length,
      repasos: filas.filter((f) => f.fase === 'repaso').length,
      contenidos: [...new Set(filas.map((f) => f.contenidoId))],
    };
  }

  async duracionPromedioMs() {
    const recientes = this.bd
      .select({ duracion: repasos.duracionMs })
      .from(repasos)
      .leftJoin(anulaciones, eq(anulaciones.repasoId, repasos.id))
      .where(isNull(anulaciones.repasoId))
      .orderBy(desc(repasos.repasadaEn))
      .limit(MUESTRA_DE_DURACION)
      .as('recientes');
    const [fila] = await this.bd
      .select({ promedio: sql<string | null>`avg(${recientes.duracion})` })
      .from(recientes);
    return fila?.promedio == null ? null : Math.round(Number(fila.promedio));
  }

  async paraEstudiar(tarjetaIds: readonly string[]) {
    if (tarjetaIds.length === 0) return [];
    return this.bd
      .select({
        tarjetaId: tablaDeTarjetas.id,
        contenidoId: tablaDeContenidos.id,
        mazoId: tablaDeContenidos.mazoId,
        variante: tablaDeTarjetas.variante,
        tipo: tablaDeContenidos.tipo,
        frente: tablaDeContenidos.frente,
        reverso: tablaDeContenidos.reverso,
        notaExtra: tablaDeContenidos.notaExtra,
      })
      .from(tablaDeTarjetas)
      .innerJoin(tablaDeContenidos, eq(tablaDeContenidos.id, tablaDeTarjetas.contenidoId))
      .where(inArray(tablaDeTarjetas.id, [...tarjetaIds]));
  }

  async tarjetasDeContenido(contenidoId: string) {
    const filas = await this.bd
      .select({ id: tablaDeTarjetas.id })
      .from(tablaDeTarjetas)
      .where(eq(tablaDeTarjetas.contenidoId, contenidoId));
    return filas.map((f) => f.id);
  }

  async contenidoTieneRepasos(contenidoId: string) {
    const [fila] = await this.bd
      .select({ id: repasos.id })
      .from(repasos)
      .innerJoin(tablaDeTarjetas, eq(tablaDeTarjetas.id, repasos.tarjetaId))
      .where(eq(tablaDeTarjetas.contenidoId, contenidoId))
      .limit(1);
    return Boolean(fila);
  }

  async conTarjetaBloqueada<T>(
    tarjetaId: string,
    trabajo: (repo: RepositorioDeRepasos) => Promise<T>,
  ): Promise<T> {
    if (!('transaction' in this.bd)) return trabajo(this);
    return this.bd.transaction(async (tx) => {
      // Dos envíos de la misma tarjeta se aplican de a uno: el estado no se pisa
      await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`repaso:${tarjetaId}`}))`);
      return trabajo(new RepositorioDrizzleDeRepasos(tx));
    });
  }
}
