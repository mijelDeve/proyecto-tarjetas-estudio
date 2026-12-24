/**
 * Completar espacios (TARJETAS.md §6): `La capital de {{1::Perú}} es {{2::Lima}}`.
 * Se acepta también la forma de Anki `{{c1::Perú}}` y una pista opcional `{{1::Perú::país}}`.
 * Varios espacios con el mismo número se ocultan juntos.
 */
const ESPACIO = /\{\{c?(\d{1,3})::([\s\S]*?)(?:::([\s\S]*?))?\}\}/g;

export interface Espacio {
  readonly numero: number;
  readonly texto: string;
  readonly pista: string | null;
}

export function espaciosDe(texto: string): Espacio[] {
  return [...texto.matchAll(ESPACIO)].map((m) => ({
    numero: Number(m[1]),
    texto: m[2] ?? '',
    pista: m[3]?.trim() || null,
  }));
}

/** Los números de espacio distintos, en orden: cada uno es una tarjeta. El 0 no cuenta. */
export function numerosDeEspacios(texto: string): number[] {
  return [...new Set(espaciosDe(texto).map((e) => e.numero))]
    .filter((n) => n > 0)
    .sort((a, b) => a - b);
}

/** El número que tendría un espacio nuevo: uno más que el mayor. */
export function siguienteNumero(texto: string): number {
  return Math.max(0, ...numerosDeEspacios(texto)) + 1;
}

/**
 * Cómo se ve un espacio al estudiar la tarjeta del número `activo`:
 * - `oculto`: el espacio que se pregunta, antes de revelar.
 * - `revelado`: el mismo, después de revelar (resaltado).
 * - `normal`: los demás espacios, que se leen como texto.
 */
export type Aspecto = 'oculto' | 'revelado' | 'normal';

/**
 * Reemplaza cada espacio usando `dibujar`. El texto de alrededor queda igual. Para la vista previa
 * del formulario, `activo = null` muestra todos los espacios resaltados.
 */
export function reemplazarEspacios(
  texto: string,
  activo: number | null,
  revelado: boolean,
  dibujar: (espacio: Espacio, aspecto: Aspecto) => string,
): string {
  return texto.replace(ESPACIO, (_, numero: string, contenido: string, pista?: string) => {
    const espacio = { numero: Number(numero), texto: contenido, pista: pista?.trim() || null };
    if (activo !== null && espacio.numero !== activo) return dibujar(espacio, 'normal');
    return dibujar(espacio, revelado ? 'revelado' : 'oculto');
  });
}

/**
 * Envuelve lo seleccionado en un espacio. `mismo` reutiliza el último número (para ocultar dos
 * partes juntas); si no, usa el siguiente libre. Devuelve el texto y dónde queda la selección.
 */
export function envolverEnEspacio(
  texto: string,
  inicio: number,
  fin: number,
  mismo = false,
): { texto: string; inicio: number; fin: number; numero: number } {
  const numeros = numerosDeEspacios(texto);
  const numero = mismo && numeros.length > 0 ? Math.max(...numeros) : siguienteNumero(texto);
  const desde = Math.max(0, Math.min(inicio, fin));
  const hasta = Math.min(texto.length, Math.max(inicio, fin));
  const elegido = texto.slice(desde, hasta) || '…';
  const apertura = `{{${numero}::`;
  const nuevo = `${texto.slice(0, desde)}${apertura}${elegido}}}${texto.slice(hasta)}`;
  return {
    texto: nuevo,
    inicio: desde + apertura.length,
    fin: desde + apertura.length + elegido.length,
    numero,
  };
}
