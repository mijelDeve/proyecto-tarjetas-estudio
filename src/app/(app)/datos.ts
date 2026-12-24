import 'server-only';
import { connection } from 'next/server';
import { mazos, tarjetas } from '@/composicion/contenedor';
import { vistaDeMazos } from '@/modulos/mazos';

/** Los mazos con sus tarjetas activas. Siempre al momento: no se generan al compilar. */
export async function cargarMazos() {
  await connection();
  const [todos, activas] = await Promise.all([mazos.listarMazos(), tarjetas.activasPorMazo()]);
  return vistaDeMazos(todos, activas);
}
