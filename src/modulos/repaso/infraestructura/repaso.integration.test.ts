import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { mazos, repaso, tarjetas } from '@/composicion/contenedor';
import { tablaDeTarjetas } from '@/modulos/tarjetas';
import { AJUSTES_POR_DEFECTO } from '../dominio/ajustes';
import { estadosDeMemoria, repasos } from './repaso.esquema';

afterAll(() => cerrarBaseDeDatos());
beforeEach(() => limpiarBaseDeDatos());

const id = (n: number) => `00000000-0000-7000-8000-${String(n).padStart(12, '0')}`;

async function preparar() {
  const mazo = await mazos.crearMazo({ nombre: 'Inglés', mazoPadreId: null });
  if (!mazo.ok) throw new Error(mazo.error.mensaje);
  const sub = await mazos.crearMazo({ nombre: 'Verbos', mazoPadreId: mazo.valor.id });
  if (!sub.ok) throw new Error(sub.error.mensaje);
  const creado = await tarjetas.crearContenido({
    mazoId: sub.valor.id,
    tipo: 'ida_y_vuelta',
    frente: 'correr',
    reverso: 'run',
  });
  if (!creado.ok) throw new Error(creado.error.mensaje);
  const filas = await baseDeDatos()
    .select()
    .from(tablaDeTarjetas)
    .where(eq(tablaDeTarjetas.contenidoId, creado.valor.id));
  const ida = filas.find((f) => f.variante === 'ida')!.id;
  return { mazoId: mazo.valor.id, subId: sub.valor.id, contenidoId: creado.valor.id, ida };
}

const calificar = (n: number, tarjetaId: string, calificacion: 1 | 2 | 3 | 4, en = new Date()) =>
  repaso.calificarTarjeta({ id: id(n), tarjetaId, calificacion, repasadaEn: en, duracionMs: 5000 });

describe('repaso con la base de datos', () => {
  it('ajustes: una sola fila, con valores por defecto', async () => {
    expect(await repaso.leerAjustes()).toEqual(AJUSTES_POR_DEFECTO);
    await repaso.guardarAjustes({ ...AJUSTES_POR_DEFECTO, limiteNuevas: 25, retencion: 0.85 });
    await repaso.guardarAjustes({ ...AJUSTES_POR_DEFECTO, limiteNuevas: 30, retencion: 0.85 });
    expect(await repaso.leerAjustes()).toMatchObject({ limiteNuevas: 30, retencion: 0.85 });
    const r = await repaso.guardarAjustes({ ...AJUSTES_POR_DEFECTO, retencion: 0.99 });
    expect(r.ok).toBe(false);
  });

  it('estudiar un mazo incluye sus submazos; las hermanas no salen el mismo día', async () => {
    const { mazoId, ida } = await preparar();
    const sesion = await repaso.sesionDelDia([mazoId, (await mazos.listarMazos())[1]!.id]);
    expect(sesion.cola).toHaveLength(1);
    expect(sesion.cola[0]).toMatchObject({ frente: 'correr', reverso: 'run' });

    const r = await calificar(1, ida, 3);
    expect(r.ok).toBe(true);
    const despues = await repaso.sesionDelDia([mazoId, (await mazos.listarMazos())[1]!.id]);
    expect(despues.cola).toHaveLength(0); // la vuelta espera a mañana
  });

  it('calificar es idempotente y el estado se reconstruye desde los repasos', async () => {
    const { ida } = await preparar();
    await calificar(1, ida, 3, new Date(Date.now() - 2 * 86_400_000));
    await calificar(2, ida, 1, new Date(Date.now() - 86_400_000));
    await calificar(2, ida, 1, new Date(Date.now() - 86_400_000)); // reenvío
    expect(await baseDeDatos().select().from(repasos)).toHaveLength(2);
    const [antes] = await baseDeDatos().select().from(estadosDeMemoria);
    expect(antes).toMatchObject({ repeticiones: 2, fallos: 1 });

    // Borrar el estado derivado y recalcular da lo mismo
    await baseDeDatos().delete(estadosDeMemoria);
    await calificar(2, ida, 1, new Date(Date.now() - 86_400_000));
    const [reconstruido] = await baseDeDatos().select().from(estadosDeMemoria);
    expect(reconstruido).toEqual(antes);
  });

  it('deshacer anula sin borrar y vuelve a dejar la tarjeta como estaba', async () => {
    const { ida } = await preparar();
    await calificar(1, ida, 3);
    const d = await repaso.deshacerRepaso({ repasoId: id(1), tarjetaId: ida });
    expect(d.ok && d.valor.fase).toBe('nueva');
    expect(await baseDeDatos().select().from(repasos)).toHaveLength(1);
    expect(await baseDeDatos().select().from(estadosDeMemoria)).toHaveLength(0);
  });

  it('con repasos no se cambia el tipo; reiniciar avance deja las tarjetas nuevas', async () => {
    const { contenidoId, subId, ida } = await preparar();
    await calificar(1, ida, 3);
    const editar = await tarjetas.editarContenido(contenidoId, {
      mazoId: subId,
      tipo: 'pregunta',
      frente: 'correr',
      reverso: 'run',
    });
    expect(editar.ok).toBe(false);

    const r = await repaso.reiniciarAvance(contenidoId);
    expect(r.ok && r.valor.tarjetas).toBe(2);
    expect(await baseDeDatos().select().from(estadosDeMemoria)).toHaveLength(0);
    expect(await baseDeDatos().select().from(repasos)).toHaveLength(1);
  });

  it('una tarjeta que no existe no se califica', async () => {
    await preparar();
    const r = await calificar(1, id(999), 3);
    expect(r.ok).toBe(false);
  });
});
