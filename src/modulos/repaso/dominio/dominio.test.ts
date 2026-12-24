import { describe, expect, it } from 'vitest';
import { validarAjustes, AJUSTES_POR_DEFECTO } from './ajustes';
import {
  armarSesion,
  intercalar,
  siguienteTarjeta,
  tiempoEstimadoMs,
  type Candidata,
} from './armar-sesion';
import { diaDeEstudio, hoy, limitesDelDia } from './dia-de-estudio';
import { duracionAproximada, intervaloCorto } from './intervalos';
import { duracionAcotada, historialVigente, horaConfiable, type Repaso } from './repaso';

const LIMA = { zonaHoraria: 'America/Lima', horaDeCambio: 4 };

describe('día de estudio', () => {
  it('cambia a las 04:00 de Lima, no a medianoche', () => {
    // Lima es UTC-5: 04:00 en Lima = 09:00 UTC
    expect(diaDeEstudio(new Date('2026-12-23T08:59:59Z'), LIMA)).toBe('2026-12-22');
    expect(diaDeEstudio(new Date('2026-12-23T09:00:00Z'), LIMA)).toBe('2026-12-23');
    // 01:30 en Lima del 24 todavía es el día 23
    expect(diaDeEstudio(new Date('2026-12-24T06:30:00Z'), LIMA)).toBe('2026-12-23');
  });

  it('los límites del día van de 04:00 a 04:00', () => {
    const { inicio, fin } = limitesDelDia('2026-12-23', LIMA);
    expect(inicio.toISOString()).toBe('2026-12-23T09:00:00.000Z');
    expect(fin.toISOString()).toBe('2026-12-24T09:00:00.000Z');
  });

  it('pasa de mes y de año', () => {
    expect(limitesDelDia('2026-12-31', LIMA).fin.toISOString()).toBe('2027-01-01T09:00:00.000Z');
    expect(hoy(new Date('2027-01-01T05:00:00Z'), LIMA).dia).toBe('2026-12-31');
  });

  it('respeta otra hora de cambio y una zona con horario de verano', () => {
    const madrid = { zonaHoraria: 'Europe/Madrid', horaDeCambio: 0 };
    // Verano: UTC+2; invierno: UTC+1
    expect(limitesDelDia('2026-07-01', madrid).inicio.toISOString()).toBe(
      '2026-06-30T22:00:00.000Z',
    );
    expect(limitesDelDia('2026-12-01', madrid).inicio.toISOString()).toBe(
      '2026-11-30T23:00:00.000Z',
    );
    // El día del cambio de hora dura 23 horas
    const { inicio, fin } = limitesDelDia('2026-03-29', madrid);
    expect((fin.getTime() - inicio.getTime()) / 3_600_000).toBe(23);
  });
});

const AHORA = new Date('2026-12-23T15:00:00Z');
const FIN = new Date('2026-12-24T09:00:00Z');
const momento = { ahora: AHORA, finDelDia: FIN };
const limites = { nuevas: 10, repasos: 100, nuevasConAtraso: false };

const nueva = (id: string, orden = 0, contenido = `c-${id}`): Candidata => ({
  tarjetaId: id,
  contenidoId: contenido,
  fase: 'nueva',
  proximoRepasoEn: null,
  recuperabilidad: null,
  orden,
});
const repaso = (id: string, r: number, contenido = `c-${id}`, vence = AHORA): Candidata => ({
  tarjetaId: id,
  contenidoId: contenido,
  fase: 'repaso',
  proximoRepasoEn: vence,
  recuperabilidad: r,
  orden: 0,
});
const aprendiendo = (id: string, vence: Date, contenido = `c-${id}`): Candidata => ({
  tarjetaId: id,
  contenidoId: contenido,
  fase: 'aprendizaje',
  proximoRepasoEn: vence,
  recuperabilidad: null,
  orden: 0,
});

