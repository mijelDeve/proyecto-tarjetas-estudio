'use client';

import { EllipsisIcon, PauseIcon, PencilIcon, Undo2Icon, XIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { Dialogo } from '@/compartido/interfaz/dialogo';
import { SIN_CONEXION } from '@/compartido/interfaz/ejecutar';
import {
  ContenidoDeMenu,
  DisparadorDeMenu,
  Menu,
  OpcionDeMenu,
  SeparadorDeMenu,
} from '@/compartido/interfaz/menu';
import { cn } from '@/compartido/interfaz/utilidades';
import { uuidV7 } from '@/compartido/interfaz/uuid';
import { numeroDeVariante, pausarContenidoAccion, TextoDeTarjeta } from '@/modulos/tarjetas';
import { intervaloCorto } from '../dominio/intervalos';
import {
  CALIFICACIONES,
  DURACION_MAXIMA_MS,
  NOMBRE_DE_CALIFICACION,
  type Calificacion,
} from '../dominio/repaso';
import { calificarAccion, deshacerAccion, terminarSesionAccion } from './acciones';
import { cambiarSesion, iniciarSesion } from './estado-de-sesion';
import { FinDeSesion } from './fin-de-sesion';
import type { TarjetaEnVista } from './vista';

/** Tras revelar, los botones ignoran toques durante este tiempo (docs/diseno.md). */
const PAUSA_TRAS_REVELAR_MS = 300;
const CLAVE_DIFICIL_EXPLICADO = 'tarjetas:dificil-explicado';

interface Calificada {
  readonly repasoId: string;
  readonly tarjeta: TarjetaEnVista;
  readonly calificacion: Calificacion;
}

interface Envio {
  readonly clave: string;
  readonly hacer: () => Promise<void>;
}

/**
 * La sesión de estudio: una tarjeta a la vez. Calificar es inmediato; el envío al servidor va en
 * una cola en orden, que reintenta hasta lograrlo, para no perder ningún repaso.
 */
export function SesionDeEstudio({
  inicial,
  masTardeInicial,
  finDelDia,
  titulo,
  volverA,
  zonaHoraria,
}: {
  inicial: readonly TarjetaEnVista[];
  masTardeInicial: readonly TarjetaEnVista[];
  finDelDia: string;
  titulo: string;
  volverA: string;
  zonaHoraria: string;
}) {
  const router = useRouter();
  const ids = useId();
  const [estado, cambiar] = useReducer(cambiarSesion, null, () =>
    iniciarSesion(inicial, masTardeInicial, Date.now()),
  );
  const { cola, masTarde, actual, revelada, conMovimiento } = estado;
  const [hechas, setHechas] = useState<Calificada[]>([]);
  const [porEnviar, setPorEnviar] = useState(0);
  const [explicarDificil, setExplicarDificil] = useState(false);

  const mostradaEn = useRef(0);
  const reveladaEn = useRef(0);
  const anulados = useRef(new Set<string>());
  const envios = useRef<Envio[]>([]);
  const enviando = useRef(false);

  // La duración de la respuesta se mide desde que la tarjeta aparece
  useEffect(() => {
    mostradaEn.current = Date.now();
  }, [actual]);

  // --- Envío en orden, con reintentos -----------------------------------------------------------
  const procesar = useCallback(async () => {
    if (enviando.current) return;
    enviando.current = true;
    let espera = 1000;
    while (envios.current.length > 0) {
      const siguiente = envios.current[0]!;
      try {
        await siguiente.hacer();
        envios.current.shift();
        setPorEnviar(envios.current.length);
        espera = 1000;
      } catch {
        // Sin conexión o error del servidor: el repaso no se pierde, se reintenta
        await new Promise((r) => setTimeout(r, espera));
        espera = Math.min(espera * 2, 15_000);
      }
    }
    enviando.current = false;
  }, []);

  const encolar = useCallback(
    (envio: Envio) => {
      envios.current.push(envio);
      setPorEnviar(envios.current.length);
      void procesar();
    },
    [procesar],
  );

  // Avisar antes de cerrar la pestaña si quedan repasos por enviar
  useEffect(() => {
    const avisar = (e: BeforeUnloadEvent) => {
      if (envios.current.length > 0) e.preventDefault();
    };
    window.addEventListener('beforeunload', avisar);
    return () => window.removeEventListener('beforeunload', avisar);
  }, []);

  // Si solo quedan tarjetas que vuelven más tarde, revisar cada 15 s si ya tocan
  const esperando = !actual && cola.length === 0 && masTarde.length > 0;
  useEffect(() => {
    if (!esperando) return;
    const id = setInterval(() => cambiar({ tipo: 'tic', ahora: Date.now() }), 15_000);
    return () => clearInterval(id);
  }, [esperando]);

  // --- Acciones ---------------------------------------------------------------------------------
  const revelar = useCallback((porTeclado: boolean) => {
    reveladaEn.current = Date.now();
    cambiar({ tipo: 'revelar', porTeclado });
  }, []);

  const registrar = useCallback(
    (calificacion: Calificacion) => {
      if (!actual) return;
      const tarjeta = actual;
      const repasoId = uuidV7();
      const repasadaEn = new Date();
      const duracionMs = Math.min(DURACION_MAXIMA_MS, repasadaEn.getTime() - mostradaEn.current);
      setHechas((h) => [...h, { repasoId, tarjeta, calificacion }]);
      cambiar({ tipo: 'calificada', ahora: repasadaEn.getTime() });
      encolar({
        clave: repasoId,
        hacer: async () => {
          const r = await calificarAccion({
            id: repasoId,
            tarjetaId: tarjeta.tarjetaId,
            calificacion,
            repasadaEn: repasadaEn.toISOString(),
            duracionMs,
          });
          if (!r.ok) {
            // La tarjeta ya no existe (se eliminó en otra pestaña): no hay nada que reintentar
            toast.error(r.mensaje);
            return;
          }
          if (anulados.current.has(repasoId)) return;
          const s = r.valor;
          if (s.proximoRepasoEn && s.proximoRepasoEn < finDelDia) {
            cambiar({
              tipo: 'vuelve',
              ahora: Date.now(),
              tarjeta: {
                ...tarjeta,
                fase: s.fase,
                proximoRepasoEn: s.proximoRepasoEn,
                previsualizacion: s.previsualizacion,
              },
            });
          }
        },
      });
    },
    [actual, encolar, finDelDia],
  );

  const calificar = useCallback(
    (calificacion: Calificacion) => {
      if (!actual || !revelada) return;
      if (Date.now() - reveladaEn.current < PAUSA_TRAS_REVELAR_MS) return;
      if (calificacion === 2 && !localStorage.getItem(CLAVE_DIFICIL_EXPLICADO)) {
        setExplicarDificil(true);
        return;
      }
      registrar(calificacion);
    },
    [actual, revelada, registrar],
  );

  const deshacer = useCallback(() => {
    const ultima = hechas.at(-1);
    if (!ultima) return;
    anulados.current.add(ultima.repasoId);
    setHechas((h) => h.slice(0, -1));
    cambiar({ tipo: 'deshacer', tarjeta: ultima.tarjeta });
    encolar({
      clave: `deshacer-${ultima.repasoId}`,
      hacer: async () => {
        const r = await deshacerAccion({
          repasoId: ultima.repasoId,
          tarjetaId: ultima.tarjeta.tarjetaId,
        });
        if (!r.ok) toast.error(r.mensaje);
      },
    });
  }, [hechas, encolar]);

  const pausar = useCallback(async () => {
    if (!actual) return;
    const { contenidoId } = actual;
    try {
      const r = await pausarContenidoAccion(contenidoId, true);
      if (!r.ok) return void toast.error(r.mensaje);
    } catch {
      return void toast.error(SIN_CONEXION);
    }
    toast.success('Tarjeta pausada. Puedes reanudarla desde su mazo.');
    cambiar({ tipo: 'pausada', contenidoId, ahora: Date.now() });
  }, [actual]);

  /** Sale cuando todo lo calificado ya se guardó. */
  const salir = useCallback(
    async (destino: string) => {
      while (envios.current.length > 0 || enviando.current) {
        await new Promise((r) => setTimeout(r, 100));
      }
      await terminarSesionAccion().catch(() => undefined);
      router.push(destino);
    },
    [router],
  );

  // --- Teclado ----------------------------------------------------------------------------------
  useEffect(() => {
    const alPulsar = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const objetivo = e.target as HTMLElement | null;
      if (objetivo?.closest('input, textarea, select')) return;
      // Un diálogo o menú abierto maneja sus teclas; uno que se está cerrando ya no cuenta
      if (
        document.querySelector(
          '[role="dialog"][data-state="open"], [role="menu"][data-state="open"]',
        )
      ) {
        return;
      }
      if (e.key === ' ' || e.code === 'Space') {
        if (objetivo?.closest('button, a')) return; // el botón enfocado responde por sí mismo
        e.preventDefault();
        if (actual && !revelada) revelar(true);
        return;
      }
      if (e.key === 'Escape') return void salir(volverA);
      if (e.key === 'z' || e.key === 'Z') return deshacer();
      const n = Number(e.key);
      if (CALIFICACIONES.includes(n as Calificacion)) calificar(n as Calificacion);
    };
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [actual, revelada, revelar, calificar, deshacer, salir, volverA]);

  // --- Vista ------------------------------------------------------------------------------------
  const total = hechas.length + cola.length + masTarde.length + (actual ? 1 : 0);
  const recordadas = hechas.filter((h) => h.calificacion > 1).length;
  const lados = useMemo(() => (actual ? ladosDe(actual) : null), [actual]);
  // Mientras se guarda una calificación, la tarjeta fallada aún puede volver: no se da por terminada
  const terminada =
    !actual && cola.length === 0 && porEnviar === 0 && (masTarde.length === 0 || esperando);

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-2 px-3 pt-[max(env(safe-area-inset-top),8px)] lg:px-6 lg:pt-4">
        <Boton variante="fantasma" onClick={() => salir(volverA)} aria-keyshortcuts="Escape">
          <XIcon aria-hidden />
          Salir
        </Boton>
        <p className="text-secundario cifras min-w-0 flex-1 truncate text-center text-[14px]">
          {actual ? (
            <>
              <span className="sr-only">{titulo}: tarjeta </span>
              {hechas.length + 1} de {total}
            </>
          ) : (
            titulo
          )}
        </p>
        {porEnviar > 0 && (
          <span className="text-tenue cifras text-[13px]" role="status">
            Guardando {porEnviar}…
          </span>
        )}
        <Menu>
          <DisparadorDeMenu asChild>
            <Boton variante="fantasma" tamano="icono" aria-label="Más acciones">
              <EllipsisIcon aria-hidden />
            </Boton>
          </DisparadorDeMenu>
          <ContenidoDeMenu>
            <OpcionDeMenu
              disabled={!actual}
              onSelect={() => actual && salir(`/editar/${actual.contenidoId}`)}
            >
              <PencilIcon aria-hidden />
              Editar
            </OpcionDeMenu>
            <OpcionDeMenu disabled={!actual} onSelect={() => void pausar()}>
              <PauseIcon aria-hidden />
              Pausar
            </OpcionDeMenu>
            <SeparadorDeMenu />
            <OpcionDeMenu disabled={hechas.length === 0} onSelect={deshacer}>
              <Undo2Icon aria-hidden />
              <span className="flex-1">Deshacer</span>
              <kbd className="text-tenue hidden text-[13px] lg:inline">Z</kbd>
            </OpcionDeMenu>
          </ContenidoDeMenu>
        </Menu>
      </header>

      {terminada ? (
        <FinDeSesion
          repasadas={hechas.length}
          recordadas={recordadas}
          vuelvenHoy={masTarde}
          zonaHoraria={zonaHoraria}
          alDeshacer={hechas.length > 0 ? deshacer : undefined}
          alSalir={() => salir(volverA)}
        />
      ) : !actual || !lados ? (
        <main className="text-secundario flex flex-1 items-center justify-center" aria-busy="true">
          Cargando…
        </main>
      ) : (
        <>
          <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pt-4 pb-[calc(env(safe-area-inset-bottom)+104px)] lg:px-6 lg:pt-10 lg:pb-32">
            <article
              aria-labelledby={`${ids}-pregunta`}
              onClick={() => !revelada && revelar(false)}
              className={cn(
                'border-borde bg-superficie rounded-tarjeta border p-5 lg:p-8',
                !revelada && 'cursor-pointer',
              )}
            >
              <div id={`${ids}-pregunta`}>
                <TextoDeTarjeta texto={lados.pregunta} espacio={lados.espacio} revelado={false} />
              </div>
              <div aria-live="polite">
                {revelada && (
                  <div
                    className={cn(conMovimiento && 'animate-[revelar_120ms_var(--ease-salida)]')}
                  >
                    <hr className="border-borde my-5 lg:my-6" />
                    <h2 className="sr-only">Respuesta</h2>
                    <TextoDeTarjeta texto={lados.respuesta} espacio={lados.espacio} revelado />
                    {lados.adicional && (
                      <div className="text-secundario mt-3">
                        <TextoDeTarjeta texto={lados.adicional} tamano="compacto" />
                      </div>
                    )}
                    {actual.notaExtra && (
                      <div className="text-secundario border-borde mt-4 border-t pt-3">
                        <TextoDeTarjeta texto={actual.notaExtra} tamano="compacto" />
                      </div>
                    )}
                  </div>
                )}
              </div>
            </article>
          </main>

          <footer className="border-borde bg-lienzo fixed inset-x-0 bottom-0 border-t pb-[max(env(safe-area-inset-bottom),12px)]">
            <div className="mx-auto max-w-3xl px-3 pt-3 lg:px-6">
              {revelada ? (
                <div className="grid grid-cols-4 gap-2" role="group" aria-label="¿La recordaste?">
                  {CALIFICACIONES.map((c) => (
                    <BotonDeCalificacion
                      key={c}
                      calificacion={c}
                      intervalo={intervaloCorto(new Date(), new Date(actual.previsualizacion[c]))}
                      alPulsar={() => calificar(c)}
                    />
                  ))}
                </div>
              ) : (
                <Boton
                  variante="principal"
                  className="min-h-16 w-full justify-center text-[17px] lg:min-h-14"
                  onClick={(e) => revelar(e.detail === 0)}
                  aria-keyshortcuts="Space"
                >
                  Mostrar respuesta
                  <kbd className="hidden text-[13px] font-normal opacity-80 lg:inline">Espacio</kbd>
                </Boton>
              )}
            </div>
          </footer>
        </>
      )}

      <Dialogo
        abierto={explicarDificil}
        alCambiar={setExplicarDificil}
        titulo="«Difícil» es para cuando la recordaste"
        descripcion="Úsala si recordaste la respuesta con mucho esfuerzo. Si no la recordaste, elige «Otra vez»: así la tarjeta vuelve pronto y el programa calcula mejor cuándo mostrártela."
        pie={
          <>
            <Boton
              onClick={() => {
                localStorage.setItem(CLAVE_DIFICIL_EXPLICADO, '1');
                setExplicarDificil(false);
                registrar(1);
              }}
            >
              No la recordé: Otra vez
            </Boton>
            <Boton
              variante="principal"
              onClick={() => {
                localStorage.setItem(CLAVE_DIFICIL_EXPLICADO, '1');
                setExplicarDificil(false);
                registrar(2);
              }}
            >
              La recordé: Difícil
            </Boton>
          </>
        }
      />
    </div>
  );
}

