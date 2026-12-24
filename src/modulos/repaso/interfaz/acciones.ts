'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { mazos, repaso } from '@/composicion/contenedor';
import { vistaDeMazos } from '@/modulos/mazos';
import type { RespuestaDeAccion } from '@/compartido/interfaz/ejecutar';
import { CALIFICACIONES, DURACION_MAXIMA_MS } from '../dominio/repaso';
import { serializarSituacion, type SituacionEnVista } from './vista';

const id = z.uuid();
const datosInvalidos = { ok: false, mensaje: 'Los datos no son válidos.' } as const;
const actualizar = () => revalidatePath('/', 'layout');

const esquemaDeCalificacion = z.object({
  id,
  tarjetaId: id,
  calificacion: z.union(CALIFICACIONES.map((c) => z.literal(c))),
  repasadaEn: z.iso.datetime({ offset: true }),
  // El dominio acota a 60 s; aquí solo se descartan valores absurdos
  duracionMs: z
    .number()
    .int()
    .min(0)
    .max(DURACION_MAXIMA_MS * 1000),
});

export async function calificarAccion(
  datos: z.input<typeof esquemaDeCalificacion>,
): Promise<RespuestaDeAccion<SituacionEnVista>> {
  const e = esquemaDeCalificacion.safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await repaso.calificarTarjeta({ ...e.data, repasadaEn: new Date(e.data.repasadaEn) });
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  return { ok: true, valor: serializarSituacion(r.valor) };
}

export async function deshacerAccion(datos: {
  repasoId: string;
  tarjetaId: string;
}): Promise<RespuestaDeAccion<SituacionEnVista>> {
  const e = z.object({ repasoId: id, tarjetaId: id }).safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await repaso.deshacerRepaso(e.data);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  return { ok: true, valor: serializarSituacion(r.valor) };
}

/** Los mazos vigentes (sin archivados): estudiar todo es estudiar estos. */
async function idsDeMazosVigentes(): Promise<string[]> {
  return vistaDeMazos(await mazos.listarMazos(), new Map()).vigentes.map((m) => m.id);
}

/** Para la pantalla final: cuántas tarjetas tocan mañana y cuánto tiempo llevarán. */
export async function cuandoVolverAccion(): Promise<{ tarjetas: number; estimadoMs: number }> {
  const ids = await idsDeMazosVigentes();
  const { manana } = await repaso.resumenDeHoy(ids, []);
  return manana;
}

/** Al salir de la sesión: Hoy y los mazos muestran los pendientes al día. */
export async function terminarSesionAccion(): Promise<void> {
  actualizar();
}

export async function reiniciarAvanceAccion(
  contenidoId: string,
): Promise<RespuestaDeAccion<{ tarjetas: number }>> {
  if (!id.safeParse(contenidoId).success) return datosInvalidos;
  const r = await repaso.reiniciarAvance(contenidoId);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return r;
}

export async function cambiarNuevasConAtrasoAccion(
  permitir: boolean,
): Promise<RespuestaDeAccion<null>> {
  if (typeof permitir !== 'boolean') return datosInvalidos;
  await repaso.cambiarNuevasConAtraso(permitir);
  actualizar();
  return { ok: true, valor: null };
}

const esquemaDeAjustes = z.object({
  limiteNuevas: z.number().int(),
  limiteRepasos: z.number().int(),
  retencion: z.number(),
  horaDeCambio: z.number().int(),
  zonaHoraria: z.string().max(64),
  nuevasConAtraso: z.boolean(),
});

export async function guardarAjustesAccion(
  datos: z.input<typeof esquemaDeAjustes>,
): Promise<{ ok: true; valor: null } | { ok: false; mensaje: string; campo?: string }> {
  const e = esquemaDeAjustes.safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await repaso.guardarAjustes(e.data);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje, campo: r.error.campo };
  actualizar();
  return { ok: true, valor: null };
}
