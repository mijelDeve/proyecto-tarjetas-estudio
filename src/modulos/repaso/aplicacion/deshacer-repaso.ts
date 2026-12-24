import { exito, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeRepaso } from '../dominio/errores';
import type { DependenciasDeRepaso } from './dependencias';
import { recalcularYGuardar, situacion, type SituacionDeTarjeta } from './recalcular';

/**
 * Deshace una calificación: el repaso queda anulado, no se borra (TARJETAS.md §5). La anulación
 * puede llegar antes que su repaso; en ese caso se guarda y se aplica cuando el repaso llegue.
 */
export async function deshacerRepaso(
  deps: DependenciasDeRepaso,
  datos: { repasoId: string; tarjetaId: string },
): Promise<Resultado<SituacionDeTarjeta, ErrorDeRepaso>> {
  const ahora = deps.reloj.ahora();
  const ajustes = await deps.repasos.ajustes();
  const programador = await deps.programador(ajustes.retencion);
  return deps.repasos.conTarjetaBloqueada(datos.tarjetaId, async (repo) => {
    await repo.anular(datos.repasoId, ahora);
    const estado = await recalcularYGuardar(repo, programador, datos.tarjetaId);
    return exito(situacion(programador, datos.tarjetaId, estado, ahora));
  });
}

/**
 * «Reiniciar avance» (TARJETAS.md §6): las tarjetas del contenido vuelven a ser nuevas. Su
 * historial se conserva; el estado se calcula solo con los repasos posteriores al reinicio.
 */
export async function reiniciarAvance(
  deps: DependenciasDeRepaso,
  contenidoId: string,
): Promise<Resultado<{ tarjetas: number }, ErrorDeRepaso>> {
  // Sin repasos no hay avance que reiniciar
  if (!(await deps.repasos.contenidoTieneRepasos(contenidoId))) return exito({ tarjetas: 0 });
  const ahora = deps.reloj.ahora();
  const ajustes = await deps.repasos.ajustes();
  const programador = await deps.programador(ajustes.retencion);
  const tarjetas = await deps.repasos.tarjetasDeContenido(contenidoId);
  for (const tarjetaId of tarjetas) {
    await deps.repasos.conTarjetaBloqueada(tarjetaId, async (repo) => {
      await repo.reiniciar(tarjetaId, ahora);
      await recalcularYGuardar(repo, programador, tarjetaId);
    });
  }
  return exito({ tarjetas: tarjetas.length });
}

export function contenidoTieneRepasos(deps: DependenciasDeRepaso, contenidoId: string) {
  return deps.repasos.contenidoTieneRepasos(contenidoId);
}
