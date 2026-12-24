import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { calificarTarjeta } from '../aplicacion/calificar-tarjeta';
import type { DependenciasDeRepaso } from '../aplicacion/dependencias';
import { deshacerRepaso, reiniciarAvance } from '../aplicacion/deshacer-repaso';
import { reproducir } from '../aplicacion/recalcular';
import { sesionDelDia } from '../aplicacion/sesion';
import { armarSesion, siguienteTarjeta, type Candidata } from '../dominio/armar-sesion';
import type { Calificacion } from '../dominio/repaso';
import { programadorFsrs } from './programador-fsrs';
import { RepositorioDeRepasosEnMemoria } from './repositorio-en-memoria';

function preparar() {
  const repo = new RepositorioDeRepasosEnMemoria();
  const reloj = new RelojFijo();
  const deps: DependenciasDeRepaso = { repasos: repo, programador: programadorFsrs, reloj };
  repo.agregarTarjeta({ tarjetaId: 't1', contenidoId: 'c1', mazoId: 'm', creadaEn: new Date(0) });
  return { repo, reloj, deps };
}

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

const PLAN: ReadonlyArray<[string, Calificacion]> = [
  ['2026-12-01T15:00:00Z', 3],
  ['2026-12-01T15:10:00Z', 3],
  ['2026-12-04T15:00:00Z', 1],
  ['2026-12-04T15:10:00Z', 3],
  ['2026-12-10T15:00:00Z', 4],
  ['2026-12-20T15:00:00Z', 2],
];

async function calificarEnOrden(deps: DependenciasDeRepaso, reloj: RelojFijo, orden: number[]) {
  for (const i of orden) {
    const [en, calificacion] = PLAN[i]!;
    reloj.fijar('2026-12-23T15:00:00Z');
    const r = await calificarTarjeta(deps, {
      id: id(i),
      tarjetaId: 't1',
      calificacion,
      repasadaEn: new Date(en),
      duracionMs: 4000,
    });
    expect(r.ok).toBe(true);
  }
}

describe('historial y estado de memoria', () => {
  it('recalcular desde el historial da el mismo estado que el guardado', async () => {
    const { repo, reloj, deps } = preparar();
    await calificarEnOrden(deps, reloj, [0, 1, 2, 3, 4, 5]);
    const guardado = await repo.estado('t1');
    const reproducido = await reproducir(repo, await programadorFsrs(0.9), 't1');
    expect(reproducido).toEqual(guardado);
    expect(guardado?.repeticiones).toBe(6);
    expect(guardado?.fallos).toBe(1);
  });

  it('repasos desordenados llegan al mismo estado', async () => {
    const enOrden = preparar();
    await calificarEnOrden(enOrden.deps, enOrden.reloj, [0, 1, 2, 3, 4, 5]);
    const desordenado = preparar();
    await calificarEnOrden(desordenado.deps, desordenado.reloj, [4, 0, 5, 2, 1, 3]);
    expect(await desordenado.repo.estado('t1')).toEqual(await enOrden.repo.estado('t1'));
  });

  it('un repaso repetido no se duplica', async () => {
    const { repo, reloj, deps } = preparar();
    await calificarEnOrden(deps, reloj, [0, 1, 1, 0, 1]);
    expect(repo.repasos.size).toBe(2);
    expect((await repo.estado('t1'))?.repeticiones).toBe(2);
  });

  it('deshacer anula sin borrar, y la anulación puede llegar antes que su repaso', async () => {
    const base = preparar();
    await calificarEnOrden(base.deps, base.reloj, [0, 1]);

    const { repo, reloj, deps } = preparar();
    await deshacerRepaso(deps, { repasoId: id(2), tarjetaId: 't1' }); // aún no llegó
    await calificarEnOrden(deps, reloj, [0, 1, 2]);
    expect(repo.repasos.size).toBe(3);
    expect(await repo.estado('t1')).toEqual(await base.repo.estado('t1'));

    await deshacerRepaso(deps, { repasoId: id(1), tarjetaId: 't1' });
    await deshacerRepaso(deps, { repasoId: id(0), tarjetaId: 't1' });
    expect(await repo.estado('t1')).toBeNull(); // vuelve a ser nueva
    expect(repo.repasos.size).toBe(3);
  });

  it('una hora adelantada usa la de recepción y lo registra', async () => {
    const { repo, deps } = preparar();
    const r = await calificarTarjeta(deps, {
      id: id(9),
      tarjetaId: 't1',
      calificacion: 3,
      repasadaEn: new Date('2026-12-23T16:00:00Z'),
      duracionMs: 120_000,
    });
    expect(r.ok && r.valor.horaCorregida).toBe(true);
    const guardado = repo.repasos.get(id(9))!;
    expect(guardado.repasadaEn.toISOString()).toBe('2026-12-23T15:00:00.000Z');
    expect(guardado.duracionMs).toBe(60_000);
  });

  it('reiniciar avance conserva el historial y deja la tarjeta como nueva', async () => {
    const { repo, reloj, deps } = preparar();
    await calificarEnOrden(deps, reloj, [0, 1, 2]);
    const r = await reiniciarAvance(deps, 'c1');
    expect(r.ok && r.valor.tarjetas).toBe(1);
    expect(await repo.estado('t1')).toBeNull();
    expect(repo.repasos.size).toBe(3);
  });

  it('cada botón muestra cuándo volvería, sin variación aleatoria', async () => {
    const p = await programadorFsrs(0.9);
    const en = new Date('2026-12-23T15:00:00Z');
    const a = p.previsualizar(null, 't', en);
    const b = p.previsualizar(null, 't', en);
    expect(a).toEqual(b);
    expect(a[1].getTime()).toBeLessThan(a[3].getTime());
    expect(a[3].getTime()).toBeLessThan(a[4].getTime());
  });

  it('la sesión del día descuenta lo hecho y no repite contenido', async () => {
    const { repo, deps } = preparar();
    repo.agregarTarjeta({ tarjetaId: 't2', contenidoId: 'c1', mazoId: 'm', creadaEn: new Date(1) });
    repo.agregarTarjeta({ tarjetaId: 't3', contenidoId: 'c3', mazoId: 'm', creadaEn: new Date(2) });
    const antes = await sesionDelDia(deps, ['m']);
    expect(antes.cola.map((t) => t.tarjetaId)).toEqual(['t1', 't3']);
    expect(antes.resumen.estimadoMs).toBe(2 * 15_000);

    await calificarTarjeta(deps, {
      id: id(1),
      tarjetaId: 't1',
      calificacion: 1,
      repasadaEn: new Date('2026-12-23T15:00:00Z'),
      duracionMs: 4000,
    });
    const despues = await sesionDelDia(deps, ['m']);
    // La fallada vuelve más tarde; su hermana t2 no aparece hoy
    expect(despues.cola.map((t) => t.tarjetaId)).toEqual(['t3']);
    expect(despues.masTarde.map((t) => t.tarjetaId)).toEqual(['t1']);
  });
});

