import { errorDeNegocio, textoOpcional } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { numerosDeEspacios } from './espacios';
import type { ErrorDeTarjetas } from './errores';

/**
 * El contenido es lo que escribo; la tarjeta es lo que repaso (TARJETAS.md §5).
 * Un contenido de ida y vuelta genera dos tarjetas, cada una con su propio avance.
 */
export const TIPOS = ['pregunta', 'ida_y_vuelta', 'completar'] as const;
export type Tipo = (typeof TIPOS)[number];

export const NOMBRE_DEL_TIPO: Record<Tipo, string> = {
  pregunta: 'Pregunta y respuesta',
  ida_y_vuelta: 'Ida y vuelta',
  completar: 'Completar espacios',
};

export const ESTADOS = ['activa', 'pausada', 'retirada'] as const;
export type EstadoDeTarjeta = (typeof ESTADOS)[number];

/** Límites de texto: suficientes para una tarjeta, evitan pegar un libro por error. */
export const LIMITE_DE_LADO = 10_000;
export const LIMITE_DE_EXTRA = 5_000;

export interface Contenido {
  readonly id: string;
  readonly mazoId: string;
  readonly tipo: Tipo;
  readonly frente: string;
  readonly reverso: string;
  readonly notaExtra: string | null;
  readonly creadoEn: Date;
  readonly actualizadoEn: Date;
  readonly eliminadoEn: Date | null;
}

export interface Tarjeta {
  readonly id: string;
  readonly contenidoId: string;
  /** `frente`; `ida` y `vuelta`; o `espacio-N`. Junto con `contenidoId`, es única. */
  readonly variante: string;
  readonly estado: EstadoDeTarjeta;
  readonly creadaEn: Date;
  readonly actualizadaEn: Date;
}

export interface DatosDeContenido {
  readonly mazoId: string;
  readonly tipo: Tipo;
  readonly frente: string;
  readonly reverso: string;
  readonly notaExtra?: string | null;
}

/** Las tarjetas que genera un contenido, según su tipo y su texto. */
export function variantesDe(tipo: Tipo, frente: string): string[] {
  switch (tipo) {
    case 'pregunta':
      return ['frente'];
    case 'ida_y_vuelta':
      return ['ida', 'vuelta'];
    case 'completar':
      return numerosDeEspacios(frente).map((n) => `espacio-${n}`);
  }
}

/** Número del espacio de una variante `espacio-N`, o `null`. */
export function numeroDeVariante(variante: string): number | null {
  const m = /^espacio-(\d+)$/.exec(variante);
  return m ? Number(m[1]) : null;
}

/** Valida y limpia el texto. El reverso puede quedar vacío solo al completar espacios. */
export function validarContenido(
  datos: DatosDeContenido,
): Resultado<Required<DatosDeContenido>, ErrorDeTarjetas> {
  const frente = datos.frente.trim();
  const reverso = datos.reverso.trim();
  const notaExtra = textoOpcional(datos.notaExtra);
  if (frente === '') {
    return fallo(errorDeNegocio('frente_vacio', 'Escribe el frente de la tarjeta.', 'frente'));
  }
  if (frente.length > LIMITE_DE_LADO) {
    return fallo(errorDeNegocio('texto_largo', 'El frente es demasiado largo.', 'frente'));
  }
  if (reverso.length > LIMITE_DE_LADO) {
    return fallo(errorDeNegocio('texto_largo', 'El reverso es demasiado largo.', 'reverso'));
  }
  if (notaExtra && notaExtra.length > LIMITE_DE_EXTRA) {
    return fallo(errorDeNegocio('texto_largo', 'La nota extra es demasiado larga.', 'notaExtra'));
  }
  if (datos.tipo === 'completar') {
    if (numerosDeEspacios(frente).length === 0) {
      return fallo(
        errorDeNegocio(
          'sin_espacios',
          'Marca al menos un espacio: selecciona el texto y toca «Espacio».',
          'frente',
        ),
      );
    }
  } else if (reverso === '') {
    return fallo(errorDeNegocio('reverso_vacio', 'Escribe el reverso de la tarjeta.', 'reverso'));
  }
  return exito({ mazoId: datos.mazoId, tipo: datos.tipo, frente, reverso, notaExtra });
}

/**
 * Qué cambia en las tarjetas al guardar un contenido (TARJETAS.md §6, «Al editar»):
 * - Corregir texto conserva las tarjetas y su avance.
 * - Una variante nueva nace como tarjeta nueva.
 * - Una variante que desaparece pasa a `retirada` y conserva su historial.
 * - Una variante retirada que reaparece se reactiva.
 */
export interface PlanDeTarjetas {
  readonly crear: readonly string[];
  readonly retirar: readonly Tarjeta[];
  readonly reactivar: readonly Tarjeta[];
}

export function planDeTarjetas(
  existentes: readonly Tarjeta[],
  variantes: readonly string[],
): PlanDeTarjetas {
  const deseadas = new Set(variantes);
  const porVariante = new Map(existentes.map((t) => [t.variante, t]));
  return {
    crear: variantes.filter((v) => !porVariante.has(v)),
    retirar: existentes.filter((t) => !deseadas.has(t.variante) && t.estado !== 'retirada'),
    reactivar: existentes.filter((t) => deseadas.has(t.variante) && t.estado === 'retirada'),
  };
}

/** Para avisar de un posible duplicado: sin mayúsculas, espacios repetidos ni formato básico. */
export function normalizarParaComparar(texto: string): string {
  return texto
    .toLocaleLowerCase('es')
    .replace(/[*_`~#>]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Texto sin formato para listas: los espacios muestran su contenido y se quita el Markdown. */
export function textoPlano(texto: string): string {
  return texto
    .replace(/\{\{c?\d{1,3}::([\s\S]*?)(?:::[\s\S]*?)?\}\}/g, '$1')
    .replace(/```[\s\S]*?```/g, ' [código] ')
    .replace(/!\[[^\]]*\]\([^)]*\)/g, ' [imagen] ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    .replace(/[*_`~#>|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
