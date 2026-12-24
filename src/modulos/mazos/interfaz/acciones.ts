'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { mazos } from '@/composicion/contenedor';
import type { RespuestaDeAccion } from '@/compartido/interfaz/ejecutar';

const id = z.uuid();
const nombre = z.string().max(400);
const datosInvalidos = { ok: false, mensaje: 'Los datos no son válidos.' } as const;

/** Mazos aparece en la navegación, Hoy y los formularios: se actualiza todo. */
const actualizar = () => revalidatePath('/', 'layout');

type Respuesta<T = null> = RespuestaDeAccion<T>;

export async function crearMazoAccion(datos: {
  nombre: string;
  mazoPadreId: string | null;
}): Promise<Respuesta<{ id: string }>> {
  const e = z.object({ nombre, mazoPadreId: id.nullable() }).safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await mazos.crearMazo(e.data);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: { id: r.valor.id } };
}

export async function renombrarMazoAccion(datos: {
  id: string;
  nombre: string;
}): Promise<Respuesta> {
  const e = z.object({ id, nombre }).safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await mazos.renombrarMazo(e.data.id, e.data.nombre);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: null };
}

export async function moverMazoAccion(datos: {
  id: string;
  mazoPadreId: string | null;
}): Promise<Respuesta> {
  const e = z.object({ id, mazoPadreId: id.nullable() }).safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await mazos.moverMazo(e.data.id, e.data.mazoPadreId);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: null };
}

export async function reordenarMazoAccion(datos: {
  id: string;
  direccion: 'arriba' | 'abajo';
}): Promise<Respuesta> {
  const e = z.object({ id, direccion: z.enum(['arriba', 'abajo']) }).safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await mazos.reordenarMazo(e.data.id, e.data.direccion);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: null };
}

export async function archivarMazoAccion(mazoId: string): Promise<Respuesta> {
  const e = id.safeParse(mazoId);
  if (!e.success) return datosInvalidos;
  const r = await mazos.archivarMazo(e.data);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: null };
}

export async function restaurarMazoAccion(
  mazoId: string,
): Promise<Respuesta<{ aLaRaiz: boolean }>> {
  const e = id.safeParse(mazoId);
  if (!e.success) return datosInvalidos;
  const r = await mazos.restaurarMazo(e.data);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: { aLaRaiz: r.valor.aLaRaiz } };
}
