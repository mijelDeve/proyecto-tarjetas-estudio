'use client';

import { useRouter } from 'next/navigation';
import { useId, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { CampoDeTexto, Etiqueta, MensajeDeCampo, Selector } from '@/compartido/interfaz/campos';
import { SIN_CONEXION } from '@/compartido/interfaz/ejecutar';
import type { Ajustes } from '../dominio/ajustes';
import { guardarAjustesAccion } from './acciones';

const RETENCIONES = [0.8, 0.85, 0.9, 0.95] as const;
const HORAS = Array.from({ length: 24 }, (_, h) => h);

/** Límites diarios, retención deseada y horario del día de estudio. */
export function FormularioDeAjustes({ inicial }: { inicial: Ajustes }) {
  const router = useRouter();
  const ids = useId();
  const [nuevas, setNuevas] = useState(String(inicial.limiteNuevas));
  const [repasos, setRepasos] = useState(String(inicial.limiteRepasos));
  const [retencion, setRetencion] = useState(inicial.retencion);
  const [hora, setHora] = useState(inicial.horaDeCambio);
  const [zona, setZona] = useState(inicial.zonaHoraria);
  const [error, setError] = useState<{ mensaje: string; campo?: string } | null>(null);
  const [enCurso, iniciar] = useTransition();

  const guardar = (e: React.FormEvent) => {
    e.preventDefault();
    iniciar(async () => {
      try {
        const r = await guardarAjustesAccion({
          limiteNuevas: Number(nuevas),
          limiteRepasos: Number(repasos),
          retencion,
          horaDeCambio: hora,
          zonaHoraria: zona.trim(),
          nuevasConAtraso: inicial.nuevasConAtraso,
        });
        if (!r.ok) return setError(r);
        setError(null);
        toast.success('Ajustes guardados');
        router.refresh();
      } catch {
        setError({ mensaje: SIN_CONEXION });
      }
    });
  };

  const errorDe = (campo: string) => (error?.campo === campo ? error.mensaje : undefined);

  return (
    <form onSubmit={guardar} className="flex max-w-xl flex-col gap-8" noValidate>
      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-[17px] font-semibold">Por día</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Etiqueta htmlFor={`${ids}-nuevas`}>Tarjetas nuevas</Etiqueta>
            <CampoDeTexto
              id={`${ids}-nuevas`}
              inputMode="numeric"
              value={nuevas}
              onChange={(e) => setNuevas(e.target.value)}
              aria-invalid={Boolean(errorDe('limiteNuevas'))}
              aria-describedby={errorDe('limiteNuevas') ? `${ids}-nuevas-error` : undefined}
            />
            <MensajeDeCampo id={`${ids}-nuevas-error`} error={errorDe('limiteNuevas')} />
          </div>
          <div>
            <Etiqueta htmlFor={`${ids}-repasos`}>Repasos como máximo</Etiqueta>
            <CampoDeTexto
              id={`${ids}-repasos`}
              inputMode="numeric"
              value={repasos}
              onChange={(e) => setRepasos(e.target.value)}
              aria-invalid={Boolean(errorDe('limiteRepasos'))}
              aria-describedby={errorDe('limiteRepasos') ? `${ids}-repasos-error` : undefined}
            />
            <MensajeDeCampo id={`${ids}-repasos-error`} error={errorDe('limiteRepasos')} />
          </div>
        </div>
      </fieldset>

      <fieldset>
        <legend className="mb-1 text-[17px] font-semibold">Retención deseada</legend>
        <p className="text-secundario mb-3 text-[15px]">
          Qué tanto quieres recordar cada tarjeta cuando vuelve. Más alto significa más repasos.
        </p>
        <div className="grid grid-cols-4 gap-2">
          {RETENCIONES.map((r) => (
            <label
              key={r}
              className="border-borde-fuerte rounded-control has-checked:border-acento has-checked:bg-acento-suave has-focus-visible:outline-acento flex min-h-12 cursor-pointer items-center justify-center border font-medium has-focus-visible:outline-2"
            >
              <input
                type="radio"
                name="retencion"
                className="sr-only"
                checked={retencion === r}
                onChange={() => setRetencion(r)}
              />
              <span className="cifras">{Math.round(r * 100)} %</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="flex flex-col gap-5">
        <legend className="mb-3 text-[17px] font-semibold">Horario</legend>
        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <Etiqueta htmlFor={`${ids}-hora`}>El día empieza a las</Etiqueta>
            <Selector
              id={`${ids}-hora`}
              value={hora}
              onChange={(e) => setHora(Number(e.target.value))}
            >
              {HORAS.map((h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, '0')}:00
                </option>
              ))}
            </Selector>
          </div>
          <div>
            <Etiqueta htmlFor={`${ids}-zona`}>Zona horaria</Etiqueta>
            <CampoDeTexto
              id={`${ids}-zona`}
              value={zona}
              onChange={(e) => setZona(e.target.value)}
              autoCapitalize="off"
              spellCheck={false}
              aria-invalid={Boolean(errorDe('zonaHoraria'))}
              aria-describedby={errorDe('zonaHoraria') ? `${ids}-zona-error` : undefined}
            />
            <MensajeDeCampo id={`${ids}-zona-error`} error={errorDe('zonaHoraria')} />
          </div>
        </div>
      </fieldset>

      {error && !error.campo && (
        <p role="alert" className="text-peligro text-[15px]">
          {error.mensaje}
        </p>
      )}
      {error?.campo === 'retencion' && (
        <p role="alert" className="text-peligro text-[15px]">
          {error.mensaje}
        </p>
      )}
      <div>
        <Boton type="submit" variante="principal" disabled={enCurso}>
          Guardar ajustes
        </Boton>
      </div>
    </form>
  );
}
