import type { Contenido, EstadoDeTarjeta, Tarjeta, Tipo } from '../dominio/contenido';

export interface ContenidoConTarjetas {
  readonly contenido: Contenido;
  readonly tarjetas: readonly Tarjeta[];
}

/** Lo que cambia al guardar un contenido. Se aplica entero o nada. */
export interface CambiosDeContenido {
  readonly contenido: Contenido;
  readonly crear: readonly Tarjeta[];
  readonly estados: ReadonlyArray<{ id: string; estado: EstadoDeTarjeta }>;
  /** Solo al cambiar el tipo de un contenido sin repasos: sus tarjetas no tienen historial. */
  readonly eliminar: readonly string[];
}

export interface ParecidoEncontrado {
  readonly id: string;
  readonly mazoId: string;
  readonly frente: string;
}

export interface ResumenDeContenido {
  readonly id: string;
  readonly mazoId: string;
  readonly tipo: Tipo;
  readonly frente: string;
  readonly reverso: string;
  readonly actualizadoEn: Date;
  readonly activas: number;
  readonly pausadas: number;
}

export interface RepositorioDeContenidos {
  buscar(id: string): Promise<ContenidoConTarjetas | null>;
  /** Crea varios contenidos con sus tarjetas en una sola transacción: todos o ninguno. */
  crear(items: readonly ContenidoConTarjetas[]): Promise<void>;
  guardar(cambios: CambiosDeContenido): Promise<void>;
  cambiarEstados(cambios: ReadonlyArray<{ id: string; estado: EstadoDeTarjeta }>): Promise<void>;
  /** Contenidos no eliminados cuyo frente, normalizado, es igual. */
  parecidos(frenteNormalizado: string, excluirId: string | null): Promise<ParecidoEncontrado[]>;
  /** Contenidos no eliminados de esos mazos, de lo más nuevo a lo más antiguo. */
  deMazos(mazoIds: readonly string[]): Promise<ResumenDeContenido[]>;
  /** Tarjetas activas y no eliminadas, por mazo. */
  activasPorMazo(): Promise<Map<string, number>>;
}

/** Repasos de un contenido (llegan en la etapa 2): decide si se puede cambiar su tipo. */
export interface HistorialDeRepasos {
  tieneRepasos(contenidoId: string): Promise<boolean>;
}

/** El mazo existe y no está archivado. Lo responde el módulo de mazos. */
export type MazoDisponible = (mazoId: string) => Promise<boolean>;
