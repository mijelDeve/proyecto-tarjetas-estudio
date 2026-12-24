import type { Metadata } from 'next';
import { connection } from 'next/server';
import { repaso } from '@/composicion/contenedor';
import { FormularioDeAjustes } from '@/modulos/repaso';

export const metadata: Metadata = { title: 'Ajustes' };

/** Ajustes de repaso. Tema, importar y exportar llegan en sus etapas (TARJETAS.md §13). */
export default async function Ajustes() {
  await connection();
  const ajustes = await repaso.leerAjustes();
  return (
    <div className="max-w-xl">
      <h1 className="mb-6 text-[21px] leading-[27px] font-semibold lg:text-2xl">Ajustes</h1>
      <FormularioDeAjustes inicial={ajustes} />
    </div>
  );
}
