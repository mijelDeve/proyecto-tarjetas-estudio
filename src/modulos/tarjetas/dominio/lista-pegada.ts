/**
 * Pegar o importar una lista de tarjetas, una por línea (TARJETAS.md §9, Crear). Dos formatos:
 *
 *   - `pregunta ; respuesta`   (el de la especificación)
 *   - `pregunta::respuesta,`   (pedido aparte: cada línea termina en coma; la última puede no tenerla)
 *
 * Se separa en el **primer** separador, así la respuesta puede contener más `;` o `::`. En el
 * formato `::`, solo se quita la coma final de la línea: las comas dentro del texto se conservan.
 */
export type LineaPegada =
  | { readonly linea: number; readonly ok: true; readonly frente: string; readonly reverso: string }
  | { readonly linea: number; readonly ok: false; readonly texto: string; readonly motivo: string };

export const FORMATOS_DE_LISTA = ['punto_y_coma', 'dos_puntos'] as const;
export type FormatoDeLista = (typeof FORMATOS_DE_LISTA)[number];

export const SEPARADOR: Record<FormatoDeLista, string> = {
  punto_y_coma: ';',
  dos_puntos: '::',
};

export const LIMITE_DE_LINEAS = 500;

const lineasConTexto = (texto: string) =>
  texto
    .split(/\r?\n/)
    .map((crudo, i) => ({ crudo: crudo.trim(), linea: i + 1 }))
    .filter(({ crudo }) => crudo !== '');

/** El formato que usa la mayoría de las líneas. Ante la duda, el de punto y coma. */
export function detectarFormato(texto: string): FormatoDeLista {
  let dosPuntos = 0;
  let puntoYComa = 0;
  for (const { crudo } of lineasConTexto(texto)) {
    const conDosPuntos = crudo.indexOf('::');
    const conPuntoYComa = crudo.indexOf(';');
    if (conDosPuntos === -1 && conPuntoYComa === -1) continue;
    // El separador es el que aparece primero en la línea
    if (conPuntoYComa === -1 || (conDosPuntos !== -1 && conDosPuntos < conPuntoYComa)) dosPuntos++;
    else puntoYComa++;
  }
  return dosPuntos > puntoYComa ? 'dos_puntos' : 'punto_y_coma';
}

export function leerListaPegada(
  texto: string,
  formato: FormatoDeLista = detectarFormato(texto),
): LineaPegada[] {
  const separador = SEPARADOR[formato];
  return lineasConTexto(texto).map(({ crudo, linea }): LineaPegada => {
    const limpio = formato === 'dos_puntos' ? crudo.replace(/\s*,$/, '') : crudo;
    const corte = limpio.indexOf(separador);
    if (corte === -1) return { linea, ok: false, texto: crudo, motivo: `Falta el «${separador}»` };
    const frente = limpio.slice(0, corte).trim();
    const reverso = limpio.slice(corte + separador.length).trim();
    if (!frente) return { linea, ok: false, texto: crudo, motivo: 'Falta la pregunta' };
    if (!reverso) return { linea, ok: false, texto: crudo, motivo: 'Falta la respuesta' };
    return { linea, ok: true, frente, reverso };
  });
}
