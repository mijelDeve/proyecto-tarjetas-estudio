import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Boton } from '@/compartido/interfaz/boton';
import { tarjetas } from '@/composicion/contenedor';
import { AccionesDeMazo, idsConSubmazos, ListaDeMazos } from '@/modulos/mazos';
import { ListaDeContenidos } from '@/modulos/tarjetas';
import { cargarMazos } from '../../datos';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const { vigentes } = await cargarMazos();
  return { title: vigentes.find((m) => m.id === id)?.nombre ?? 'Mazo' };
}

export default async function MazoAbierto({ params }: Props) {
  const { id } = await params;
  const { vigentes } = await cargarMazos();
  const mazo = vigentes.find((m) => m.id === id);
  if (!mazo) notFound();

  const hermanos = vigentes.filter((m) => m.mazoPadreId === mazo.mazoPadreId);
  const submazos = vigentes.filter((m) => m.mazoPadreId === mazo.id);
  const incluidos = idsConSubmazos(vigentes, mazo.id);
  const nombres = new Map(vigentes.map((m) => [m.id, m.nombre]));
  const contenidos = (await tarjetas.contenidosDeMazos(incluidos)).map((c) => ({
    id: c.id,
    tipo: c.tipo,
    frente: c.frente,
    reverso: c.reverso,
    activas: c.activas,
    pausadas: c.pausadas,
    submazo: c.mazoId === mazo.id ? null : (nombres.get(c.mazoId) ?? null),
  }));
  const ancestrosVisibles = mazo.ruta.map((nombre, i) => ({ nombre, id: mazo.rutaIds[i] }));

  return (
    <div className="max-w-3xl">
      <nav aria-label="Ruta" className="text-secundario mb-1 flex flex-wrap gap-x-1 text-[14px]">
        <Link href="/mazos" className="underline-offset-2 hover:underline">
          Mazos
        </Link>
        {ancestrosVisibles.map((a, i) => (
          <span key={i}>
            {' › '}
            {a.id ? (
              <Link href={`/mazos/${a.id}`} className="underline-offset-2 hover:underline">
                {a.nombre}
              </Link>
            ) : (
              a.nombre
            )}
          </span>
        ))}
      </nav>
      <div className="flex items-start justify-between gap-2">
        <h1 className="min-w-0 text-[21px] leading-[27px] font-semibold lg:text-2xl">
          {mazo.nombre}
        </h1>
        <AccionesDeMazo
          mazo={mazo}
          vigentes={vigentes}
          esPrimero={hermanos[0]?.id === mazo.id}
          esUltimo={hermanos.at(-1)?.id === mazo.id}
        />
      </div>
      <p className="text-secundario cifras mt-1 text-[14px]">
        {mazo.activas === 1 ? '1 tarjeta activa' : `${mazo.activas} tarjetas activas`}
        {submazos.length > 0 && ', con sus submazos'}
      </p>

      <div className="mt-5 flex flex-wrap gap-2">
        {mazo.activas > 0 && (
          <Boton variante="principal" comoHijo>
            <Link href={`/estudiar?mazo=${mazo.id}`}>Estudiar</Link>
          </Boton>
        )}
        <Boton variante={mazo.activas > 0 ? 'secundario' : 'principal'} comoHijo>
          <Link href={`/crear?mazo=${mazo.id}`}>Crear tarjeta</Link>
        </Boton>
        <Boton comoHijo>
          <Link href={`/crear?mazo=${mazo.id}&modo=lista`}>Pegar o importar</Link>
        </Boton>
      </div>

      {submazos.length > 0 && (
        <section aria-labelledby="submazos" className="mt-8">
          <h2 id="submazos" className="mb-2 text-[15px] font-semibold">
            Submazos
          </h2>
          <ListaDeMazos mazos={submazos} />
        </section>
      )}

      <section aria-labelledby="tarjetas" className="mt-8">
        <h2 id="tarjetas" className="mb-2 text-[15px] font-semibold">
          Tarjetas
        </h2>
        {contenidos.length === 0 ? (
          <p className="text-secundario">Este mazo aún no tiene tarjetas.</p>
        ) : (
          <ListaDeContenidos contenidos={contenidos} />
        )}
      </section>
    </div>
  );
}