describe('sesión del día', () => {
  it('respeta los límites de nuevas y repasos', () => {
    const candidatas = [
      ...Array.from({ length: 15 }, (_, i) => nueva(`n${i}`, i)),
      ...Array.from({ length: 5 }, (_, i) => repaso(`r${i}`, 0.8)),
    ];
    const s = armarSesion(candidatas, momento, { ...limites, nuevas: 10, repasos: 3 });
    expect(s.nuevas).toBe(0); // hay atraso: las nuevas se pausan
    expect(s.repasos).toBe(3);
    expect(s.atraso).toBe(2);
    expect(s.nuevasEnPausa).toBe(true);

    const sinAtraso = armarSesion(candidatas, momento, limites);
    expect(sinAtraso.nuevas).toBe(10);
    expect(sinAtraso.repasos).toBe(5);
  });

  it('descuenta lo ya hecho hoy', () => {
    const candidatas = Array.from({ length: 15 }, (_, i) => nueva(`n${i}`, i));
    const s = armarSesion(candidatas, momento, limites, {
      nuevas: 7,
      repasos: 0,
      contenidos: new Set(),
    });
    expect(s.nuevas).toBe(3);
  });

  it('primero las de aprendizaje que ya tocan; luego repasos y nuevas intercaladas', () => {
    const candidatas = [
      nueva('n1', 1),
      nueva('n2', 2),
      repaso('r1', 0.7),
      repaso('r2', 0.6),
      aprendiendo('a1', new Date(AHORA.getTime() - 60_000)),
      aprendiendo('a2', new Date(AHORA.getTime() + 600_000)),
    ];
    const s = armarSesion(candidatas, momento, limites);
    expect(s.cola[0]).toBe('a1');
    expect(s.cola.slice(1)).toEqual(['r2', 'n1', 'r1', 'n2']);
    expect(s.masTarde.map((m) => m.tarjetaId)).toEqual(['a2']);
  });

  it('las nuevas salen en el orden en que se crearon', () => {
    const s = armarSesion([nueva('b', 2), nueva('a', 1), nueva('c', 3)], momento, limites);
    expect(s.cola).toEqual(['a', 'b', 'c']);
  });

  it('con atraso, primero las de mayor probabilidad de olvido', () => {
    const candidatas = [repaso('alta', 0.95), repaso('baja', 0.4), repaso('media', 0.7)];
    const s = armarSesion(candidatas, momento, { ...limites, repasos: 2 });
    expect(s.cola).toEqual(['baja', 'media']);
    expect(s.atraso).toBe(1);
  });

  it('con atraso se pueden permitir las nuevas si se pide', () => {
    const candidatas = [repaso('r1', 0.5), repaso('r2', 0.5), nueva('n1')];
    const s = armarSesion(candidatas, momento, { ...limites, repasos: 1, nuevasConAtraso: true });
    expect(s.nuevasEnPausa).toBe(false);
    expect(s.cola).toContain('n1');
  });

  it('no repite contenido en el mismo día, salvo en aprendizaje', () => {
    const candidatas = [
      nueva('ida', 1, 'perro'),
      nueva('vuelta', 2, 'perro'),
      repaso('r', 0.5, 'gato'),
      nueva('n-gato', 3, 'gato'),
    ];
    const s = armarSesion(candidatas, momento, limites);
    expect(s.cola).toContain('ida');
    expect(s.cola).not.toContain('vuelta');
    expect(s.cola).not.toContain('n-gato');

    // Ya repasada hoy: su hermana no aparece
    const despues = armarSesion([nueva('vuelta', 2, 'perro')], momento, limites, {
      nuevas: 1,
      repasos: 0,
      contenidos: new Set(['perro']),
    });
    expect(despues.cola).toEqual([]);

    // En aprendizaje, las dos hermanas siguen aunque compartan contenido
    const ambas = armarSesion(
      [aprendiendo('a', AHORA, 'x'), aprendiendo('b', AHORA, 'x')],
      momento,
      limites,
    );
    expect(ambas.cola).toEqual(['a', 'b']);
  });

  it('no incluye repasos que vencen después del día', () => {
    const s = armarSesion(
      [repaso('manana', 0.9, 'c', new Date(FIN.getTime() + 1))],
      momento,
      limites,
    );
    expect(s.cola).toEqual([]);
  });

  it('intercala de forma pareja', () => {
    expect(intercalar(['r1', 'r2', 'r3', 'r4'], ['n1', 'n2'])).toEqual([
      'r1',
      'n1',
      'r2',
      'r3',
      'n2',
      'r4',
    ]);
    expect(intercalar([], ['n1'])).toEqual(['n1']);
  });

  it('las falladas vuelven dentro de la sesión', () => {
    const tarde = [{ tarjetaId: 'f', proximoRepasoEn: new Date(AHORA.getTime() + 60_000) }];
    expect(siguienteTarjeta(['x'], tarde, AHORA)).toBe('x');
    expect(siguienteTarjeta(['x'], tarde, new Date(AHORA.getTime() + 61_000))).toBe('f');
    // Sin más cola: la fallada vuelve aunque falte un poco
    expect(siguienteTarjeta([], tarde, AHORA)).toBe('f');
    expect(siguienteTarjeta([], [], AHORA)).toBeNull();
    // Si vuelve dentro de más de 20 minutos, queda para luego
    const lejos = [{ tarjetaId: 'f', proximoRepasoEn: new Date(AHORA.getTime() + 3_600_000) }];
    expect(siguienteTarjeta([], lejos, AHORA)).toBeNull();
  });

  it('estima el tiempo con el promedio o con 15 s por tarjeta', () => {
    expect(tiempoEstimadoMs(20, null)).toBe(300_000);
    expect(tiempoEstimadoMs(20, 8_000)).toBe(160_000);
  });
});

