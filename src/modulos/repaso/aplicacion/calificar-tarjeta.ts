import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeRepaso } from '../dominio/errores';
import { duracionAcotada, horaConfiable, type Calificacion } from '../dominio/repaso';
import type { DependenciasDeRepaso } from './dependencias';
import { recalcularYGuardar, situacion, type SituacionDeTarjeta } from './recalcular';

export interface Calificar {
  /** Generado en el dispositivo: reenviarlo no crea un duplicado. */
  readonly id: string;
  readonly tarjetaId: string;
  readonly calificacion: Calificacion;
  readonly repasadaEn: Date;
  readonly duracionMs: number;
}

/**
 * Guarda una calificación y recalcula el estado de la tarjeta reproduciendo su historial.
 * Idempotente: el mismo `id` dos veces deja un solo repaso.
 */
export async function calificarTarjeta(
  deps: DependenciasDeRepaso,
  datos: Calificar,
): Promise<Resultado<SituacionDeTarjeta & { horaCorregida: boolean }, ErrorDeRepaso>> {
  const recibidoEn = deps.reloj.ahora();
  const ajustes = await deps.repasos.ajustes();
  const programador = await deps.programador(ajustes.retencion);

  return deps.repasos.conTarjetaBloqueada(datos.tarjetaId, async (repo) => {
    if (!(await repo.existeTarjeta(datos.tarjetaId))) {
      return fallo(errorDeNegocio('tarjeta_no_encontrada', 'Esta tarjeta ya no existe.'));
    }
    const previo = await repo.buscarRepaso(datos.id);
    if (previo && previo.tarjetaId !== datos.tarjetaId) {
      return fallo(errorDeNegocio('repaso_ajeno', 'El repaso no corresponde a esta tarjeta.'));
    }
    const { en, corregida } = horaConfiable(datos.repasadaEn, recibidoEn);
    if (corregida) {
      console.warn(
        `[repaso] Hora del dispositivo adelantada en el repaso ${datos.id}: se usa la de recepción.`,
      );
    }
    if (!previo) {
      const estadoPrevio = await repo.estado(datos.tarjetaId);
      await repo.insertarRepaso({
        id: datos.id,
        tarjetaId: datos.tarjetaId,
        calificacion: datos.calificacion,
        repasadaEn: en,
        duracionMs: duracionAcotada(datos.duracionMs),
        recibidoEn,
        horaCorregida: corregida,
        fasePrevia: estadoPrevio?.fase ?? 'nueva',
      });
    }
    const estado = await recalcularYGuardar(repo, programador, datos.tarjetaId);
    return exito({
      ...situacion(programador, datos.tarjetaId, estado, recibidoEn),
      horaCorregida: !previo && corregida,
    });
  });
}
