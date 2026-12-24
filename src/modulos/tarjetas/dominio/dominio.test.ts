import { describe, expect, it } from 'vitest';
import {
  normalizarParaComparar,
  planDeTarjetas,
  textoPlano,
  validarContenido,
  variantesDe,
  type EstadoDeTarjeta,
  type Tarjeta,
} from './contenido';
import { envolverEnEspacio, espaciosDe, numerosDeEspacios, reemplazarEspacios } from './espacios';
import { detectarFormato, leerListaPegada } from './lista-pegada';

const ahora = new Date('2026-12-23T15:00:00Z');
const tarjeta = (variante: string, estado: EstadoDeTarjeta = 'activa'): Tarjeta => ({
  id: `t-${variante}`,
  contenidoId: 'c',
  variante,
  estado,
  creadaEn: ahora,
  actualizadaEn: ahora,
});

describe('espacios', () => {
  const texto =
    'La capital de {{1::Perú}} es {{2::Lima}}, y {{c1::Perú}} está en {{3::América::continente}}';

  it('lee los espacios, con la forma de Anki y la pista', () => {
    expect(numerosDeEspacios(texto)).toEqual([1, 2, 3]);
    expect(espaciosDe(texto).at(-1)).toEqual({ numero: 3, texto: 'América', pista: 'continente' });
  });

  it('varios espacios con el mismo número se ocultan juntos', () => {
    const r = reemplazarEspacios(texto, 1, false, (e, a) => (a === 'oculto' ? '___' : e.texto));
    expect(r).toBe('La capital de ___ es Lima, y ___ está en América');
  });

  it('ignora el espacio 0 y el texto sin espacios', () => {
    expect(numerosDeEspacios('{{0::x}} sin nada')).toEqual([]);
  });

  it('envuelve lo seleccionado con el siguiente número o con el mismo', () => {
    const base = 'La capital de Perú es Lima';
    const primero = envolverEnEspacio(base, 14, 18);
    expect(primero.texto).toBe('La capital de {{1::Perú}} es Lima');
    expect(primero.texto.slice(primero.inicio, primero.fin)).toBe('Perú');
    const fin = primero.texto.length;
    expect(envolverEnEspacio(primero.texto, fin - 4, fin).texto).toBe(
      'La capital de {{1::Perú}} es {{2::Lima}}',
    );
    expect(envolverEnEspacio(primero.texto, fin - 4, fin, true).texto).toBe(
      'La capital de {{1::Perú}} es {{1::Lima}}',
    );
  });
});

describe('variantes y validación', () => {
  it('cada tipo genera sus tarjetas', () => {
    expect(variantesDe('pregunta', 'x')).toEqual(['frente']);
    expect(variantesDe('ida_y_vuelta', 'perro')).toEqual(['ida', 'vuelta']);
    expect(variantesDe('completar', '{{2::a}} {{1::b}} {{2::c}}')).toEqual([
      'espacio-1',
      'espacio-2',
    ]);
  });

  it('exige frente, reverso (salvo al completar) y al menos un espacio', () => {
    const base = { mazoId: 'm', frente: '¿Qué?', reverso: 'Eso', notaExtra: '  ' } as const;
    expect(validarContenido({ ...base, tipo: 'pregunta' })).toMatchObject({
      ok: true,
      valor: { notaExtra: null },
    });
    expect(validarContenido({ ...base, tipo: 'pregunta', frente: ' ' })).toMatchObject({
      ok: false,
      error: { campo: 'frente' },
    });
    expect(validarContenido({ ...base, tipo: 'ida_y_vuelta', reverso: '' })).toMatchObject({
      ok: false,
      error: { codigo: 'reverso_vacio' },
    });
    expect(validarContenido({ ...base, tipo: 'completar', reverso: '' })).toMatchObject({
      ok: false,
      error: { codigo: 'sin_espacios' },
    });
    expect(
      validarContenido({ ...base, tipo: 'completar', frente: 'La {{1::capital}}', reverso: '' }),
    ).toMatchObject({ ok: true });
  });
});

