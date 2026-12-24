import 'server-only';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema } from '@/compartido/infraestructura/reloj-del-sistema';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import * as casosDeMazos from '@/modulos/mazos/aplicacion/mazos';
import type { DependenciasDeMazos } from '@/modulos/mazos/aplicacion/mazos';
import { RepositorioDrizzleDeMazos } from '@/modulos/mazos/infraestructura/repositorio-drizzle';
import * as casosDeTarjetas from '@/modulos/tarjetas/aplicacion/contenidos';
import type { DependenciasDeTarjetas } from '@/modulos/tarjetas/aplicacion/contenidos';
import { RepositorioDrizzleDeContenidos } from '@/modulos/tarjetas/infraestructura/repositorio-drizzle';
import * as casosDeCalificar from '@/modulos/repaso/aplicacion/calificar-tarjeta';
import type { DependenciasDeRepaso } from '@/modulos/repaso/aplicacion/dependencias';
import * as casosDeDeshacer from '@/modulos/repaso/aplicacion/deshacer-repaso';
import * as casosDeSesion from '@/modulos/repaso/aplicacion/sesion';
import { programadorFsrs } from '@/modulos/repaso/infraestructura/programador-fsrs';
import { RepositorioDrizzleDeRepasos } from '@/modulos/repaso/infraestructura/repositorio-drizzle';

/**
 * Conecta los puertos con sus adaptadores. Las páginas, Server Actions y rutas de API obtienen de
 * aquí los casos de uso ya armados.
 */

export const reloj = () => new RelojDelSistema(entorno().APP_TIMEZONE);

/** Une cada caso de uso con sus dependencias, que se crean en cada llamada. */
type Enlazados<T> = {
  [K in keyof T]: T[K] extends (deps: infer _D, ...args: infer A) => infer R
    ? (...args: A) => R
    : never;
};

function enlazar<D, T extends Record<string, unknown>>(
  dependencias: () => D,
  casos: T,
): Enlazados<T> {
  return Object.fromEntries(
    Object.entries(casos)
      .filter(([, caso]) => typeof caso === 'function')
      .map(([nombre, caso]) => [
        nombre,
        (...args: unknown[]) =>
          (caso as (d: D, ...a: unknown[]) => unknown)(dependencias(), ...args),
      ]),
  ) as Enlazados<T>;
}

const dependenciasDeMazos = (): DependenciasDeMazos => ({
  mazos: new RepositorioDrizzleDeMazos(baseDeDatos()),
  reloj: reloj(),
  nuevoId: nuevoUuid,
});

export const mazos = enlazar(dependenciasDeMazos, casosDeMazos);

const dependenciasDeRepaso = (): DependenciasDeRepaso => ({
  repasos: new RepositorioDrizzleDeRepasos(baseDeDatos()),
  programador: programadorFsrs,
  reloj: reloj(),
});

export const repaso = enlazar(dependenciasDeRepaso, {
  ...casosDeCalificar,
  ...casosDeDeshacer,
  ...casosDeSesion,
});

const dependenciasDeTarjetas = (): DependenciasDeTarjetas => ({
  contenidos: new RepositorioDrizzleDeContenidos(baseDeDatos()),
  repasos: { tieneRepasos: (contenidoId) => repaso.contenidoTieneRepasos(contenidoId) },
  mazoDisponible: (id) => mazos.mazoDisponible(id),
  reloj: reloj(),
  nuevoId: nuevoUuid,
});

export const tarjetas = enlazar(dependenciasDeTarjetas, casosDeTarjetas);
