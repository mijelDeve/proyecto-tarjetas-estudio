import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { repaso } from '@/composicion/contenedor';
import { idsConSubmazos } from '@/modulos/mazos';
import { SesionDeEstudio, serializarTarjeta } from '@/modulos/repaso';
import { cargarMazos } from '../(app)/datos';

export const metadata: Metadata = { title: 'Estudiar' };

/**
 * Estudiar: fuera del grupo con navegación, sin menús ni distracciones. `?mazo=` estudia ese mazo
 * con sus submazos; sin él, todos los mazos vigentes.
 */
export default async function Estudiar({
  searchParams,
}: {
  searchParams: Promise<{ mazo?: string }>;
}) {
  const { mazo } = await searchParams;
  const { vigentes } = await cargarMazos();
  let ids = vigentes.map((m) => m.id);
  let titulo = 'Todos los mazos';
  let volverA = '/';
  if (mazo !== undefined) {
    const elegido = z.uuid().safeParse(mazo).success && vigentes.find((m) => m.id === mazo);
    if (!elegido) notFound();
    ids = idsConSubmazos(vigentes, elegido.id);
    titulo = elegido.nombre;
    volverA = `/mazos/${elegido.id}`;
  }

  const [sesion, ajustes] = await Promise.all([repaso.sesionDelDia(ids), repaso.leerAjustes()]);
  return (
    <SesionDeEstudio
      inicial={sesion.cola.map(serializarTarjeta)}
      masTardeInicial={sesion.masTarde.map(serializarTarjeta)}
      finDelDia={sesion.finDelDia.toISOString()}
      titulo={titulo}
      volverA={volverA}
      zonaHoraria={ajustes.zonaHoraria}
    />
  );
}
