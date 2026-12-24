import { errorDeNegocio, type ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';

export type CodigoDeMazos =
  | 'nombre_vacio'
  | 'nombre_largo'
  | 'mazo_no_encontrado'
  | 'padre_no_disponible'
  | 'mover_dentro_de_si';

export type ErrorDeMazos = ErrorDeNegocio<CodigoDeMazos>;

export const LIMITE_DE_NOMBRE = 80;

export interface Mazo {
  readonly id: string;
  readonly nombre: string;
  readonly mazoPadreId: string | null;
  /** Orden entre hermanos, de menor a mayor. */
  readonly posicion: number;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly archivadoEn: Date | null;
}

export function validarNombre(nombre: string): Resultado<string, ErrorDeMazos> {
  const limpio = nombre.replace(/\s+/g, ' ').trim();
  if (limpio === '') return fallo(errorDeNegocio('nombre_vacio', 'Escribe un nombre.', 'nombre'));
  if (limpio.length > LIMITE_DE_NOMBRE) {
    return fallo(
      errorDeNegocio('nombre_largo', `Usa ${LIMITE_DE_NOMBRE} caracteres como máximo.`, 'nombre'),
    );
  }
  return exito(limpio);
}

/** Ids del mazo y de todos sus submazos (a cualquier profundidad). */
export function conDescendientes(mazos: readonly Mazo[], id: string): Set<string> {
  const hijos = new Map<string | null, string[]>();
  for (const m of mazos) hijos.set(m.mazoPadreId, [...(hijos.get(m.mazoPadreId) ?? []), m.id]);
  const resultado = new Set<string>();
  const pendientes = [id];
  while (pendientes.length > 0) {
    const actual = pendientes.pop()!;
    if (resultado.has(actual)) continue;
    resultado.add(actual);
    pendientes.push(...(hijos.get(actual) ?? []));
  }
  return resultado;
}

/** Un mazo no puede quedar dentro de sí mismo ni de uno de sus submazos. */
export function puedeMoverse(
  mazos: readonly Mazo[],
  id: string,
  nuevoPadreId: string | null,
): Resultado<null, ErrorDeMazos> {
  if (nuevoPadreId !== null && conDescendientes(mazos, id).has(nuevoPadreId)) {
    return fallo(
      errorDeNegocio('mover_dentro_de_si', 'Un mazo no puede ir dentro de sí mismo.', 'destino'),
    );
  }
  return exito(null);
}

/** Los ancestros de un mazo, desde la raíz, sin incluirlo. */
export function ancestros(mazos: readonly Mazo[], id: string): Mazo[] {
  const porId = new Map(mazos.map((m) => [m.id, m]));
  const ruta: Mazo[] = [];
  const vistos = new Set<string>();
  let actual = porId.get(id)?.mazoPadreId ?? null;
  while (actual && !vistos.has(actual)) {
    vistos.add(actual);
    const padre = porId.get(actual);
    if (!padre) break;
    ruta.unshift(padre);
    actual = padre.mazoPadreId;
  }
  return ruta;
}

/** Un mazo está archivado si lo está él o alguno de sus ancestros. */
export function estaArchivado(mazos: readonly Mazo[], id: string): boolean {
  const mazo = mazos.find((m) => m.id === id);
  if (!mazo) return false;
  return mazo.archivadoEn !== null || ancestros(mazos, id).some((m) => m.archivadoEn !== null);
}

export const ordenarHermanos = <T extends Pick<Mazo, 'posicion' | 'nombre'>>(mazos: readonly T[]) =>
  [...mazos].sort((a, b) => a.posicion - b.posicion || a.nombre.localeCompare(b.nombre, 'es'));

/**
 * Sube o baja un mazo entre sus hermanos: intercambia su posición con el vecino.
 * Devuelve los mazos que cambian (ninguno si ya está en el extremo).
 */
export function intercambiarConVecino(
  hermanos: readonly Mazo[],
  id: string,
  direccion: 'arriba' | 'abajo',
): Array<{ id: string; posicion: number }> {
  const orden = ordenarHermanos(hermanos);
  const i = orden.findIndex((m) => m.id === id);
  const j = direccion === 'arriba' ? i - 1 : i + 1;
  if (i === -1 || j < 0 || j >= orden.length) return [];
  // Las posiciones se renumeran para que dos hermanos nunca empaten
  const nuevas = orden.map((m) => m.id);
  [nuevas[i], nuevas[j]] = [nuevas[j]!, nuevas[i]!];
  return nuevas
    .map((mazoId, posicion) => ({ id: mazoId, posicion }))
    .filter(
      ({ id: mazoId, posicion }) => orden.find((m) => m.id === mazoId)!.posicion !== posicion,
    );
}

export interface NodoDeMazo {
  readonly mazo: Mazo;
  readonly hijos: readonly NodoDeMazo[];
}

/** Árbol de mazos ordenado. Los huérfanos (padre ausente) van a la raíz. */
export function arbolDeMazos(mazos: readonly Mazo[]): NodoDeMazo[] {
  const ids = new Set(mazos.map((m) => m.id));
  const hijos = new Map<string | null, Mazo[]>();
  for (const m of mazos) {
    const padre = m.mazoPadreId && ids.has(m.mazoPadreId) ? m.mazoPadreId : null;
    hijos.set(padre, [...(hijos.get(padre) ?? []), m]);
  }
  const armar = (padre: string | null, vistos: Set<string>): NodoDeMazo[] =>
    ordenarHermanos(hijos.get(padre) ?? [])
      .filter((m) => !vistos.has(m.id))
      .map((m) => ({ mazo: m, hijos: armar(m.id, new Set([...vistos, m.id])) }));
  return armar(null, new Set());
}