function BotonDeCalificacion({
  calificacion,
  intervalo,
  alPulsar,
}: {
  calificacion: Calificacion;
  intervalo: string;
  alPulsar: () => void;
}) {
  const principal = calificacion === 3;
  return (
    <button
      type="button"
      onClick={alPulsar}
      aria-keyshortcuts={String(calificacion)}
      aria-label={`${NOMBRE_DE_CALIFICACION[calificacion]}, vuelve en ${intervalo}`}
      className={cn(
        'pulsable rounded-control flex min-h-16 flex-col items-center justify-center border px-1 leading-tight select-none lg:min-h-14',
        principal
          ? 'bg-acento text-acento-texto border-acento'
          : 'bg-superficie text-texto border-borde-fuerte [@media(hover:hover)]:hover:bg-hundida',
      )}
    >
      <span className="text-[15px] font-semibold">{NOMBRE_DE_CALIFICACION[calificacion]}</span>
      <span
        className={cn(
          'cifras mt-0.5 text-[13px]',
          principal ? 'text-acento-texto opacity-85' : 'text-secundario',
        )}
      >
        {intervalo}
        <kbd className="ml-1.5 hidden font-normal lg:inline">· {calificacion}</kbd>
      </span>
    </button>
  );
}

/** Qué se pregunta y qué se responde según la variante de la tarjeta. */
function ladosDe(t: TarjetaEnVista) {
  const espacio = numeroDeVariante(t.variante);
  if (espacio !== null) {
    return {
      pregunta: t.frente,
      respuesta: t.frente,
      espacio,
      adicional: t.reverso.trim() || null,
    };
  }
  const [pregunta, respuesta] =
    t.variante === 'vuelta' ? [t.reverso, t.frente] : [t.frente, t.reverso];
  return { pregunta, respuesta, espacio: null, adicional: null };
}