describe('rendimiento', () => {
  it('10 000 tarjetas y 100 000 repasos: siguiente tarjeta en menos de 100 ms', async () => {
    const p = await programadorFsrs(0.9);
    const ahora = new Date('2026-12-23T15:00:00Z');
    const candidatas: Candidata[] = [];
    // 100 000 repasos: 10 por tarjeta, reproducidos para obtener estados reales
    for (let i = 0; i < 10_000; i++) {
      let estado = null;
      let en = new Date('2026-06-01T15:00:00Z').getTime() + (i % 500) * 3_600_000;
      for (let k = 0; k < 10; k++) {
        estado = p.calificar(
          estado,
          `t${i}`,
          ((i + k) % 7 === 0 ? 1 : 3) as Calificacion,
          new Date(en),
        );
        en = Math.max(en + 60_000, estado.proximoRepasoEn.getTime());
      }
      candidatas.push({
        tarjetaId: `t${i}`,
        contenidoId: `c${i}`,
        fase: estado!.fase,
        proximoRepasoEn: estado!.proximoRepasoEn,
        recuperabilidad: estado!.fase === 'repaso' ? p.recuperabilidad(estado!, ahora) : null,
        orden: i,
      });
    }
    const inicio = performance.now();
    const sesion = armarSesion(
      candidatas,
      { ahora, finDelDia: new Date('2026-12-24T09:00:00Z') },
      { nuevas: 10, repasos: 100, nuevasConAtraso: false },
    );
    const siguiente = siguienteTarjeta(sesion.cola, sesion.masTarde, ahora);
    const ms = performance.now() - inicio;
    expect(siguiente).not.toBeNull();
    expect(ms).toBeLessThan(100);

    // Calificar y recalcular una tarjeta con su historial completo también es inmediato
    const inicioCalificar = performance.now();
    let estado = null;
    for (let k = 0; k < 10; k++)
      estado = p.calificar(estado, 'x', 3, new Date(ahora.getTime() + k * 86_400_000));
    expect(performance.now() - inicioCalificar).toBeLessThan(100);
  }, 60_000);
});
