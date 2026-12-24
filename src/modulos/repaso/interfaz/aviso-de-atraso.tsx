'use client';

import { useRouter } from 'next/navigation';
import { useTransition } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { cambiarNuevasConAtrasoAccion } from './acciones';

/**
 * Atraso (TARJETAS.md §7): mensaje neutral, sin culpas. Mientras dure, las nuevas se pausan; se
 * avisa y se puede cambiar.
 */
export function AvisoDeAtraso({
  hoy,
  atraso,
  nuevasEnPausa,
  nuevasConAtraso,
}: {
  hoy: number;
  atraso: number;
  nuevasEnPausa: boolean;
  nuevasConAtraso: boolean;
}) {
  const router = useRouter();
  const [enCurso, iniciar] = useTransition();
  const cambiar = (permitir: boolean) =>
    iniciar(async () => {
      if (await ejecutar(() => cambiarNuevasConAtrasoAccion(permitir))) router.refresh();
    });

  return (
    <section
      aria-label="Repasos para los próximos días"
      className="border-borde rounded-panel mt-6 border p-4"
    >
      <p className="font-semibold">Vamos por partes: hoy {hoy}</p>
      <p className="text-secundario cifras mt-1 text-[15px]">
        {atraso === 1 ? 'Queda 1 repaso' : `Quedan ${atraso} repasos`} para los próximos días, sin
        perder nada. Primero salen los que estás más cerca de olvidar.
      </p>
      {nuevasEnPausa ? (
        <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
          <p className="text-secundario text-[15px]">Las tarjetas nuevas esperan mientras tanto.</p>
          <Boton disabled={enCurso} onClick={() => cambiar(true)}>
            Incluir nuevas igual
          </Boton>
        </div>
      ) : (
        nuevasConAtraso && (
          <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
            <p className="text-secundario text-[15px]">Hoy también hay tarjetas nuevas.</p>
            <Boton disabled={enCurso} onClick={() => cambiar(false)}>
              Pausar nuevas
            </Boton>
          </div>
        )
      )}
    </section>
  );
}
