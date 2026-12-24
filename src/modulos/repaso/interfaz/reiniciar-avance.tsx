'use client';

import { RotateCcwIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { reiniciarAvanceAccion } from './acciones';

/** «Reiniciar avance» (TARJETAS.md §6): acción aparte y con confirmación. El historial se conserva. */
export function ReiniciarAvance({ contenidoId }: { contenidoId: string }) {
  const router = useRouter();
  const [abierto, setAbierto] = useState(false);
  const [enCurso, iniciar] = useTransition();

  const confirmar = () =>
    iniciar(async () => {
      const r = await ejecutar(() => reiniciarAvanceAccion(contenidoId));
      if (!r) return;
      setAbierto(false);
      toast.success('Avance reiniciado: la tarjeta vuelve a ser nueva.');
      router.refresh();
    });

  return (
    <>
      <Boton variante="peligro" onClick={() => setAbierto(true)}>
        <RotateCcwIcon aria-hidden />
        Reiniciar avance
      </Boton>
      <Dialogo
        abierto={abierto}
        alCambiar={setAbierto}
        titulo="¿Reiniciar el avance de esta tarjeta?"
        descripcion="Volverá a aparecer como nueva, como si nunca la hubieras estudiado. Tus repasos anteriores se conservan en el historial."
        pie={
          <>
            <Boton onClick={() => setAbierto(false)}>Cancelar</Boton>
            <Boton variante="principal" disabled={enCurso} onClick={confirmar}>
              Reiniciar avance
            </Boton>
          </>
        }
      />
    </>
  );
}
