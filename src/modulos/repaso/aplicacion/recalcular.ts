import type { EstadoDeMemoria } from '../dominio/estado-de-memoria';
import { historialVigente, type Calificacion } from '../dominio/repaso';
import type { Programador } from './puertos/programador';
import type { RepositorioDeRepasos } from './puertos/repositorio-de-repasos';

/**
 * El estado de memoria se reconstruye reproduciendo el historial vigente (TARJETAS.md §8): así un
 * repaso que llega tarde, repetido o anulado da el mismo resultado que si hubiera llegado en orden.
 */
export async function reproducir(
  repo: RepositorioDeRepasos,
  programador: Programador,
  tarjetaId: string,
): Promise<EstadoDeMemoria | null> {
  const { repasos, reinicioEn } = await repo.historial(tarjetaId);
  let estado: EstadoDeMemoria | null = null;
  for (const r of historialVigente(repasos, reinicioEn)) {
    estado = programador.calificar(estado, tarjetaId, r.calificacion, r.repasadaEn);
  }
  return estado;
}

export async function recalcularYGuardar(
  repo: RepositorioDeRepasos,
  programador: Programador,
  tarjetaId: string,
): Promise<EstadoDeMemoria | null> {
  const estado = await reproducir(repo, programador, tarjetaId);
  await repo.guardarEstado(tarjetaId, estado);
  return estado;
}

/** Lo que el dispositivo necesita para volver a mostrar la tarjeta. */
export interface SituacionDeTarjeta {
  readonly tarjetaId: string;
  readonly fase: EstadoDeMemoria['fase'];
  readonly proximoRepasoEn: Date | null;
  readonly previsualizacion: Record<Calificacion, Date>;
}

export function situacion(
  programador: Programador,
  tarjetaId: string,
  estado: EstadoDeMemoria | null,
  ahora: Date,
): SituacionDeTarjeta {
  return {
    tarjetaId,
    fase: estado?.fase ?? 'nueva',
    proximoRepasoEn: estado?.proximoRepasoEn ?? null,
    previsualizacion: programador.previsualizar(estado, tarjetaId, ahora),
  };
}
