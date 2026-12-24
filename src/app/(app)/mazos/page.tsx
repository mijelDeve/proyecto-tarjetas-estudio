import type { Metadata } from 'next';
import { BotonNuevoMazo, ListaDeArchivados, ListaDeMazos } from '@/modulos/mazos';
import { cargarMazos } from '../datos';

export const metadata: Metadata = { title: 'Mazos' };

export default async function Mazos() {
  const { vigentes, archivados } = await cargarMazos();
  const principales = vigentes.filter((m) => m.profundidad === 0);
  return (
    <div className="max-w-3xl">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-[21px] leading-[27px] font-semibold lg:text-2xl">Mazos</h1>
        <BotonNuevoMazo variante="principal" />
      </div>
      {principales.length === 0 ? (
        <p className="text-secundario">Aún no tienes mazos. Crea uno para empezar.</p>
      ) : (
        <ListaDeMazos mazos={principales} />
      )}
      <ListaDeArchivados archivados={archivados} />
    </div>
  );
}
