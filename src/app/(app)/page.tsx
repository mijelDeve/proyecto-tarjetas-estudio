import { ChevronRightIcon, SettingsIcon } from 'lucide-react';
import Link from 'next/link';
import { repaso } from '@/composicion/contenedor';
import { Boton } from '@/compartido/interfaz/boton';
import { BotonNuevoMazo, idsConSubmazos } from '@/modulos/mazos';
import { AvisoDeAtraso, duracionAproximada } from '@/modulos/repaso';
import { cargarMazos } from './datos';

const tarjetas = (n: number) => (n === 1 ? '1 tarjeta' : `${n} tarjetas`);
const titular =
  'cifras text-[34px] leading-[38px] font-semibold tracking-tight lg:text-[40px] lg:leading-[44px]';
const botonGrande = 'mt-6 min-h-14 w-full justify-center text-[17px] lg:min-h-11 lg:w-auto';

/** Hoy responde una pregunta: cuánto toca estudiar y cuánto tiempo llevará (docs/diseno.md). */
export default async function Hoy() {
  const { vigentes } = await cargarMazos();

  if (vigentes.length === 0) {
    return (
      <div className="mx-auto max-w-xl">
        <h1 className={titular}>Crea tu primer mazo</h1>
        <p className="text-secundario mt-2">
          Un mazo agrupa tarjetas de un tema. Después podrás crear tarjetas dentro de él.
        </p>
        <BotonNuevoMazo variante="principal" className={botonGrande} />
      </div>
    );
  }

  const principales = vigentes.filter((m) => m.profundidad === 0);
  const [{ resumen, porMazo, hechoHoy, manana }, ajustes] = await Promise.all([
    repaso.resumenDeHoy(
      vigentes.map((m) => m.id),
      principales.map((m) => ({ mazoId: m.id, ids: idsConSubmazos(vigentes, m.id) })),
    ),
    repaso.leerAjustes(),
  ]);
  const conPendientes = principales
    .map((m) => ({ mazo: m, pendientes: porMazo.find((p) => p.mazoId === m.id)?.pendientes ?? 0 }))
    .filter((x) => x.pendientes > 0);
  const totalDeTarjetas = principales.reduce((n, m) => n + m.activas, 0);

  return (
    <div className="mx-auto max-w-xl">
      <div className="flex items-start justify-between gap-3">
        {resumen.total > 0 ? (
          <div>
            <h1 className={titular}>{tarjetas(resumen.total)}</h1>
            <p className="text-secundario cifras mt-1">
              {duracionAproximada(resumen.estimadoMs)}
              {resumen.nuevas > 0 &&
                ` · ${resumen.nuevas} ${resumen.nuevas === 1 ? 'nueva' : 'nuevas'}`}
            </p>
          </div>
        ) : (
          <div>
            <h1 className={titular}>
              {totalDeTarjetas === 0 ? 'Crea tu primera tarjeta' : 'Nada pendiente hoy'}
            </h1>
            <p className="text-secundario cifras mt-1">
              {totalDeTarjetas === 0
                ? 'Cuando tengas tarjetas, aquí verás las que toca estudiar.'
                : [
                    hechoHoy > 0 && `Hoy repasaste ${tarjetas(hechoHoy)}.`,
                    manana.tarjetas > 0
                      ? `Mañana: ${tarjetas(manana.tarjetas)}, ${duracionAproximada(manana.estimadoMs)}.`
                      : 'Mañana tampoco hay pendientes.',
                  ]
                    .filter(Boolean)
                    .join(' ')}
            </p>
          </div>
        )}
        <Boton variante="fantasma" tamano="icono" comoHijo className="lg:hidden">
          <Link href="/ajustes" aria-label="Ajustes">
            <SettingsIcon aria-hidden />
          </Link>
        </Boton>
      </div>

      {resumen.total > 0 ? (
        <Boton variante="principal" comoHijo className={botonGrande}>
          <Link href="/estudiar">Estudiar</Link>
        </Boton>
      ) : (
        totalDeTarjetas === 0 && (
          <Boton variante="principal" comoHijo className={botonGrande}>
            <Link href="/crear">Crear tarjeta</Link>
          </Boton>
        )
      )}

      {resumen.atraso > 0 && (
        <AvisoDeAtraso
          hoy={resumen.repasos}
          atraso={resumen.atraso}
          nuevasEnPausa={resumen.nuevasEnPausa}
          nuevasConAtraso={ajustes.nuevasConAtraso}
        />
      )}

      {conPendientes.length > 0 && (
        <>
          <h2 className="mt-10 mb-2 text-[15px] font-semibold">Mazos con pendientes</h2>
          <ul className="border-borde border-t">
            {conPendientes.map(({ mazo, pendientes }) => (
              <li key={mazo.id} className="border-borde border-b">
                <Link
                  href={`/estudiar?mazo=${mazo.id}`}
                  className="[@media(hover:hover)]:hover:bg-hundida rounded-control -mx-2 flex min-h-13 items-center gap-3 px-2 lg:min-h-11"
                >
                  <span className="min-w-0 flex-1 truncate">{mazo.nombre}</span>
                  <span className="text-secundario cifras shrink-0 text-[13px]">
                    {tarjetas(pendientes)}
                  </span>
                  <ChevronRightIcon className="text-tenue size-4 shrink-0" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
