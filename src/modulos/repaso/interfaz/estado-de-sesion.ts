import { siguienteTarjeta } from '../dominio/armar-sesion';
import type { TarjetaEnVista } from './vista';

/** Lo que se ve en la sesión. Un reductor puro: cada cambio elige en el acto la tarjeta que sigue. */
export interface EstadoDeSesion {
  readonly cola: readonly TarjetaEnVista[];
  /** Falladas o en aprendizaje: vuelven más tarde hoy. */
  readonly masTarde: readonly TarjetaEnVista[];
  readonly actual: TarjetaEnVista | null;
  readonly revelada: boolean;
  /** Revelada al tocar (con movimiento) o con el teclado (sin él). */
  readonly conMovimiento: boolean;
}

export type CambioDeSesion =
  | { tipo: 'revelar'; porTeclado: boolean }
  | { tipo: 'calificada'; ahora: number }
  | { tipo: 'vuelve'; tarjeta: TarjetaEnVista; ahora: number }
  | { tipo: 'deshacer'; tarjeta: TarjetaEnVista }
  | { tipo: 'pausada'; contenidoId: string; ahora: number }
  | { tipo: 'tic'; ahora: number };

export function iniciarSesion(
  cola: readonly TarjetaEnVista[],
  masTarde: readonly TarjetaEnVista[],
  ahora: number,
): EstadoDeSesion {
  return elegir({ cola, masTarde, actual: null, revelada: false, conMovimiento: false }, ahora);
}

/** Si no hay tarjeta a la vista, saca la que sigue de la cola o de las que vuelven. */
function elegir(estado: EstadoDeSesion, ahora: number): EstadoDeSesion {
  if (estado.actual) return estado;
  const id = siguienteTarjeta(
    estado.cola.map((t) => t.tarjetaId),
    estado.masTarde.map((t) => ({
      tarjetaId: t.tarjetaId,
      proximoRepasoEn: new Date(t.proximoRepasoEn ?? 0),
    })),
    new Date(ahora),
  );
  if (!id) return estado;
  const actual =
    estado.cola.find((t) => t.tarjetaId === id) ?? estado.masTarde.find((t) => t.tarjetaId === id)!;
  return {
    cola: estado.cola.filter((t) => t.tarjetaId !== id),
    masTarde: estado.masTarde.filter((t) => t.tarjetaId !== id),
    actual,
    revelada: false,
    conMovimiento: false,
  };
}

export function cambiarSesion(estado: EstadoDeSesion, cambio: CambioDeSesion): EstadoDeSesion {
  switch (cambio.tipo) {
    case 'revelar':
      return estado.actual
        ? { ...estado, revelada: true, conMovimiento: !cambio.porTeclado }
        : estado;
    case 'calificada':
      return elegir({ ...estado, actual: null, revelada: false }, cambio.ahora);
    case 'vuelve':
      return elegir(
        {
          ...estado,
          masTarde: [
            ...estado.masTarde.filter((t) => t.tarjetaId !== cambio.tarjeta.tarjetaId),
            cambio.tarjeta,
          ],
        },
        cambio.ahora,
      );
    case 'deshacer': {
      const id = cambio.tarjeta.tarjetaId;
      return {
        cola:
          estado.actual && estado.actual.tarjetaId !== id
            ? [estado.actual, ...estado.cola]
            : estado.cola,
        masTarde: estado.masTarde.filter((t) => t.tarjetaId !== id),
        actual: cambio.tarjeta,
        revelada: false,
        conMovimiento: false,
      };
    }
    case 'pausada': {
      const fuera = (t: TarjetaEnVista) => t.contenidoId !== cambio.contenidoId;
      return elegir(
        {
          ...estado,
          cola: estado.cola.filter(fuera),
          masTarde: estado.masTarde.filter(fuera),
          actual: estado.actual && fuera(estado.actual) ? estado.actual : null,
          revelada: estado.actual && fuera(estado.actual) ? estado.revelada : false,
        },
        cambio.ahora,
      );
    }
    case 'tic':
      return elegir(estado, cambio.ahora);
  }
}
