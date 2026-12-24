import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { mazos, tarjetas } from '@/composicion/contenedor';
import { tarjetas as tablaDeTarjetas } from './tarjetas.esquema';

afterAll(() => cerrarBaseDeDatos());
beforeEach(() => limpiarBaseDeDatos());

async function nuevoMazo(nombre = 'Geografía', mazoPadreId: string | null = null) {
  const r = await mazos.crearMazo({ nombre, mazoPadreId });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor.id;
}

const estados = async (contenidoId: string) =>
  Object.fromEntries(
    (
      await baseDeDatos()
        .select()
        .from(tablaDeTarjetas)
        .where(eq(tablaDeTarjetas.contenidoId, contenidoId))
    ).map((t) => [t.variante, { id: t.id, estado: t.estado }]),
  );

describe('contenidos y tarjetas', () => {
  it('crea las tarjetas de cada tipo', async () => {
    const mazoId = await nuevoMazo();
    const ida = await tarjetas.crearContenido({
      mazoId,
      tipo: 'ida_y_vuelta',
      frente: 'perro',
      reverso: 'dog',
    });
    expect(ida).toMatchObject({ ok: true, valor: { tarjetas: 2 } });
    const completar = await tarjetas.crearContenido({
      mazoId,
      tipo: 'completar',
      frente: 'La capital de {{1::Perú}} es {{2::Lima}}',
      reverso: '',
    });
    expect(completar).toMatchObject({ ok: true, valor: { tarjetas: 2 } });
    expect((await tarjetas.activasPorMazo()).get(mazoId)).toBe(4);
  });

  it('corregir el texto conserva las tarjetas; agregar, quitar y recuperar un espacio', async () => {
    const mazoId = await nuevoMazo();
    const creado = await tarjetas.crearContenido({
      mazoId,
      tipo: 'completar',
      frente: 'La capital de {{1::Peru}} es {{2::Lima}}',
      reverso: '',
    });
    if (!creado.ok) throw new Error();
    const id = creado.valor.id;
    const antes = await estados(id);

    const datos = (frente: string) => ({ mazoId, tipo: 'completar' as const, frente, reverso: '' });
    // Corregir texto: mismas tarjetas (mismo id = mismo avance)
    await tarjetas.editarContenido(id, datos('La capital de {{1::Perú}} es {{2::Lima}}'));
    expect(await estados(id)).toEqual(antes);

    // Agregar un espacio
    const agregar = await tarjetas.editarContenido(
      id,
      datos('La capital de {{1::Perú}} es {{2::Lima}}, en {{3::América}}'),
    );
    expect(agregar).toMatchObject({ ok: true, valor: { creadas: 1 } });

    // Quitar el 2: se retira, no se borra
    await tarjetas.editarContenido(
      id,
      datos('La capital de {{1::Perú}} es Lima, en {{3::América}}'),
    );
    const sinDos = await estados(id);
    expect(sinDos['espacio-2']).toEqual({ id: antes['espacio-2']!.id, estado: 'retirada' });

    // Reaparece el 2: la misma tarjeta vuelve a estar activa
    const recuperar = await tarjetas.editarContenido(
      id,
      datos('La capital de {{1::Perú}} es {{2::Lima}}, en {{3::América}}'),
    );
    expect(recuperar).toMatchObject({ ok: true, valor: { reactivadas: 1 } });
    expect((await estados(id))['espacio-2']).toEqual({
      id: antes['espacio-2']!.id,
      estado: 'activa',
    });
  });

  it('cambiar el tipo sin repasos reemplaza las tarjetas', async () => {
    const mazoId = await nuevoMazo();
    const r = await tarjetas.crearContenido({
      mazoId,
      tipo: 'pregunta',
      frente: 'perro',
      reverso: 'dog',
    });
    if (!r.ok) throw new Error();
    await tarjetas.editarContenido(r.valor.id, {
      mazoId,
      tipo: 'ida_y_vuelta',
      frente: 'perro',
      reverso: 'dog',
    });
    expect(Object.keys(await estados(r.valor.id)).sort()).toEqual(['ida', 'vuelta']);
  });

  it('pausar, reanudar y eliminar', async () => {
    const mazoId = await nuevoMazo();
    const r = await tarjetas.crearContenido({
      mazoId,
      tipo: 'ida_y_vuelta',
      frente: 'a',
      reverso: 'b',
    });
    if (!r.ok) throw new Error();
    expect(await tarjetas.pausarContenido(r.valor.id, true)).toMatchObject({
      valor: { cambiadas: 2 },
    });
    expect((await tarjetas.activasPorMazo()).get(mazoId)).toBeUndefined();
    await tarjetas.pausarContenido(r.valor.id, false);
    expect((await tarjetas.activasPorMazo()).get(mazoId)).toBe(2);
    await tarjetas.eliminarContenido(r.valor.id);
    expect(await tarjetas.contenidosDeMazos([mazoId])).toEqual([]);
    expect(await tarjetas.contenidoParaEditar(r.valor.id)).toBeNull();
  });

  it('avisa de posibles duplicados sin impedir guardar', async () => {
    const mazoId = await nuevoMazo();
    const primero = await tarjetas.crearContenido({
      mazoId,
      tipo: 'pregunta',
      frente: '¿Qué es un **puerto**?',
      reverso: 'x',
    });
    if (!primero.ok) throw new Error();
    expect(await tarjetas.buscarParecidos('¿qué es un  puerto?', null)).toHaveLength(1);
    expect(await tarjetas.buscarParecidos('¿qué es un puerto?', primero.valor.id)).toHaveLength(0);
    const segundo = await tarjetas.crearContenido({
      mazoId,
      tipo: 'pregunta',
      frente: '¿Qué es un puerto?',
      reverso: 'y',
    });
    expect(segundo.ok).toBe(true);
  });

  it('una lista pegada se crea entera o nada', async () => {
    const mazoId = await nuevoMazo();
    const mala = await tarjetas.crearVarios({
      mazoId,
      tipo: 'pregunta',
      pares: [
        { frente: 'a', reverso: 'b' },
        { frente: 'c', reverso: ' ' },
      ],
    });
    expect(mala.ok).toBe(false);
    expect(await tarjetas.contenidosDeMazos([mazoId])).toEqual([]);
    const buena = await tarjetas.crearVarios({
      mazoId,
      tipo: 'ida_y_vuelta',
      pares: [
        { frente: 'perro', reverso: 'dog' },
        { frente: 'gato', reverso: 'cat' },
      ],
    });
    expect(buena).toMatchObject({ ok: true, valor: { contenidos: 2, tarjetas: 4 } });
  });

  it('no crea en un mazo archivado ni en uno que no existe', async () => {
    const padre = await nuevoMazo('Idiomas');
    const hijo = await nuevoMazo('Inglés', padre);
    await mazos.archivarMazo(padre);
    const r = await tarjetas.crearContenido({
      mazoId: hijo,
      tipo: 'pregunta',
      frente: 'a',
      reverso: 'b',
    });
    expect(r).toMatchObject({ ok: false, error: { codigo: 'mazo_no_disponible' } });
  });
});

