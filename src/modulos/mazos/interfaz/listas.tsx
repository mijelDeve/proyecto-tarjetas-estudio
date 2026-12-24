'use client';

import { ChevronRightIcon, PlusIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton, type PropsDeBoton } from '@/compartido/interfaz/boton';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { cn } from '@/compartido/interfaz/utilidades';
import { crearMazoAccion, restaurarMazoAccion } from './acciones';
import { DialogoDeNombre } from './dialogos';
import { rutaCorta, type MazoEnVista } from './vista';

const tarjetasEnTexto = (n: number) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);

export function BotonNuevoMazo({
  mazoPadreId = null,
  children = 'Nuevo mazo',
  ...props
}: { mazoPadreId?: string | null } & Omit<PropsDeBoton, 'onClick'>) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  return (
    <>
      <Boton {...props} onClick={() => setAbierto(true)}>
        <PlusIcon />
        {children}
      </Boton>
      <DialogoDeNombre
        abierto={abierto}
        alCambiar={setAbierto}
        titulo="Nuevo mazo"
        textoDelBoton="Crear"
        accion={async (nombre) => {
          const r = await crearMazoAccion({ nombre, mazoPadreId });
          if (r.ok) router.push(`/mazos/${r.valor.id}`);
          return r;
        }}
      />
    </>
  );
}

/** Filas de mazos (sin tarjetas dentro de tarjetas): nombre, submazos y tarjetas activas. */
export function ListaDeMazos({ mazos }: { mazos: readonly MazoEnVista[] }) {
  return (
    <ul className="border-borde border-t">
      {mazos.map((m) => (
        <li key={m.id} className="border-borde border-b">
          <Link
            href={`/mazos/${m.id}`}
            className="[@media(hover:hover)]:hover:bg-hundida rounded-control -mx-2 flex min-h-13 items-center gap-3 px-2 lg:min-h-11"
          >
            <span className="min-w-0 flex-1 truncate">{m.nombre}</span>
            <span className="text-secundario cifras shrink-0 text-[13px]">
              {m.submazos > 0 && `${m.submazos} ${m.submazos === 1 ? 'submazo' : 'submazos'} · `}
              {tarjetasEnTexto(m.activas)}
            </span>
            <ChevronRightIcon className="text-tenue size-4 shrink-0" aria-hidden />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/** El árbol completo, a la izquierda en escritorio (docs/diseno.md: índice al lado del contenido). */
export function ArbolLateral({ vigentes }: { vigentes: readonly MazoEnVista[] }) {
  const ruta = usePathname();
  return (
    <nav aria-label="Mazos" className="text-[15px]">
      <Link
        href="/mazos"
        aria-current={ruta === '/mazos' ? 'page' : undefined}
        className="rounded-control text-secundario aria-[current=page]:bg-acento-suave aria-[current=page]:text-texto [@media(hover:hover)]:hover:bg-hundida flex min-h-9 items-center px-3 font-semibold"
      >
        Todos los mazos
      </Link>
      <ul className="mt-1">
        {vigentes.map((m) => (
          <li key={m.id}>
            <Link
              href={`/mazos/${m.id}`}
              aria-current={ruta === `/mazos/${m.id}` ? 'page' : undefined}
              style={{ paddingLeft: `${12 + m.profundidad * 16}px` }}
              className="rounded-control aria-[current=page]:bg-acento-suave [@media(hover:hover)]:hover:bg-hundida flex min-h-9 items-center gap-2 pr-3"
            >
              <span className="min-w-0 flex-1 truncate">{m.nombre}</span>
              <span className="text-tenue cifras text-[13px]">{m.activas || ''}</span>
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Mazos archivados, con «Restaurar». */
export function ListaDeArchivados({ archivados }: { archivados: readonly MazoEnVista[] }) {
  if (archivados.length === 0) return null;
  return (
    <section aria-labelledby="archivados" className="mt-10">
      <h2 id="archivados" className="text-secundario mb-2 text-[15px] font-semibold">
        Archivados
      </h2>
      <ul className="border-borde border-t">
        {archivados.map((m) => (
          <li key={m.id} className="border-borde flex min-h-13 items-center gap-3 border-b">
            <span className={cn('min-w-0 flex-1 truncate', 'text-secundario')}>
              {m.ruta.length > 0 && <span className="text-tenue">{rutaCorta(m.ruta)} › </span>}
              {m.nombre}
            </span>
            <Boton
              onClick={async () => {
                const r = await ejecutar(() => restaurarMazoAccion(m.id));
                if (!r) return;
                toast.success(
                  r.valor.aLaRaiz
                    ? `«${m.nombre}» volvió al nivel principal: su mazo sigue archivado`
                    : `«${m.nombre}» está de vuelta`,
                );
              }}
            >
              Restaurar
            </Boton>
          </li>
        ))}
      </ul>
    </section>
  );
}
