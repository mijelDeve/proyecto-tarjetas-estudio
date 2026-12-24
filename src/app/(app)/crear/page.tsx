import type { Metadata } from 'next';
import Link from 'next/link';
import { FormularioDeContenido, ListaPegada, TIPOS, type Tipo } from '@/modulos/tarjetas';
import { cargarMazos } from '../datos';

export const metadata: Metadata = { title: 'Crear' };

type Props = { searchParams: Promise<{ mazo?: string; modo?: string; tipo?: string }> };

const pestana =
  'rounded-control flex min-h-11 items-center px-3.5 font-semibold text-secundario aria-[current=page]:bg-acento-suave aria-[current=page]:text-texto lg:min-h-9';

export default async function Crear({ searchParams }: Props) {
  const { mazo, modo, tipo } = await searchParams;
  const { vigentes } = await cargarMazos();
  const mazoInicial = vigentes.some((m) => m.id === mazo) ? mazo : null;
  const enLista = modo === 'lista';
  const consulta = mazoInicial ? `mazo=${mazoInicial}` : '';

  return (
    <div className="max-w-5xl">
      <h1 className="text-[21px] leading-[27px] font-semibold lg:text-2xl">Crear</h1>
      <nav aria-label="Forma de crear" className="mt-4 mb-6 flex gap-1">
        <Link
          href={`/crear?${consulta}`}
          aria-current={enLista ? undefined : 'page'}
          className={pestana}
        >
          Una tarjeta
        </Link>
        <Link
          href={`/crear?${consulta}${consulta ? '&' : ''}modo=lista`}
          aria-current={enLista ? 'page' : undefined}
          className={pestana}
        >
          Pegar o importar
        </Link>
      </nav>
      {vigentes.length === 0 ? (
        <p className="text-secundario">
          Primero crea un mazo en{' '}
          <Link href="/mazos" className="text-acento underline underline-offset-2">
            Mazos
          </Link>
          .
        </p>
      ) : enLista ? (
        <ListaPegada mazos={vigentes} mazoInicial={mazoInicial} />
      ) : (
        <FormularioDeContenido
          mazos={vigentes}
          mazoInicial={mazoInicial}
          tipoInicial={TIPOS.includes(tipo as Tipo) ? (tipo as Tipo) : undefined}
        />
      )}
    </div>
  );
}
