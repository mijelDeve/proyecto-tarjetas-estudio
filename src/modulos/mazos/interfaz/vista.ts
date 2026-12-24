import {
  ancestros,
  arbolDeMazos,
  estaArchivado,
  type Mazo,
  type NodoDeMazo,
} from '../dominio/mazo';

/** Lo que la interfaz necesita de un mazo: datos planos, serializables. */
export interface MazoEnVista {
  readonly id: string;
  readonly nombre: string;
  readonly mazoPadreId: string | null;
  /** Nombres de los ancestros, desde la raíz. */
  readonly ruta: readonly string[];
  /** Ids de esos ancestros, en el mismo orden. */
  readonly rutaIds: readonly string[];
  readonly profundidad: number;
  /** Tarjetas activas del mazo y de sus submazos. */
  readonly activas: number;
  readonly submazos: number;
}

export interface VistaDeMazos {
  /** Mazos vigentes en orden de árbol (cada uno seguido de sus submazos). */
  readonly vigentes: readonly MazoEnVista[];
  /** Los archivados directamente (no sus submazos), para restaurarlos. */
  readonly archivados: readonly MazoEnVista[];
}

/** Arma la vista a partir de los mazos y las tarjetas activas de cada uno. */
export function vistaDeMazos(
  todos: readonly Mazo[],
  activasPorMazo: ReadonlyMap<string, number>,
): VistaDeMazos {
  const vigentesDominio = todos.filter((m) => !estaArchivado(todos, m.id));
  const vigentes: MazoEnVista[] = [];
  const total = (nodo: NodoDeMazo): number =>
    (activasPorMazo.get(nodo.mazo.id) ?? 0) + nodo.hijos.reduce((n, h) => n + total(h), 0);
  const recorrer = (nodos: readonly NodoDeMazo[], ruta: string[], rutaIds: string[]) => {
    for (const nodo of nodos) {
      vigentes.push({
        id: nodo.mazo.id,
        nombre: nodo.mazo.nombre,
        mazoPadreId: nodo.mazo.mazoPadreId,
        ruta,
        rutaIds,
        profundidad: ruta.length,
        activas: total(nodo),
        submazos: nodo.hijos.length,
      });
      recorrer(nodo.hijos, [...ruta, nodo.mazo.nombre], [...rutaIds, nodo.mazo.id]);
    }
  };
  recorrer(arbolDeMazos(vigentesDominio), [], []);

  const archivados = todos
    .filter((m) => m.archivadoEn !== null)
    .sort((a, b) => b.archivadoEn!.getTime() - a.archivadoEn!.getTime())
    .map((m) => ({
      id: m.id,
      nombre: m.nombre,
      mazoPadreId: m.mazoPadreId,
      ruta: ancestros(todos, m.id).map((a) => a.nombre),
      rutaIds: ancestros(todos, m.id).map((a) => a.id),
      profundidad: 0,
      activas: activasPorMazo.get(m.id) ?? 0,
      submazos: todos.filter((h) => h.mazoPadreId === m.id).length,
    }));
  return { vigentes, archivados };
}

/** Ids de un mazo vigente y todos sus submazos vigentes: estudiar un mazo los incluye. */
export function idsConSubmazos(vigentes: readonly MazoEnVista[], id: string): string[] {
  const ids = new Set([id]);
  for (const m of vigentes) if (m.mazoPadreId && ids.has(m.mazoPadreId)) ids.add(m.id);
  return [...ids];
}

/** «Idiomas › … › Verbos»: abrevia los niveles del medio de una ruta larga. */
export function rutaCorta(ruta: readonly string[]): string {
  if (ruta.length <= 2) return ruta.join(' › ');
  return `${ruta[0]} › … › ${ruta[ruta.length - 1]}`;
}
