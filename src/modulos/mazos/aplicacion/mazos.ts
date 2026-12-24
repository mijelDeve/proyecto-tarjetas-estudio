import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import type { Reloj } from '@/compartido/dominio/reloj';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  estaArchivado,
  intercambiarConVecino,
  puedeMoverse,
  validarNombre,
  type ErrorDeMazos,
  type Mazo,
} from '../dominio/mazo';
import type { RepositorioDeMazos } from './puertos/repositorio-de-mazos';

export interface DependenciasDeMazos {
  readonly mazos: RepositorioDeMazos;
  readonly reloj: Reloj;
  readonly nuevoId: () => string;
}

const noEncontrado = () =>
  fallo(errorDeNegocio('mazo_no_encontrado', 'El mazo ya no existe.') as ErrorDeMazos);

/** El padre debe existir y no estar archivado. */
function padreDisponible(todos: readonly Mazo[], padreId: string | null): boolean {
  return (
    padreId === null || (todos.some((m) => m.id === padreId) && !estaArchivado(todos, padreId))
  );
}

const siguientePosicion = (todos: readonly Mazo[], padreId: string | null) =>
  Math.max(-1, ...todos.filter((m) => m.mazoPadreId === padreId).map((m) => m.posicion)) + 1;

export function listarMazos(deps: DependenciasDeMazos): Promise<Mazo[]> {
  return deps.mazos.todos();
}

/** Existe y ni él ni sus ancestros están archivados: se le pueden agregar tarjetas. */
export async function mazoDisponible(deps: DependenciasDeMazos, id: string): Promise<boolean> {
  const todos = await deps.mazos.todos();
  return todos.some((m) => m.id === id) && !estaArchivado(todos, id);
}

export function crearMazo(
  deps: DependenciasDeMazos,
  datos: { nombre: string; mazoPadreId: string | null },
): Promise<Resultado<Mazo, ErrorDeMazos>> {
  const nombre = validarNombre(datos.nombre);
  if (!nombre.ok) return Promise.resolve(nombre);
  return deps.mazos.enTransaccion(async (mazos) => {
    const todos = await mazos.todos();
    if (!padreDisponible(todos, datos.mazoPadreId)) {
      return fallo(errorDeNegocio('padre_no_disponible', 'El mazo de destino ya no está.'));
    }
    const ahora = deps.reloj.ahora();
    const mazo: Mazo = {
      id: deps.nuevoId(),
      nombre: nombre.valor,
      mazoPadreId: datos.mazoPadreId,
      posicion: siguientePosicion(todos, datos.mazoPadreId),
      creadoEn: ahora,
      actualizadoEn: ahora,
      archivadoEn: null,
    };
    await mazos.crear(mazo);
    return exito(mazo);
  });
}

export async function renombrarMazo(
  deps: DependenciasDeMazos,
  id: string,
  nombre: string,
): Promise<Resultado<Mazo, ErrorDeMazos>> {
  const limpio = validarNombre(nombre);
  if (!limpio.ok) return limpio;
  const mazo = await deps.mazos.buscar(id);
  if (!mazo) return noEncontrado();
  const renombrado = { ...mazo, nombre: limpio.valor, actualizadoEn: deps.reloj.ahora() };
  await deps.mazos.actualizar(renombrado);
  return exito(renombrado);
}

/** Lo pone dentro de otro mazo (o en la raíz), al final de sus hermanos. */
export function moverMazo(
  deps: DependenciasDeMazos,
  id: string,
  nuevoPadreId: string | null,
): Promise<Resultado<Mazo, ErrorDeMazos>> {
  return deps.mazos.enTransaccion(async (mazos) => {
    const todos = await mazos.todos();
    const mazo = todos.find((m) => m.id === id);
    if (!mazo) return noEncontrado();
    if (mazo.mazoPadreId === nuevoPadreId) return exito(mazo);
    const valido = puedeMoverse(todos, id, nuevoPadreId);
    if (!valido.ok) return valido;
    if (!padreDisponible(todos, nuevoPadreId)) {
      return fallo(errorDeNegocio('padre_no_disponible', 'El mazo de destino ya no está.'));
    }
    const movido = {
      ...mazo,
      mazoPadreId: nuevoPadreId,
      posicion: siguientePosicion(todos, nuevoPadreId),
      actualizadoEn: deps.reloj.ahora(),
    };
    await mazos.actualizar(movido);
    return exito(movido);
  });
}

export function reordenarMazo(
  deps: DependenciasDeMazos,
  id: string,
  direccion: 'arriba' | 'abajo',
): Promise<Resultado<null, ErrorDeMazos>> {
  return deps.mazos.enTransaccion(async (mazos) => {
    const todos = await mazos.todos();
    const mazo = todos.find((m) => m.id === id);
    if (!mazo) return noEncontrado();
    const hermanos = todos.filter(
      (m) => m.mazoPadreId === mazo.mazoPadreId && m.archivadoEn === null,
    );
    await mazos.actualizarPosiciones(intercambiarConVecino(hermanos, id, direccion));
    return exito(null);
  });
}

/** Archiva el mazo: él y sus submazos dejan de aparecer y de estudiarse. No borra nada. */
export async function archivarMazo(
  deps: DependenciasDeMazos,
  id: string,
): Promise<Resultado<Mazo, ErrorDeMazos>> {
  const mazo = await deps.mazos.buscar(id);
  if (!mazo) return noEncontrado();
  if (mazo.archivadoEn) return exito(mazo);
  const ahora = deps.reloj.ahora();
  const archivado = { ...mazo, archivadoEn: ahora, actualizadoEn: ahora };
  await deps.mazos.actualizar(archivado);
  return exito(archivado);
}

/** Lo saca del archivo. Si su mazo padre sigue archivado, vuelve a la raíz para que se vea. */
export function restaurarMazo(
  deps: DependenciasDeMazos,
  id: string,
): Promise<Resultado<{ mazo: Mazo; aLaRaiz: boolean }, ErrorDeMazos>> {
  return deps.mazos.enTransaccion(async (mazos) => {
    const todos = await mazos.todos();
    const mazo = todos.find((m) => m.id === id);
    if (!mazo) return noEncontrado();
    const aLaRaiz = mazo.mazoPadreId !== null && !padreDisponible(todos, mazo.mazoPadreId);
    const padre = aLaRaiz ? null : mazo.mazoPadreId;
    const restaurado: Mazo = {
      ...mazo,
      archivadoEn: null,
      mazoPadreId: padre,
      posicion: aLaRaiz ? siguientePosicion(todos, null) : mazo.posicion,
      actualizadoEn: deps.reloj.ahora(),
    };
    await mazos.actualizar(restaurado);
    return exito({ mazo: restaurado, aLaRaiz });
  });
}
