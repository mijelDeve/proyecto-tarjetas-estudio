'use client';

import { Undo2Icon } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { duracionAproximada } from '../dominio/intervalos';
import { cuandoVolverAccion } from './acciones';
import type { TarjetaEnVista } from './vista';

const tarjetas = (n: number) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);

/** Al terminar: cuántas repasé, cuántas recordé y cuándo toca volver. Sin confeti. */
export function FinDeSesion({
  repasadas,
  recordadas,
  vuelvenHoy,
  zonaHoraria,
  alDeshacer,
  alSalir,
}: {
  repasadas: number;
  recordadas: number;
  vuelvenHoy: readonly TarjetaEnVista[];
  zonaHoraria: string;
  alDeshacer?: () => void;
  alSalir: () => void;
}) {
  const [manana, setManana] = useState<{ tarjetas: number; estimadoMs: number } | null>(null);
  useEffect(() => {
    if (vuelvenHoy.length > 0) return;
    cuandoVolverAccion()
      .then(setManana)
      .catch(() => undefined);
  }, [vuelvenHoy.length, repasadas]);

  const primera = vuelvenHoy
    .map((t) => t.proximoRepasoEn!)
    .sort()
    .at(0);
  const hora = primera
    ? new Intl.DateTimeFormat('es-PE', { timeZone: zonaHoraria, timeStyle: 'short' }).format(
        new Date(primera),
      )
    : null;

  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col px-5 pt-12 lg:pt-24">
      <h1 className="text-[34px] leading-[38px] font-semibold tracking-tight lg:text-[40px] lg:leading-[44px]">
        {repasadas === 0 ? 'Nada pendiente por ahora' : 'Listo por ahora'}
      </h1>
      {repasadas > 0 && (
        <p className="cifras mt-3 text-[17px]">
          Repasaste {tarjetas(repasadas)} y recordaste {recordadas}.
        </p>
      )}
      <p className="text-secundario mt-2" role="status">
        {hora
          ? `${vuelvenHoy.length === 1 ? '1 tarjeta vuelve' : `${vuelvenHoy.length} tarjetas vuelven`} hoy, desde las ${hora}. Puedes dejar esta pantalla abierta o volver más tarde.`
          : manana === null
            ? '\u00a0'
            : manana.tarjetas === 0
              ? 'Mañana no hay tarjetas pendientes.'
              : `Mañana te esperan ${tarjetas(manana.tarjetas)}, ${duracionAproximada(manana.estimadoMs)}.`}
      </p>
      <div className="mt-8 flex flex-col gap-2 sm:flex-row">
        <Boton
          variante="principal"
          className="min-h-14 justify-center text-[17px] lg:min-h-11"
          onClick={alSalir}
        >
          Terminar
        </Boton>
        {alDeshacer && (
          <Boton className="min-h-14 justify-center lg:min-h-11" onClick={alDeshacer}>
            <Undo2Icon aria-hidden />
            Deshacer la última
          </Boton>
        )}
      </div>
    </main>
  );
}
