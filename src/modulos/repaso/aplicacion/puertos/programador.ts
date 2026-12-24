import type { EstadoDeMemoria } from '../../dominio/estado-de-memoria';
import type { Calificacion } from '../../dominio/repaso';

/**
 * Puerto del algoritmo de repetición espaciada (TARJETAS.md §4, regla 2). El adaptador usa
 * `ts-fsrs` sin variación aleatoria, para que reproducir el historial dé siempre lo mismo.
 */
export interface Programador {
  /** El estado tras calificar. `estado = null` es una tarjeta nueva. */
  calificar(
    estado: EstadoDeMemoria | null,
    tarjetaId: string,
    calificacion: Calificacion,
    en: Date,
  ): EstadoDeMemoria;
  /** Cuándo volvería a aparecer con cada calificación. */
  previsualizar(
    estado: EstadoDeMemoria | null,
    tarjetaId: string,
    en: Date,
  ): Record<Calificacion, Date>;
  /** Probabilidad de recordarla en ese momento (0–1). */
  recuperabilidad(estado: EstadoDeMemoria, en: Date): number;
}

/** Crea un programador para una retención deseada. */
export type FabricaDeProgramador = (retencion: number) => Promise<Programador>;
