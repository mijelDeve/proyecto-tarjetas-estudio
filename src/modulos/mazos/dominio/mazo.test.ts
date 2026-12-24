import { describe, expect, it } from 'vitest';
import {
  ancestros,
  arbolDeMazos,
  conDescendientes,
  estaArchivado,
  intercambiarConVecino,
  puedeMoverse,
  validarNombre,
  type Mazo,
} from './mazo';

const ahora = new Date('2026-12-23T15:00:00Z');
const mazo = (id: string, mazoPadreId: string | null, posicion = 0, archivado = false): Mazo => ({
  id,
  nombre: id,
  mazoPadreId,
  posicion,
  creadoEn: ahora,
  actualizadoEn: ahora,
  archivadoEn: archivado ? ahora : null,
});

// idiomas › ingles › verbos; historia
const todos = [
  mazo('idiomas', null, 0),
  mazo('ingles', 'idiomas', 0),
  mazo('verbos', 'ingles', 0),
  mazo('historia', null, 1),
];

describe('mazos', () => {
  it('valida el nombre', () => {
    expect(validarNombre('  Inglés   B2 ')).toEqual({ ok: true, valor: 'Inglés B2' });
    expect(validarNombre(' ')).toMatchObject({ ok: false, error: { codigo: 'nombre_vacio' } });
    expect(validarNombre('x'.repeat(81))).toMatchObject({ ok: false });
  });

  it('un mazo incluye sus submazos a cualquier profundidad', () => {
    expect([...conDescendientes(todos, 'idiomas')].sort()).toEqual(['idiomas', 'ingles', 'verbos']);
  });

  it('no se mueve dentro de sí mismo ni de un submazo', () => {
    expect(puedeMoverse(todos, 'idiomas', 'verbos').ok).toBe(false);
    expect(puedeMoverse(todos, 'idiomas', 'idiomas').ok).toBe(false);
    expect(puedeMoverse(todos, 'verbos', 'historia').ok).toBe(true);
    expect(puedeMoverse(todos, 'verbos', null).ok).toBe(true);
  });

  it('ruta y archivo heredado', () => {
    expect(ancestros(todos, 'verbos').map((m) => m.id)).toEqual(['idiomas', 'ingles']);
    const conArchivo = todos.map((m) => (m.id === 'idiomas' ? { ...m, archivadoEn: ahora } : m));
    expect(estaArchivado(conArchivo, 'verbos')).toBe(true);
    expect(estaArchivado(conArchivo, 'historia')).toBe(false);
  });

  it('árbol ordenado por posición', () => {
    const arbol = arbolDeMazos([...todos].reverse());
    expect(arbol.map((n) => n.mazo.id)).toEqual(['idiomas', 'historia']);
    expect(arbol[0]!.hijos[0]!.hijos[0]!.mazo.id).toBe('verbos');
  });

  it('subir y bajar intercambia con el vecino y renumera', () => {
    const hermanos = [mazo('a', null, 0), mazo('b', null, 1), mazo('c', null, 2)];
    expect(intercambiarConVecino(hermanos, 'c', 'arriba')).toEqual([
      { id: 'c', posicion: 1 },
      { id: 'b', posicion: 2 },
    ]);
    expect(intercambiarConVecino(hermanos, 'a', 'arriba')).toEqual([]);
    // Posiciones repetidas: se ordenan por nombre y quedan distintas (solo cambia la que se mueve)
    const empatados = [mazo('a', null, 0), mazo('b', null, 0)];
    expect(intercambiarConVecino(empatados, 'a', 'abajo')).toEqual([{ id: 'a', posicion: 1 }]);
  });
});
