'use client';

import { useId, useState, useTransition, type ReactNode } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { CampoDeTexto, Etiqueta, MensajeDeCampo, Selector } from '@/compartido/interfaz/campos';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { SIN_CONEXION, type RespuestaDeAccion } from '@/compartido/interfaz/ejecutar';
import { LIMITE_DE_NOMBRE } from '../dominio/mazo';
import { idsConSubmazos, type MazoEnVista } from './vista';

/** Un formulario de un paso dentro de un diálogo: muestra el error junto al campo. */
function useEnvio() {
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();
  const enviar = (accion: () => Promise<RespuestaDeAccion<unknown>>, alTerminar: () => void) =>
    iniciar(async () => {
      try {
        const r = await accion();
        if (r.ok) {
          setError(null);
          alTerminar();
        } else setError(r.mensaje);
      } catch {
        setError(SIN_CONEXION);
      }
    });
  return { error, setError, enviando, enviar };
}

export function DialogoDeNombre({
  abierto,
  alCambiar,
  titulo,
  descripcion,
  inicial = '',
  textoDelBoton,
  accion,
  alTerminar,
}: {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
  titulo: string;
  descripcion?: ReactNode;
  inicial?: string;
  textoDelBoton: string;
  accion: (nombre: string) => Promise<RespuestaDeAccion<unknown>>;
  alTerminar?: () => void;
}) {
  const campo = useId();
  const [nombre, setNombre] = useState(inicial);
  const { error, setError, enviando, enviar } = useEnvio();
  const cambiar = (a: boolean) => {
    if (a) {
      setNombre(inicial);
      setError(null);
    }
    alCambiar(a);
  };
  return (
    <Dialogo
      abierto={abierto}
      alCambiar={cambiar}
      titulo={titulo}
      descripcion={descripcion}
      pie={
        <>
          <CerrarDialogo asChild>
            <Boton>Cancelar</Boton>
          </CerrarDialogo>
          <Boton variante="principal" type="submit" form={`${campo}-f`} disabled={enviando}>
            {textoDelBoton}
          </Boton>
        </>
      }
    >
      <form
        id={`${campo}-f`}
        className="mt-4"
        onSubmit={(e) => {
          e.preventDefault();
          enviar(
            () => accion(nombre),
            () => {
              alCambiar(false);
              alTerminar?.();
            },
          );
        }}
      >
        <Etiqueta htmlFor={campo}>Nombre</Etiqueta>
        <CampoDeTexto
          id={campo}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          maxLength={LIMITE_DE_NOMBRE}
          autoComplete="off"
          autoFocus
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${campo}-e` : undefined}
        />
        <MensajeDeCampo id={`${campo}-e`} error={error} />
      </form>
    </Dialogo>
  );
}

/** «Mover a…»: cualquier mazo vigente menos el mismo y sus submazos, o la raíz. */
export function DialogoDeMover({
  abierto,
  alCambiar,
  mazo,
  vigentes,
  accion,
}: {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
  mazo: MazoEnVista;
  vigentes: readonly MazoEnVista[];
  accion: (destino: string | null) => Promise<RespuestaDeAccion<unknown>>;
}) {
  const campo = useId();
  const [destino, setDestino] = useState(mazo.mazoPadreId ?? '');
  const { error, enviando, enviar } = useEnvio();
  const excluidos = new Set(idsConSubmazos(vigentes, mazo.id));
  const opciones = vigentes.filter((m) => !excluidos.has(m.id));
  return (
    <Dialogo
      abierto={abierto}
      alCambiar={alCambiar}
      titulo={`Mover «${mazo.nombre}»`}
      descripcion="Se mueve con sus submazos y sus tarjetas."
      pie={
        <>
          <CerrarDialogo asChild>
            <Boton>Cancelar</Boton>
          </CerrarDialogo>
          <Boton
            variante="principal"
            disabled={enviando}
            onClick={() =>
              enviar(
                () => accion(destino || null),
                () => alCambiar(false),
              )
            }
          >
            Mover
          </Boton>
        </>
      }
    >
      <div className="mt-4">
        <Etiqueta htmlFor={campo}>Dentro de</Etiqueta>
        <Selector id={campo} value={destino} onChange={(e) => setDestino(e.target.value)}>
          <option value="">Ningún mazo (nivel principal)</option>
          {opciones.map((m) => (
            <option key={m.id} value={m.id}>
              {'\u2003'.repeat(m.profundidad)}
              {m.nombre}
            </option>
          ))}
        </Selector>
        <MensajeDeCampo id={`${campo}-e`} error={error} />
      </div>
    </Dialogo>
  );
}
