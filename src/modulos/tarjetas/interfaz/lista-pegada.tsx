'use client';

import { useRouter } from 'next/navigation';
import { FileTextIcon } from 'lucide-react';
import { useId, useRef, useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { AreaDeTexto, Etiqueta, Selector } from '@/compartido/interfaz/campos';
import { SIN_CONEXION } from '@/compartido/interfaz/ejecutar';
import type { MazoEnVista } from '@/modulos/mazos';
import {
  detectarFormato,
  LIMITE_DE_LINEAS,
  leerListaPegada,
  type FormatoDeLista,
} from '../dominio/lista-pegada';
import { crearVariosAccion } from './acciones';

const NOMBRE_DEL_FORMATO: Record<FormatoDeLista, string> = {
  punto_y_coma: 'pregunta ; respuesta',
  dos_puntos: 'pregunta::respuesta,',
};

/** Un archivo de texto más grande no es una lista que se pueda revisar antes de crear. */
const TAMANO_MAXIMO_DE_ARCHIVO = 1024 * 1024;

/**
 * Pegar o importar una lista `pregunta ; respuesta` o `pregunta::respuesta,`, con vista previa
 * antes de crear (TARJETAS.md §9). Se crea todo lo válido o nada.
 */
export function ListaPegada({
  mazos,
  mazoInicial,
}: {
  mazos: ReadonlyArray<Pick<MazoEnVista, 'id' | 'nombre' | 'profundidad'>>;
  mazoInicial?: string | null;
}) {
  const router = useRouter();
  const ids = useId();
  const [mazoId, setMazoId] = useState(mazoInicial ?? mazos[0]?.id ?? '');
  const [tipo, setTipo] = useState<'pregunta' | 'ida_y_vuelta'>('pregunta');
  const [texto, setTexto] = useState('');
  const [formatoElegido, setFormatoElegido] = useState<FormatoDeLista | 'detectar'>('detectar');
  const archivo = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [enviando, iniciar] = useTransition();

  const detectado = detectarFormato(texto);
  const formato = formatoElegido === 'detectar' ? detectado : formatoElegido;
  const lineas = leerListaPegada(texto, formato);
  const validas = lineas.filter((l) => l.ok);
  const conError = lineas.filter((l) => !l.ok);
  const demasiadas = validas.length > LIMITE_DE_LINEAS;

  async function abrirArchivo(e: React.ChangeEvent<HTMLInputElement>) {
    const elegido = e.target.files?.[0];
    e.target.value = '';
    if (!elegido) return;
    if (elegido.size > TAMANO_MAXIMO_DE_ARCHIVO) {
      return setError('El archivo pesa más de 1 MB: divídelo en partes.');
    }
    try {
      setTexto((await elegido.text()).replace(/^\uFEFF/, ''));
      setError(null);
    } catch {
      setError('No se pudo leer el archivo. Debe ser texto (UTF-8).');
    }
  }

  function crear() {
    iniciar(async () => {
      try {
        const r = await crearVariosAccion({
          mazoId,
          tipo,
          pares: validas.map(({ frente, reverso }) => ({ frente, reverso })),
        });
        if (!r.ok) return setError(r.mensaje);
        toast.success(
          `${r.valor.tarjetas} ${r.valor.tarjetas === 1 ? 'tarjeta creada' : 'tarjetas creadas'}`,
        );
        router.push(`/mazos/${mazoId}`);
      } catch {
        setError(SIN_CONEXION);
      }
    });
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <Etiqueta htmlFor={`${ids}-mazo`}>Mazo</Etiqueta>
          <Selector id={`${ids}-mazo`} value={mazoId} onChange={(e) => setMazoId(e.target.value)}>
            {mazos.map((m) => (
              <option key={m.id} value={m.id}>
                {'\u2003'.repeat(m.profundidad)}
                {m.nombre}
              </option>
            ))}
          </Selector>
        </div>
        <div>
          <Etiqueta htmlFor={`${ids}-tipo`}>Tipo</Etiqueta>
          <Selector
            id={`${ids}-tipo`}
            value={tipo}
            onChange={(e) => setTipo(e.target.value as typeof tipo)}
          >
            <option value="pregunta">Pregunta y respuesta</option>
            <option value="ida_y_vuelta">Ida y vuelta</option>
          </Selector>
        </div>
      </div>

      <div>
        <div className="flex items-end justify-between gap-3">
          <Etiqueta htmlFor={`${ids}-lista`}>Lista</Etiqueta>
          <Boton
            variante="fantasma"
            className="-mr-2 mb-1"
            onClick={() => archivo.current?.click()}
          >
            <FileTextIcon aria-hidden />
            Abrir archivo .txt
          </Boton>
          <input
            ref={archivo}
            type="file"
            accept=".txt,text/plain"
            className="hidden"
            onChange={abrirArchivo}
            aria-label="Archivo .txt"
          />
        </div>
        <AreaDeTexto
          id={`${ids}-lista`}
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value);
            setError(null);
          }}
          rows={8}
          className="font-mono text-[15px]"
          placeholder={'perro ; dog\ngato ; cat\n\no también:\n\nperro::dog,\ngato::cat'}
          aria-describedby={`${ids}-ayuda`}
        />
        <p id={`${ids}-ayuda`} className="text-secundario mt-1.5 text-[14px]">
          Una tarjeta por línea, como <code className="text-texto">pregunta ; respuesta</code> o{' '}
          <code className="text-texto">pregunta::respuesta,</code>
        </p>
      </div>

      <div className="max-w-sm">
        <Etiqueta htmlFor={`${ids}-formato`}>Formato</Etiqueta>
        <Selector
          id={`${ids}-formato`}
          value={formatoElegido}
          onChange={(e) => setFormatoElegido(e.target.value as typeof formatoElegido)}
        >
          <option value="detectar">
            Detectar{texto.trim() ? ` (${NOMBRE_DEL_FORMATO[detectado]})` : ''}
          </option>
          <option value="punto_y_coma">{NOMBRE_DEL_FORMATO.punto_y_coma}</option>
          <option value="dos_puntos">{NOMBRE_DEL_FORMATO.dos_puntos}</option>
        </Selector>
      </div>

      {lineas.length > 0 && (
        <section aria-labelledby={`${ids}-previa`} aria-live="polite">
          <h2 id={`${ids}-previa`} className="text-[15px] font-semibold">
            {validas.length} {validas.length === 1 ? 'lista para crear' : 'listas para crear'}
            {conError.length > 0 && (
              <span className="text-aviso">
                {' · '}
                {conError.length} {conError.length === 1 ? 'línea se omite' : 'líneas se omiten'}
              </span>
            )}
          </h2>
          {conError.length > 0 && (
            <ul className="text-secundario mt-2 text-[14px]">
              {conError.slice(0, 20).map((l) =>
                l.ok ? null : (
                  <li key={l.linea} className="truncate">
                    Línea {l.linea}: {l.motivo} — «{l.texto}»
                  </li>
                ),
              )}
            </ul>
          )}
          {validas.length > 0 && (
            <ul className="border-borde mt-3 border-t text-[15px]">
              {validas.slice(0, 8).map((l) =>
                l.ok ? (
                  <li
                    key={l.linea}
                    className="border-borde grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] gap-2 border-b py-2"
                  >
                    <span className="truncate">{l.frente}</span>
                    <span className="text-tenue" aria-hidden>
                      {tipo === 'pregunta' ? '→' : '↔'}
                    </span>
                    <span className="truncate">{l.reverso}</span>
                  </li>
                ) : null,
              )}
              {validas.length > 8 && (
                <li className="text-secundario py-2 text-[14px]">Y {validas.length - 8} más.</li>
              )}
            </ul>
          )}
        </section>
      )}

      {demasiadas && (
        <p className="text-peligro text-[15px]">
          Son más de {LIMITE_DE_LINEAS} líneas: pega la lista en partes.
        </p>
      )}
      {error && (
        <p role="alert" className="text-peligro text-[15px]">
          {error}
        </p>
      )}

      <div>
        <Boton
          variante="principal"
          disabled={enviando || validas.length === 0 || demasiadas || !mazoId}
          onClick={crear}
        >
          {validas.length > 0
            ? `Crear ${validas.length * (tipo === 'ida_y_vuelta' ? 2 : 1)} tarjetas`
            : 'Crear tarjetas'}
        </Boton>
      </div>
    </div>
  );
}
