'use client';

import { HouseIcon, LayersIcon, PlusIcon, SettingsIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const esActual = (ruta: string, href: string) =>
  href === '/' ? ruta === '/' : ruta === href || ruta.startsWith(`${href}/`);

const ENLACES = [
  { href: '/', texto: 'Hoy', Icono: HouseIcon },
  { href: '/mazos', texto: 'Mazos', Icono: LayersIcon },
  { href: '/crear', texto: 'Crear', Icono: PlusIcon },
] as const;

const enlaceLateral =
  'rounded-control text-texto aria-[current=page]:bg-acento-suave aria-[current=page]:font-semibold [@media(hover:hover)]:hover:bg-hundida flex min-h-10 items-center gap-2.5 px-3';
const enlaceInferior =
  'pulsable text-secundario aria-[current=page]:text-acento flex min-h-16 flex-col items-center justify-center gap-0.5 text-[12px] leading-[14px] font-semibold';

/**
 * Inferior en el celular y lateral en escritorio (docs/diseno.md, Estructura).
 * Se oculta al estudiar: la pantalla Estudiar vive fuera del grupo que la incluye.
 */
export function Navegacion() {
  const ruta = usePathname();
  // Editar una tarjeta cuenta como «Mazos»: es donde se llega a ella
  const actual = (href: string) =>
    esActual(ruta, href) || (href === '/mazos' && esActual(ruta, '/editar')) ? 'page' : undefined;

  return (
    <>
      <aside className="border-borde sticky top-0 hidden h-dvh w-60 shrink-0 flex-col border-r px-3 py-5 lg:flex">
        <p className="px-3 pb-4 text-[17px] font-semibold">Tarjetas</p>
        <nav aria-label="Principal" className="flex flex-col gap-0.5 text-[15px]">
          {ENLACES.map(({ href, texto, Icono }) => (
            <Link key={href} href={href} aria-current={actual(href)} className={enlaceLateral}>
              <Icono className="text-secundario size-[18px]" aria-hidden />
              {texto}
            </Link>
          ))}
        </nav>
        {/* En el celular, Ajustes se abre desde Hoy (docs/diseno.md, Estructura) */}
        <nav aria-label="Secundaria" className="mt-auto flex flex-col gap-0.5 text-[15px]">
          <Link href="/ajustes" aria-current={actual('/ajustes')} className={enlaceLateral}>
            <SettingsIcon className="text-secundario size-[18px]" aria-hidden />
            Ajustes
          </Link>
        </nav>
      </aside>

      <nav
        aria-label="Principal"
        className="border-borde bg-superficie fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {ENLACES.map(({ href, texto, Icono }) => (
          <Link key={href} href={href} aria-current={actual(href)} className={enlaceInferior}>
            <Icono className="size-5" aria-hidden />
            {texto}
          </Link>
        ))}
      </nav>
    </>
  );
}