describe('al editar (TARJETAS.md §6)', () => {
  it('corregir el texto conserva las tarjetas', () => {
    expect(planDeTarjetas([tarjeta('frente')], ['frente'])).toEqual({
      crear: [],
      retirar: [],
      reactivar: [],
    });
  });

  it('agregar un espacio crea su tarjeta; quitarlo la retira; si reaparece, se reactiva', () => {
    const existentes = [tarjeta('espacio-1'), tarjeta('espacio-2')];
    expect(planDeTarjetas(existentes, ['espacio-1', 'espacio-2', 'espacio-3']).crear).toEqual([
      'espacio-3',
    ]);
    const quitar = planDeTarjetas(existentes, ['espacio-1']);
    expect(quitar.retirar.map((t) => t.variante)).toEqual(['espacio-2']);
    const reaparece = planDeTarjetas(
      [tarjeta('espacio-1'), tarjeta('espacio-2', 'retirada')],
      ['espacio-1', 'espacio-2'],
    );
    expect(reaparece).toMatchObject({ crear: [], retirar: [] });
    expect(reaparece.reactivar.map((t) => t.variante)).toEqual(['espacio-2']);
  });

  it('una tarjeta pausada que desaparece se retira; una retirada no se retira otra vez', () => {
    const plan = planDeTarjetas(
      [tarjeta('espacio-1', 'pausada'), tarjeta('espacio-2', 'retirada')],
      [],
    );
    expect(plan.retirar.map((t) => t.variante)).toEqual(['espacio-1']);
  });
});

describe('textos', () => {
  it('normaliza para avisar de duplicados', () => {
    expect(normalizarParaComparar('  ¿Qué es  un **Puerto**? ')).toBe('¿qué es un puerto?');
  });

  it('texto plano para las listas', () => {
    expect(textoPlano('La capital de {{1::Perú::país}} es `Lima`\n\n```\ncódigo\n```')).toBe(
      'La capital de Perú es Lima [código]',
    );
  });
});

describe('lista pegada', () => {
  it('separa en el primer punto y coma y marca las líneas con error', () => {
    const lineas = leerListaPegada(
      'perro ; dog\n\ngato;cat; felino\nsolo pregunta\n ; sin pregunta\nx ;',
    );
    expect(lineas).toEqual([
      { linea: 1, ok: true, frente: 'perro', reverso: 'dog' },
      { linea: 3, ok: true, frente: 'gato', reverso: 'cat; felino' },
      { linea: 4, ok: false, texto: 'solo pregunta', motivo: 'Falta el «;»' },
      { linea: 5, ok: false, texto: '; sin pregunta', motivo: 'Falta la pregunta' },
      { linea: 6, ok: false, texto: 'x ;', motivo: 'Falta la respuesta' },
    ]);
  });

  it('importa el formato pregunta::respuesta, con coma al final de cada línea', () => {
    const texto =
      '¿Capital de Perú?::Lima,\r\n¿2 + 2?::4,\nperro::dog, can,\nsin separador,\n::sin pregunta,\nmapa::a::b\núltima::sin coma';
    expect(detectarFormato(texto)).toBe('dos_puntos');
    expect(leerListaPegada(texto)).toEqual([
      { linea: 1, ok: true, frente: '¿Capital de Perú?', reverso: 'Lima' },
      { linea: 2, ok: true, frente: '¿2 + 2?', reverso: '4' },
      // Solo se quita la coma final: las de adentro se conservan
      { linea: 3, ok: true, frente: 'perro', reverso: 'dog, can' },
      { linea: 4, ok: false, texto: 'sin separador,', motivo: 'Falta el «::»' },
      { linea: 5, ok: false, texto: '::sin pregunta,', motivo: 'Falta la pregunta' },
      { linea: 6, ok: true, frente: 'mapa', reverso: 'a::b' },
      { linea: 7, ok: true, frente: 'última', reverso: 'sin coma' },
    ]);
  });

  it('detecta el formato por la mayoría de las líneas', () => {
    expect(detectarFormato('a ; b\nc ; d::e')).toBe('punto_y_coma');
    expect(detectarFormato('a::b; c,\nd::e,')).toBe('dos_puntos');
    expect(detectarFormato('')).toBe('punto_y_coma');
    // Con el formato elegido a mano, el punto y coma no corta
    expect(leerListaPegada('a::b; c,', 'dos_puntos')).toEqual([
      { linea: 1, ok: true, frente: 'a', reverso: 'b; c' },
    ]);
  });
});
