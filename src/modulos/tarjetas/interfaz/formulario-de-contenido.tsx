'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { AreaDeTexto, Etiqueta, MensajeDeCampo, Selector } from '@/compartido/interfaz/campos';
import { SIN_CONEXION } from '@/compartido/interfaz/ejecutar';
import { cn } from '@/compartido/interfaz/utilidades';
import type { MazoEnVista } from '@/modulos/mazos';
import { numeroDeVariante, textoPlano, variantesDe, type Tipo } from '../dominio/contenido';
import { envolverEnEspacio, numerosDeEspacios } from '../dominio/espacios';
import {
  crearContenidoAccion,
  duplicarContenidoAccion,
  editarContenidoAccion,
  parecidosAccion,
  type DatosDelFormulario,
  type RespuestaDeFormulario,
} from './acciones';
import { TextoDeTarjeta } from './texto-de-tarjeta';

const TIPOS_EN_FORMULARIO: Array<{ valor: Tipo; texto: string; ayuda: string }> = [
  { valor: 'pregunta', texto: 'Pregunta', ayuda: 'Una tarjeta: frente → reverso.' },
  { valor: 'ida_y_vuelta', texto: 'Ida y vuelta', ayuda: 'Dos tarjetas: frente ↔ reverso.' },
  {
    valor: 'completar',
    texto: 'Completar',
    ayuda: 'Selecciona texto y toca «Espacio». Una tarjeta por número.',
  },
];

export interface ContenidoEnEdicion {
  readonly id: string;
  readonly mazoId: string;
  readonly tipo: Tipo;
  readonly frente: string;
  readonly reverso: string;
  readonly notaExtra: string | null;
  readonly tieneRepasos: boolean;
}

type Errores = Partial<Record<'mazoId' | 'tipo' | 'frente' | 'reverso' | 'notaExtra', string>>;

/**
 * Crear o editar un contenido (TARJETAS.md §9, Crear): formulario rápido con vista previa.
 * «Guardar y crear otra» conserva mazo y tipo y vuelve al primer campo (`Ctrl/Cmd + Enter`).
 */