const r = (id: string, en: string, extra: Partial<Repaso> = {}): Repaso => ({
  id,
  tarjetaId: 't',
  calificacion: 3,
  repasadaEn: new Date(en),
  duracionMs: 5000,
  recibidoEn: new Date(en),
  anuladoEn: null,
  ...extra,
});

describe('historial vigente', () => {
  it('ordena por fecha y desempata por id', () => {
    const h = historialVigente([
      r('b', '2026-12-23T10:00:00Z'),
      r('c', '2026-12-22T10:00:00Z'),
      r('a', '2026-12-23T10:00:00Z'),
    ]);
    expect(h.map((x) => x.id)).toEqual(['c', 'a', 'b']);
  });

  it('quita repetidos, anulados y lo anterior a un reinicio', () => {
    const h = historialVigente(
      [
        r('a', '2026-12-20T10:00:00Z'),
        r('b', '2026-12-22T10:00:00Z'),
        r('b', '2026-12-22T10:00:00Z'),
        r('c', '2026-12-23T10:00:00Z', { anuladoEn: new Date() }),
      ],
      new Date('2026-12-21T00:00:00Z'),
    );
    expect(h.map((x) => x.id)).toEqual(['b']);
  });

  it('acota la duración y corrige una hora adelantada', () => {
    expect(duracionAcotada(90_000)).toBe(60_000);
    expect(duracionAcotada(-5)).toBe(0);
    expect(duracionAcotada(Number.NaN)).toBe(0);
    const recibido = new Date('2026-12-23T15:00:00Z');
    expect(horaConfiable(new Date('2026-12-23T15:04:00Z'), recibido).corregida).toBe(false);
    expect(horaConfiable(new Date('2026-12-23T15:06:00Z'), recibido)).toEqual({
      en: recibido,
      corregida: true,
    });
  });
});

describe('textos', () => {
  it('intervalos cortos', () => {
    const desde = new Date('2026-12-23T15:00:00Z');
    const mas = (ms: number) => intervaloCorto(desde, new Date(desde.getTime() + ms));
    expect(mas(60_000)).toBe('1 min');
    expect(mas(10 * 60_000)).toBe('10 min');
    expect(mas(14 * 3_600_000)).toBe('14 h');
    expect(mas(4 * 86_400_000)).toBe('4 d');
    expect(mas(21 * 86_400_000)).toBe('3 sem');
    expect(mas(90 * 86_400_000)).toBe('3 mes');
    expect(mas(547 * 86_400_000)).toBe('1,5 a');
  });

  it('duración aproximada', () => {
    expect(duracionAproximada(20_000)).toBe('menos de 1 min');
    expect(duracionAproximada(7 * 60_000)).toBe('unos 7 min');
    expect(duracionAproximada(70 * 60_000)).toBe('unas 1 h 10 min');
  });

  it('valida los ajustes', () => {
    expect(validarAjustes(AJUSTES_POR_DEFECTO).ok).toBe(true);
    expect(validarAjustes({ ...AJUSTES_POR_DEFECTO, retencion: 0.97 }).ok).toBe(false);
    expect(validarAjustes({ ...AJUSTES_POR_DEFECTO, zonaHoraria: 'Marte/Base' }).ok).toBe(false);
    expect(validarAjustes({ ...AJUSTES_POR_DEFECTO, horaDeCambio: 24 }).ok).toBe(false);
  });
});
