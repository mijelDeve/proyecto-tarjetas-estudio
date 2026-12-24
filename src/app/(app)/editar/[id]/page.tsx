import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { z } from 'zod';
import { tarjetas } from '@/composicion/contenedor';
import { ReiniciarAvance } from '@/modulos/repaso';
import { FormularioDeContenido } from '@/modulos/tarjetas';
import { cargarMazos } from '../../datos';

export const metadata: Metadata = { title: 'Editar tarjeta' };

export default async function Editar({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const [{ vigentes }, actual] = await Promise.all([
    cargarMazos(),
    tarjetas.contenidoParaEditar(id),
  ]);
  if (!actual) notFound();
  const { contenido, tieneRepasos } = actual;

  return (
    <div className="max-w-5xl">
      <h1 className="mb-6 text-[21px] leading-[27px] font-semibold lg:text-2xl">Editar tarjeta</h1>
      <FormularioDeContenido
        mazos={vigentes}
        inicial={{
          id: contenido.id,
          mazoId: contenido.mazoId,
          tipo: contenido.tipo,
          frente: contenido.frente,
          reverso: contenido.reverso,
          notaExtra: contenido.notaExtra,
          tieneRepasos,
        }}
      />
      {tieneRepasos && (
        <section aria-labelledby="avance" className="border-borde mt-10 max-w-xl border-t pt-6">
          <h2 id="avance" className="text-[15px] font-semibold">
            Avance
          </h2>
          <p className="text-secundario mt-1 mb-3 text-[15px]">
            Corregir el texto conserva lo que ya aprendiste. Si prefieres empezar de cero con esta
            tarjeta, reinicia su avance.
          </p>
          <ReiniciarAvance contenidoId={contenido.id} />
        </section>
      )}
    </div>
  );
}