export function FormularioDeContenido({
  mazos,
  inicial,
  mazoInicial,
  tipoInicial = 'pregunta',
}: {
  mazos: ReadonlyArray<Pick<MazoEnVista, 'id' | 'nombre' | 'profundidad'>>;
  inicial?: ContenidoEnEdicion;
  mazoInicial?: string | null;
  tipoInicial?: Tipo;
}) {
  const router = useRouter();
  const ids = useId();
  const editando = inicial !== undefined;
  const [mazoId, setMazoId] = useState(inicial?.mazoId ?? mazoInicial ?? mazos[0]?.id ?? '');
  const [tipo, setTipo] = useState<Tipo>(inicial?.tipo ?? tipoInicial);
  const [frente, setFrente] = useState(inicial?.frente ?? '');
  const [reverso, setReverso] = useState(inicial?.reverso ?? '');
  const [notaExtra, setNotaExtra] = useState(inicial?.notaExtra ?? '');
  const [conExtra, setConExtra] = useState(Boolean(inicial?.notaExtra));
  const [errores, setErrores] = useState<Errores>({});
  const [general, setGeneral] = useState<string | null>(null);
  const [parecidos, setParecidos] = useState<Array<{ id: string; frente: string }>>([]);
  const [enviando, iniciar] = useTransition();
  const campoFrente = useRef<HTMLTextAreaElement>(null);

  const tipoBloqueado = editando && inicial.tieneRepasos;
  const cambioDeTipo = editando && tipo !== inicial.tipo;

  // Aviso de posible duplicado, mientras se escribe (no impide guardar)
  useEffect(() => {
    const texto = frente.trim();
    const temporizador = setTimeout(async () => {
      if (texto.length < 2) return setParecidos([]);
      try {
        setParecidos(await parecidosAccion(texto, inicial?.id ?? null));
      } catch {
        // Sin conexión: el aviso es opcional
      }
    }, 450);
    return () => clearTimeout(temporizador);
  }, [frente, inicial?.id]);

  const datos = (): DatosDelFormulario => ({
    mazoId,
    tipo,
    frente,
    reverso,
    notaExtra: conExtra ? notaExtra : null,
  });

  function mostrar(r: RespuestaDeFormulario<unknown>) {
    if (r.ok) return true;
    if (r.campo && r.campo in { mazoId: 1, tipo: 1, frente: 1, reverso: 1, notaExtra: 1 }) {
      setErrores({ [r.campo]: r.mensaje });
      setGeneral(null);
      document.getElementById(`${ids}-${r.campo}`)?.focus();
    } else {
      setErrores({});
      setGeneral(r.mensaje);
    }
    return false;
  }

  function guardar(otra: boolean) {
    if (enviando) return;
    iniciar(async () => {
      try {
        if (editando) {
          const r = await editarContenidoAccion(inicial.id, datos());
          if (!mostrar(r) || !r.ok) return;
          const { creadas, retiradas, reactivadas } = r.valor;
          const partes = [
            creadas && `${creadas} ${creadas === 1 ? 'tarjeta nueva' : 'tarjetas nuevas'}`,
            retiradas && `${retiradas} ${retiradas === 1 ? 'retirada' : 'retiradas'}`,
            reactivadas && `${reactivadas} ${reactivadas === 1 ? 'reactivada' : 'reactivadas'}`,
          ].filter(Boolean);
          toast.success(partes.length ? `Guardado: ${partes.join(', ')}` : 'Guardado');
          router.push(`/mazos/${mazoId}`);
          return;
        }
        const r = await crearContenidoAccion(datos());
        if (!mostrar(r) || !r.ok) return;
        const n = r.valor.tarjetas;
        toast.success(n === 1 ? 'Tarjeta creada' : `${n} tarjetas creadas`);
        if (otra) {
          setFrente('');
          setReverso('');
          setNotaExtra('');
          setErrores({});
          setGeneral(null);
          campoFrente.current?.focus();
        } else router.push(`/mazos/${mazoId}`);
      } catch {
        setGeneral(SIN_CONEXION);
      }
    });
  }

  function duplicar() {
    iniciar(async () => {
      try {
        const r = await duplicarContenidoAccion(inicial!.id, datos());
        if (!mostrar(r) || !r.ok) return;
        toast.success('Copia creada con el nuevo tipo');
        router.push(`/mazos/${mazoId}`);
      } catch {
        setGeneral(SIN_CONEXION);
      }
    });
  }

  function marcarEspacio(mismo: boolean) {
    const campo = campoFrente.current;
    if (!campo) return;
    const r = envolverEnEspacio(frente, campo.selectionStart, campo.selectionEnd, mismo);
    setFrente(r.texto);
    requestAnimationFrame(() => {
      campo.focus();
      campo.setSelectionRange(r.inicio, r.fin);
    });
  }

  const alTeclear = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      guardar(!editando);
    }
  };

  const hayEspacios = numerosDeEspacios(frente).length > 0;
  const variantes = variantesDe(tipo, frente);
  const propsDeCampo = (campo: keyof Errores) => ({
    id: `${ids}-${campo}`,
    'aria-invalid': errores[campo] ? true : undefined,
    'aria-describedby': errores[campo] ? `${ids}-${campo}-e` : undefined,
  });

  if (mazos.length === 0) {
    return (
      <p className="text-secundario">
        Primero crea un mazo en{' '}
        <Link className="text-acento underline" href="/mazos">
          Mazos
        </Link>
        .
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)] lg:gap-12">
      <form
        className="flex min-w-0 flex-col gap-5"
        onKeyDown={alTeclear}
        onSubmit={(e) => {
          e.preventDefault();
          guardar(false);
        }}
        noValidate
      >
        <div>
          <Etiqueta htmlFor={`${ids}-mazoId`}>Mazo</Etiqueta>
          <Selector
            {...propsDeCampo('mazoId')}
            value={mazoId}
            onChange={(e) => setMazoId(e.target.value)}
          >
            {mazos.map((m) => (
              <option key={m.id} value={m.id}>
                {'\u2003'.repeat(m.profundidad)}
                {m.nombre}
              </option>
            ))}
          </Selector>
          <MensajeDeCampo id={`${ids}-mazoId-e`} error={errores.mazoId} />
        </div>

        <fieldset disabled={tipoBloqueado}>
          <legend className="mb-1.5 text-[15px] font-semibold">Tipo</legend>
          <div
            id={`${ids}-tipo`}
            tabIndex={-1}
            className="border-borde-fuerte rounded-control grid grid-cols-3 gap-1 border p-1"
          >
            {TIPOS_EN_FORMULARIO.map((t) => (
              <label
                key={t.valor}
                className="rounded-control has-checked:bg-acento-suave has-checked:text-texto text-secundario has-focus-visible:outline-acento flex min-h-11 cursor-pointer items-center justify-center px-2 text-center text-[15px] leading-5 font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-disabled:cursor-not-allowed lg:min-h-9"
              >
                <input
                  type="radio"
                  name={`${ids}-tipo`}
                  value={t.valor}
                  checked={tipo === t.valor}
                  onChange={() => setTipo(t.valor)}
                  className="sr-only"
                />
                {t.texto}
              </label>
            ))}
          </div>
          <p className="text-secundario mt-1.5 text-[14px]">
            {tipoBloqueado
              ? 'Ya tiene repasos: su tipo no se cambia. Puedes duplicarla con otro tipo.'
              : TIPOS_EN_FORMULARIO.find((t) => t.valor === tipo)?.ayuda}
          </p>
          {cambioDeTipo && (
            <p className="text-aviso mt-1 text-[14px]">
              Al cambiar el tipo, sus tarjetas se reemplazan por las del nuevo tipo.
            </p>
          )}
          <MensajeDeCampo id={`${ids}-tipo-e`} error={errores.tipo} />
        </fieldset>

        <div>
          <Etiqueta htmlFor={`${ids}-frente`}>{tipo === 'completar' ? 'Texto' : 'Frente'}</Etiqueta>
          <AreaDeTexto
            {...propsDeCampo('frente')}
            ref={campoFrente}
            value={frente}
            onChange={(e) => setFrente(e.target.value)}
            rows={tipo === 'completar' ? 4 : 3}
            autoFocus={!editando}
            placeholder={tipo === 'completar' ? 'La capital de Perú es Lima' : '¿Qué es un puerto?'}
          />
          {tipo === 'completar' && (
            <div className="mt-2 flex flex-wrap gap-2">
              {/* `onMouseDown` evita que el campo pierda la selección antes del clic */}
              <Boton onMouseDown={(e) => e.preventDefault()} onClick={() => marcarEspacio(false)}>
                Espacio
              </Boton>
              {hayEspacios && (
                <Boton onMouseDown={(e) => e.preventDefault()} onClick={() => marcarEspacio(true)}>
                  Mismo espacio
                </Boton>
              )}
            </div>
          )}
          <MensajeDeCampo id={`${ids}-frente-e`} error={errores.frente} />
          {parecidos.length > 0 && (
            <div role="status" className="text-aviso mt-1.5 text-[14px]">
              Ya tienes una tarjeta con este frente:{' '}
              {parecidos.map((p, i) => (
                <span key={p.id}>
                  {i > 0 && ', '}
                  <Link href={`/editar/${p.id}`} className="underline underline-offset-2">
                    «{textoPlano(p.frente).slice(0, 60)}»
                  </Link>
                </span>
              ))}
              . Puedes guardarla igual.
            </div>
          )}
        </div>

        <div>
          <Etiqueta htmlFor={`${ids}-reverso`}>
            {tipo === 'completar' ? 'Reverso (opcional)' : 'Reverso'}
          </Etiqueta>
          <AreaDeTexto
            {...propsDeCampo('reverso')}
            value={reverso}
            onChange={(e) => setReverso(e.target.value)}
            rows={3}
            placeholder={
              tipo === 'completar' ? 'Se muestra al revelar' : 'Una interfaz del dominio'
            }
          />
          <MensajeDeCampo id={`${ids}-reverso-e`} error={errores.reverso} />
        </div>

        {conExtra ? (
          <div>
            <Etiqueta htmlFor={`${ids}-notaExtra`}>Nota extra</Etiqueta>
            <AreaDeTexto
              {...propsDeCampo('notaExtra')}
              value={notaExtra}
              onChange={(e) => setNotaExtra(e.target.value)}
              rows={2}
              placeholder="Contexto, un ejemplo o la fuente"
            />
            <MensajeDeCampo id={`${ids}-notaExtra-e`} error={errores.notaExtra} />
          </div>
        ) : (
          <Boton variante="fantasma" className="-ml-2 self-start" onClick={() => setConExtra(true)}>
            Agregar nota extra
          </Boton>
        )}

        <p className="text-tenue -mt-2 text-[13px]">
          Admite Markdown: **negrita**, *cursiva*, `código` y listas.
        </p>

        {general && (
          <p role="alert" className="text-peligro text-[15px]">
            {general}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          {editando ? (
            <>
              <Boton variante="principal" type="submit" disabled={enviando}>
                Guardar cambios
              </Boton>
              {tipoBloqueado || cambioDeTipo ? (
                <Boton disabled={enviando} onClick={duplicar}>
                  Duplicar con este tipo
                </Boton>
              ) : null}
              <Boton variante="fantasma" onClick={() => router.back()}>
                Cancelar
              </Boton>
            </>
          ) : (
            <>
              <Boton variante="principal" disabled={enviando} onClick={() => guardar(true)}>
                Guardar y crear otra
              </Boton>
              <Boton type="submit" disabled={enviando}>
                Guardar
              </Boton>
            </>
          )}
          <kbd className="text-tenue ml-auto hidden font-sans text-[12px] lg:block">
            Ctrl/⌘ + Enter
          </kbd>
        </div>
      </form>

      <VistaPrevia tipo={tipo} frente={frente} reverso={reverso} variantes={variantes} />
    </div>
  );
}