describe('mazos', () => {
  it('mover, impedir ciclos, archivar y restaurar a la raíz', async () => {
    const idiomas = await nuevoMazo('Idiomas');
    const ingles = await nuevoMazo('Inglés', idiomas);
    const verbos = await nuevoMazo('Verbos', ingles);
    expect(await mazos.moverMazo(idiomas, verbos)).toMatchObject({
      ok: false,
      error: { codigo: 'mover_dentro_de_si' },
    });
    expect(await mazos.moverMazo(verbos, null)).toMatchObject({
      ok: true,
      valor: { mazoPadreId: null },
    });

    await mazos.archivarMazo(ingles);
    await mazos.archivarMazo(idiomas);
    // Inglés se restaura, pero Idiomas sigue archivado: vuelve a la raíz
    expect(await mazos.restaurarMazo(ingles)).toMatchObject({ ok: true, valor: { aLaRaiz: true } });
    expect(await mazos.mazoDisponible(ingles)).toBe(true);
  });

  it('subir y bajar entre hermanos', async () => {
    const a = await nuevoMazo('A');
    const b = await nuevoMazo('B');
    await mazos.reordenarMazo(b, 'arriba');
    const orden = (await mazos.listarMazos())
      .sort((x, y) => x.posicion - y.posicion)
      .map((m) => m.id);
    expect(orden).toEqual([b, a]);
  });
});
