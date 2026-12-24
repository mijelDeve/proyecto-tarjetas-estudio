'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { tarjetas } from '@/composicion/contenedor';
import type { RespuestaDeAccion } from '@/compartido/interfaz/ejecutar';
import { LIMITE_DE_EXTRA, LIMITE_DE_LADO, TIPOS } from '../dominio/contenido';
import { LIMITE_DE_LINEAS } from '../dominio/lista-pegada';

const id = z.uuid();
const datosInvalidos = { ok: false, mensaje: 'Los datos no son válidos.' } as const;

/** Solo corta envíos absurdos: el dominio valida los límites y da el mensaje. */
const esquemaDeContenido = z.object({
  mazoId: id,
  tipo: z.enum(TIPOS),
  frente: z.string().max(LIMITE_DE_LADO * 2),
  reverso: z.string().max(LIMITE_DE_LADO * 2),
  notaExtra: z
    .string()
    .max(LIMITE_DE_EXTRA * 2)
    .nullable(),
});

export type DatosDelFormulario = z.input<typeof esquemaDeContenido>;

/** Error del dominio, con el campo al que se refiere para mostrarlo junto a él. */
export type RespuestaDeFormulario<T> =
  { ok: true; valor: T } | { ok: false; mensaje: string; campo?: string };

const actualizar = () => revalidatePath('/', 'layout');

const traducir = <T>(
  r: { ok: true; valor: T } | { ok: false; error: { mensaje: string; campo?: string } },
): RespuestaDeFormulario<T> =>
  r.ok ? r : { ok: false, mensaje: r.error.mensaje, campo: r.error.campo };

export async function crearContenidoAccion(
  datos: DatosDelFormulario,
): Promise<RespuestaDeFormulario<{ id: string; tarjetas: number }>> {
  const e = esquemaDeContenido.safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await tarjetas.crearContenido(e.data);
  if (r.ok) actualizar();
  return traducir(r);
}

export async function editarContenidoAccion(
  contenidoId: string,
  datos: DatosDelFormulario,
): Promise<RespuestaDeFormulario<{ creadas: number; retiradas: number; reactivadas: number }>> {
  const e = esquemaDeContenido.safeParse(datos);
  if (!id.safeParse(contenidoId).success || !e.success) return datosInvalidos;
  const r = await tarjetas.editarContenido(contenidoId, e.data);
  if (r.ok) actualizar();
  return traducir(r);
}

export async function duplicarContenidoAccion(
  contenidoId: string,
  datos: DatosDelFormulario,
): Promise<RespuestaDeFormulario<{ id: string; tarjetas: number }>> {
  const e = esquemaDeContenido.safeParse(datos);
  if (!id.safeParse(contenidoId).success || !e.success) return datosInvalidos;
  const r = await tarjetas.duplicarContenido(contenidoId, e.data);
  if (r.ok) actualizar();
  return traducir(r);
}

const esquemaDeLista = z.object({
  mazoId: id,
  tipo: z.enum(['pregunta', 'ida_y_vuelta']),
  pares: z
    .array(
      z.object({
        frente: z.string().max(LIMITE_DE_LADO * 2),
        reverso: z.string().max(LIMITE_DE_LADO * 2),
      }),
    )
    .max(LIMITE_DE_LINEAS),
});

export async function crearVariosAccion(
  datos: z.input<typeof esquemaDeLista>,
): Promise<RespuestaDeFormulario<{ contenidos: number; tarjetas: number }>> {
  const e = esquemaDeLista.safeParse(datos);
  if (!e.success) return datosInvalidos;
  const r = await tarjetas.crearVarios(e.data);
  if (r.ok) actualizar();
  return traducir(r);
}

export async function pausarContenidoAccion(
  contenidoId: string,
  pausar: boolean,
): Promise<RespuestaDeAccion<{ cambiadas: number }>> {
  if (!id.safeParse(contenidoId).success || typeof pausar !== 'boolean') return datosInvalidos;
  const r = await tarjetas.pausarContenido(contenidoId, pausar);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return r;
}

export async function eliminarContenidoAccion(
  contenidoId: string,
): Promise<RespuestaDeAccion<null>> {
  if (!id.safeParse(contenidoId).success) return datosInvalidos;
  const r = await tarjetas.eliminarContenido(contenidoId);
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return r;
}

/** Posibles duplicados mientras se escribe: solo informan. */
export async function parecidosAccion(
  frente: string,
  excluirId: string | null,
): Promise<Array<{ id: string; frente: string }>> {
  const e = z
    .object({ frente: z.string().max(LIMITE_DE_LADO * 2), excluirId: id.nullable() })
    .safeParse({ frente, excluirId });
  if (!e.success) return [];
  const encontrados = await tarjetas.buscarParecidos(e.data.frente, e.data.excluirId);
  return encontrados.map(({ id: encontrado, frente: texto }) => ({
    id: encontrado,
    frente: texto,
  }));
}