/** Cómo se verá cada tarjeta que genera el contenido: pregunta arriba, respuesta debajo. */
function VistaPrevia({
  tipo,
  frente,
  reverso,
  variantes,
}: {
  tipo: Tipo;
  frente: string;
  reverso: string;
  variantes: string[];
}) {
  const visibles = variantes.slice(0, 3);
  return (
    <section aria-labelledby="vista-previa" className="min-w-0">
      <div className="mb-2 flex items-baseline justify-between gap-3">
        <h2 id="vista-previa" className="text-[15px] font-semibold">
          Vista previa
        </h2>
        <span className="text-secundario cifras text-[13px]">
          {variantes.length === 1 ? '1 tarjeta' : `${variantes.length} tarjetas`}
        </span>
      </div>
      {frente.trim() === '' ? (
        <p className="border-borde text-tenue rounded-tarjeta border border-dashed p-5 text-[15px]">
          Escribe el frente para ver la tarjeta.
        </p>
      ) : variantes.length === 0 ? (
        <p className="border-borde text-tenue rounded-tarjeta border border-dashed p-5 text-[15px]">
          Marca al menos un espacio para crear una tarjeta.
        </p>
      ) : (
        <ul className="flex flex-col gap-3">
          {visibles.map((v) => {
            const numero = numeroDeVariante(v);
            const [pregunta, respuesta] = v === 'vuelta' ? [reverso, frente] : [frente, reverso];
            return (
              <li key={v} className="border-borde bg-superficie rounded-tarjeta border p-5">
                <p className="text-secundario mb-2 text-[13px]">{nombreDeVariante(tipo, v)}</p>
                <TextoDeTarjeta
                  texto={pregunta}
                  espacio={numero}
                  revelado={false}
                  tamano="compacto"
                />
                <hr className="border-borde my-3" />
                {numero !== null ? (
                  <>
                    <TextoDeTarjeta texto={frente} espacio={numero} revelado tamano="compacto" />
                    {reverso.trim() && (
                      <div className={cn('text-secundario mt-2')}>
                        <TextoDeTarjeta texto={reverso} tamano="compacto" />
                      </div>
                    )}
                  </>
                ) : respuesta.trim() ? (
                  <TextoDeTarjeta texto={respuesta} tamano="compacto" />
                ) : (
                  <p className="text-tenue text-[15px]">Falta el reverso.</p>
                )}
              </li>
            );
          })}
          {variantes.length > visibles.length && (
            <li className="text-secundario text-[14px]">
              Y {variantes.length - visibles.length} más.
            </li>
          )}
        </ul>
      )}
    </section>
  );
}

function nombreDeVariante(tipo: Tipo, variante: string): string {
  if (tipo === 'pregunta') return 'Pregunta y respuesta';
  if (variante === 'ida') return 'Ida';
  if (variante === 'vuelta') return 'Vuelta';
  return `Espacio ${numeroDeVariante(variante)}`;
}
