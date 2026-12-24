'use client';

import { MoreHorizontalIcon, PauseIcon, PencilIcon, PlayIcon, Trash2Icon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import {
  ContenidoDeMenu,
  DisparadorDeMenu,
  Menu,
  OpcionDeMenu,
  SeparadorDeMenu,
} from '@/compartido/interfaz/menu';
import { NOMBRE_DEL_TIPO, textoPlano, type Tipo } from '../dominio/contenido';
import { eliminarContenidoAccion, pausarContenidoAccion } from './acciones';

export interface ContenidoEnLista {
  readonly id: string;
  readonly tipo: Tipo;
  readonly frente: string;
  readonly reverso: string;
  readonly activas: number;
  readonly pausadas: number;
  /** Nombre del submazo, si el contenido no es del mazo abierto. */
  readonly submazo: string | null;
}

/** Contenidos de un mazo: filas con su frente, tipo, estado y acciones. */
export function ListaDeContenidos({ contenidos }: { contenidos: readonly ContenidoEnLista[] }) {
  const [porEliminar, setPorEliminar] = useState<ContenidoEnLista | null>(null);

  return (
    <>
      <ul className="border-borde border-t">
        {contenidos.map((c) => {
          const enPausa = c.activas === 0 && c.pausadas > 0;
          const tarjetas = c.activas + c.pausadas;
          return (
            <li key={c.id} className="border-borde flex items-start gap-2 border-b py-3">
              <Link href={`/editar/${c.id}`} className="rounded-control min-w-0 flex-1">
                <span className="line-clamp-2">{textoPlano(c.frente) || '—'}</span>
                {c.tipo !== 'completar' && (
                  <span className="text-secundario mt-0.5 line-clamp-1 text-[14px]">
                    {textoPlano(c.reverso)}
                  </span>
                )}
                <span className="text-tenue cifras mt-1 block text-[13px]">
                  {c.submazo && `${c.submazo} · `}
                  {NOMBRE_DEL_TIPO[c.tipo]} ·{' '}
                  {tarjetas === 1 ? '1 tarjeta' : `${tarjetas} tarjetas`}
                  {enPausa && <span className="text-aviso"> · En pausa</span>}
                </span>
              </Link>
              <Menu>
                <DisparadorDeMenu asChild>
                  <Boton
                    tamano="icono"
                    variante="fantasma"
                    aria-label={`Acciones de «${textoPlano(c.frente).slice(0, 40)}»`}
                  >
                    <MoreHorizontalIcon />
                  </Boton>
                </DisparadorDeMenu>
                <ContenidoDeMenu>
                  <OpcionDeMenu asChild>
                    <Link href={`/editar/${c.id}`}>
                      <PencilIcon /> Editar
                    </Link>
                  </OpcionDeMenu>
                  <OpcionDeMenu
                    onSelect={async () => {
                      const r = await ejecutar(() => pausarContenidoAccion(c.id, !enPausa));
                      if (r)
                        toast.success(enPausa ? 'Reanudada' : 'En pausa: no aparecerá al estudiar');
                    }}
                  >
                    {enPausa ? (
                      <>
                        <PlayIcon /> Reanudar
                      </>
                    ) : (
                      <>
                        <PauseIcon /> Pausar
                      </>
                    )}
                  </OpcionDeMenu>
                  <SeparadorDeMenu />
                  <OpcionDeMenu peligro onSelect={() => setPorEliminar(c)}>
                    <Trash2Icon /> Eliminar
                  </OpcionDeMenu>
                </ContenidoDeMenu>
              </Menu>
            </li>
          );
        })}
      </ul>

      <Dialogo
        abierto={porEliminar !== null}
        alCambiar={(a) => !a && setPorEliminar(null)}
        titulo="¿Eliminar esta tarjeta?"
        descripcion={
          porEliminar
            ? `«${textoPlano(porEliminar.frente).slice(0, 80)}» dejará de verse y de estudiarse.`
            : undefined
        }
        pie={
          <>
            <CerrarDialogo asChild>
              <Boton>Cancelar</Boton>
            </CerrarDialogo>
            <Boton
              variante="peligro"
              onClick={async () => {
                if (!porEliminar) return;
                const r = await ejecutar(() => eliminarContenidoAccion(porEliminar.id));
                if (!r) return;
                setPorEliminar(null);
                toast.success('Tarjeta eliminada');
              }}
            >
              Eliminar
            </Boton>
          </>
        }
      />
    </>
  );
}
