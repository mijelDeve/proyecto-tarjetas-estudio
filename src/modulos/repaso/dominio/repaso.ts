/**
 * Un repaso es la fuente de verdad (TARJETAS.md §5): no se edita ni se borra. Deshacer lo anula.
 * El estado de memoria se reconstruye reproduciendo el historial vigente.
 */
export const CALIFICACIONES = [1, 2, 3, 4] as const;
export type Calificacion = (typeof CALIFICACIONES)[number];

export const NOMBRE_DE_CALIFICACION: Record<Calificacion, string> = {
  1: 'Otra vez',
  2: 'Difícil',
  3: 'Bien',
  4: 'Fácil',
};

export interface Repaso {
  /** Lo genera el dispositivo: reenviar el mismo repaso no lo duplica. */
  readonly id: string;
  readonly tarjetaId: string;
  readonly calificacion: Calificacion;
  readonly repasadaEn: Date;
  readonly duracionMs: number;
  readonly recibidoEn: Date;
  readonly anuladoEn: Date | null;
}

/** La duración de cada respuesta se registra con un máximo de 60 segundos. */
export const DURACION_MAXIMA_MS = 60_000;

export const duracionAcotada = (ms: number) =>
  Math.min(DURACION_MAXIMA_MS, Math.max(0, Math.round(Number.isFinite(ms) ? ms : 0)));

/** Un reloj adelantado más de esto no se cree: se usa la hora de recepción. */
export const TOLERANCIA_DE_RELOJ_MS = 5 * 60_000;

/** Sin fechas futuras (TARJETAS.md §8): conserva el repaso, pero con la hora de recepción. */
export function horaConfiable(
  repasadaEn: Date,
  recibidoEn: Date,
): { en: Date; corregida: boolean } {
  return repasadaEn.getTime() - recibidoEn.getTime() > TOLERANCIA_DE_RELOJ_MS
    ? { en: recibidoEn, corregida: true }
    : { en: repasadaEn, corregida: false };
}

/**
 * El historial que se reproduce: sin anulados, sin repetidos, posterior al último reinicio de
 * avance, y ordenado por `repasadaEn` con `id` como desempate. Así dos dispositivos que envían
 * en cualquier orden llegan al mismo estado.
 */
export function historialVigente(
  repasos: readonly Repaso[],
  reinicioEn: Date | null = null,
): Repaso[] {
  const unicos = new Map<string, Repaso>();
  for (const r of repasos) if (!unicos.has(r.id)) unicos.set(r.id, r);
  return [...unicos.values()]
    .filter((r) => r.anuladoEn === null)
    .filter((r) => reinicioEn === null || r.repasadaEn.getTime() > reinicioEn.getTime())
    .sort(
      (a, b) =>
        a.repasadaEn.getTime() - b.repasadaEn.getTime() || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
}

/** «Recordada»: todo menos «Otra vez». «Difícil» cuenta como recordada (TARJETAS.md §7). */
export const fueRecordada = (c: Calificacion) => c > 1;
