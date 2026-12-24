import type { SituacionDeTarjeta } from '../aplicacion/recalcular';
import type { TarjetaDeSesion } from '../aplicacion/sesion';
import type { Calificacion } from '../dominio/repaso';

/** Lo mismo que en la aplicación, con fechas como texto ISO para cruzar al navegador. */
export type Previsualizacion = Record<Calificacion, string>;

export interface SituacionEnVista {
  readonly tarjetaId: string;
  readonly fase: SituacionDeTarjeta['fase'];
  readonly proximoRepasoEn: string | null;
  readonly previsualizacion: Previsualizacion;
}

export interface TarjetaEnVista extends Omit<
  TarjetaDeSesion,
  'proximoRepasoEn' | 'previsualizacion'
> {
  readonly proximoRepasoEn: string | null;
  readonly previsualizacion: Previsualizacion;
}

const previsualizacion = (p: Record<Calificacion, Date>): Previsualizacion => ({
  1: p[1].toISOString(),
  2: p[2].toISOString(),
  3: p[3].toISOString(),
  4: p[4].toISOString(),
});

export const serializarSituacion = (s: SituacionDeTarjeta): SituacionEnVista => ({
  tarjetaId: s.tarjetaId,
  fase: s.fase,
  proximoRepasoEn: s.proximoRepasoEn?.toISOString() ?? null,
  previsualizacion: previsualizacion(s.previsualizacion),
});

export const serializarTarjeta = (t: TarjetaDeSesion): TarjetaEnVista => ({
  ...t,
  proximoRepasoEn: t.proximoRepasoEn?.toISOString() ?? null,
  previsualizacion: previsualizacion(t.previsualizacion),
});
