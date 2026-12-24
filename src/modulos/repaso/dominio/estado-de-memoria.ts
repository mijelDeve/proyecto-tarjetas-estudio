/**
 * Estado de memoria de una tarjeta (TARJETAS.md §5): derivado, siempre se puede reconstruir a
 * partir de los repasos. Los campos son los que necesita el algoritmo FSRS.
 */
export const FASES = ['nueva', 'aprendizaje', 'repaso', 'reaprendizaje'] as const;
export type Fase = (typeof FASES)[number];

export interface EstadoDeMemoria {
  readonly tarjetaId: string;
  readonly fase: Fase;
  readonly estabilidad: number;
  readonly estabilidadRapida: number;
  readonly dificultad: number;
  readonly repeticiones: number;
  readonly fallos: number;
  readonly diasProgramados: number;
  readonly pasoDeAprendizaje: number;
  /** Marca interna del programador (`new`, `learning`, `review`): se guarda tal cual. */
  readonly marca: string;
  readonly proximoRepasoEn: Date;
  readonly ultimoRepasoEn: Date | null;
}

/** En aprendizaje: vuelve dentro del mismo día y no cuenta en los límites. */
export const enAprendizaje = (fase: Fase) => fase === 'aprendizaje' || fase === 'reaprendizaje';
