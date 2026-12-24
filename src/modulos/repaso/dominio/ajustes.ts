import { errorDeNegocio, type ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { zonaValida } from './dia-de-estudio';

/** Una sola fila (TARJETAS.md §5): límites diarios, retención deseada y horario. */
export interface Ajustes {
  readonly limiteNuevas: number;
  readonly limiteRepasos: number;
  /** Retención deseada: 0,90 por defecto, entre 0,80 y 0,95. */
  readonly retencion: number;
  readonly horaDeCambio: number;
  readonly zonaHoraria: string;
  readonly nuevasConAtraso: boolean;
}

export const AJUSTES_POR_DEFECTO: Ajustes = {
  limiteNuevas: 10,
  limiteRepasos: 100,
  retencion: 0.9,
  horaDeCambio: 4,
  zonaHoraria: 'America/Lima',
  nuevasConAtraso: false,
};

export type ErrorDeAjustes = ErrorDeNegocio<'ajuste_invalido'>;

const entero = (n: number, min: number, max: number) => Number.isInteger(n) && n >= min && n <= max;

export function validarAjustes(a: Ajustes): Resultado<Ajustes, ErrorDeAjustes> {
  const error = (mensaje: string, campo: keyof Ajustes) =>
    fallo(errorDeNegocio('ajuste_invalido', mensaje, campo));
  if (!entero(a.limiteNuevas, 0, 9999)) {
    return error('Las tarjetas nuevas por día van de 0 a 9999.', 'limiteNuevas');
  }
  if (!entero(a.limiteRepasos, 1, 9999)) {
    return error('Los repasos por día van de 1 a 9999.', 'limiteRepasos');
  }
  if (!(a.retencion >= 0.8 && a.retencion <= 0.95)) {
    return error('La retención deseada va de 80 % a 95 %.', 'retencion');
  }
  if (!entero(a.horaDeCambio, 0, 23)) {
    return error('La hora de cambio de día va de 0 a 23.', 'horaDeCambio');
  }
  if (!zonaValida(a.zonaHoraria)) {
    return error('Usa una zona horaria como America/Lima.', 'zonaHoraria');
  }
  return exito({ ...a, retencion: Math.round(a.retencion * 100) / 100 });
}
