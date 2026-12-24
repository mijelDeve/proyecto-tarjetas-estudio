import type { Ajustes } from '../../dominio/ajustes';
import type { EstadoDeMemoria, Fase } from '../../dominio/estado-de-memoria';
import type { Repaso } from '../../dominio/repaso';

export interface TarjetaCandidata {
  readonly tarjetaId: string;
  readonly contenidoId: string;
  readonly mazoId: string;
  readonly creadaEn: Date;
  readonly estado: EstadoDeMemoria | null;
}

/** Lo que se muestra al estudiar una tarjeta. */
export interface ContenidoParaEstudiar {
  readonly tarjetaId: string;
  readonly contenidoId: string;
  readonly mazoId: string;
  readonly variante: string;
  readonly tipo: 'pregunta' | 'ida_y_vuelta' | 'completar';
  readonly frente: string;
  readonly reverso: string;
  readonly notaExtra: string | null;
}

export interface NuevoRepaso extends Omit<Repaso, 'anuladoEn'> {
  readonly horaCorregida: boolean;
  /** La fase antes de calificar: decide si cuenta como nueva o como repaso en los límites. */
  readonly fasePrevia: Fase;
}

export interface RepositorioDeRepasos {
  ajustes(): Promise<Ajustes>;
  guardarAjustes(ajustes: Ajustes): Promise<void>;

  /** La tarjeta existe (en cualquier estado). */
  existeTarjeta(tarjetaId: string): Promise<boolean>;
  buscarRepaso(id: string): Promise<Repaso | null>;
  /** Inserta si no existe. Devuelve `false` si ya estaba (reenvío). */
  insertarRepaso(repaso: NuevoRepaso): Promise<boolean>;
  /** La anulación puede llegar antes que su repaso: se guarda aparte, por id. */
  anular(repasoId: string, en: Date): Promise<void>;
  reiniciar(tarjetaId: string, en: Date): Promise<void>;

  /** Repasos de la tarjeta (con su anulación, si la hay) y la fecha del último reinicio. */
  historial(tarjetaId: string): Promise<{ repasos: Repaso[]; reinicioEn: Date | null }>;
  estado(tarjetaId: string): Promise<EstadoDeMemoria | null>;
  guardarEstado(tarjetaId: string, estado: EstadoDeMemoria | null): Promise<void>;

  /** Tarjetas activas, de contenidos vigentes, en esos mazos. */
  candidatas(mazoIds: readonly string[]): Promise<TarjetaCandidata[]>;
  /** Repasos vigentes desde `desde`: cuántos fueron de tarjetas nuevas y de repaso, y de qué contenidos. */
  hechoDesde(desde: Date): Promise<{ nuevas: number; repasos: number; contenidos: string[] }>;
  /** Promedio de duración de los repasos recientes, o `null` sin historial. */
  duracionPromedioMs(): Promise<number | null>;
  paraEstudiar(tarjetaIds: readonly string[]): Promise<ContenidoParaEstudiar[]>;
  tarjetasDeContenido(contenidoId: string): Promise<string[]>;
  contenidoTieneRepasos(contenidoId: string): Promise<boolean>;

  /** Ejecuta `trabajo` en una transacción, con la tarjeta bloqueada frente a otros envíos. */
  conTarjetaBloqueada<T>(
    tarjetaId: string,
    trabajo: (repo: RepositorioDeRepasos) => Promise<T>,
  ): Promise<T>;
}
