/**
 * Protección de red sin login (TARJETAS.md §11). Quien llega a la app puede usarla, así que:
 *   - Solo se aceptan los `Host` configurados: evita que una página ajena use DNS rebinding.
 *   - Una escritura solo se acepta si su `Origin` es el de la app: otra página abierta en el
 *     navegador no puede modificar los datos.
 * Sin dependencias: se prueba sola y la usa `src/proxy.ts`.
 */

/** Nombres que solo llegan desde la propia máquina: siempre permitidos (healthcheck, desarrollo). */
const LOCALES = ['localhost', '127.0.0.1', '[::1]'];

const LECTURAS = new Set(['GET', 'HEAD', 'OPTIONS']);

export type RechazoDeRed =
  | { readonly motivo: 'host'; readonly estado: 400; readonly mensaje: string }
  | { readonly motivo: 'origen'; readonly estado: 403; readonly mensaje: string };

/** `HOSTS_PERMITIDOS=tarjetas.casa,100.64.0.10`: nombres o IP, sin puerto, separados por comas. */
export function hostsPermitidos(variable: string | undefined): ReadonlySet<string> {
  const configurados = (variable ?? '')
    .split(',')
    .map((h) => h.trim().toLowerCase())
    .filter(Boolean);
  return new Set([...LOCALES, ...configurados]);
}

/** El nombre de un `Host` sin el puerto: `100.64.0.10:3700` → `100.64.0.10`, `[::1]:3700` → `[::1]`. */
export function nombreDelHost(host: string): string {
  const limpio = host.trim().toLowerCase();
  if (limpio.startsWith('[')) return limpio.slice(0, limpio.indexOf(']') + 1);
  const dosPuntos = limpio.lastIndexOf(':');
  return dosPuntos === -1 ? limpio : limpio.slice(0, dosPuntos);
}

interface Peticion {
  readonly metodo: string;
  readonly host: string | null;
  readonly origen: string | null;
}

/** `null` si la petición se acepta; si no, por qué se rechaza. */
export function revisarPeticion(
  { metodo, host, origen }: Peticion,
  permitidos: ReadonlySet<string>,
): RechazoDeRed | null {
  if (!host || !permitidos.has(nombreDelHost(host))) {
    return { motivo: 'host', estado: 400, mensaje: 'Host no permitido.' };
  }
  if (LECTURAS.has(metodo.toUpperCase())) return null;

  // Toda escritura desde un navegador trae Origin. Sin él, o con otro, se rechaza.
  if (!origen || !mismoOrigen(origen, host)) {
    return { motivo: 'origen', estado: 403, mensaje: 'Origen no permitido.' };
  }
  return null;
}

function mismoOrigen(origen: string, host: string): boolean {
  try {
    const url = new URL(origen);
    return (
      (url.protocol === 'http:' || url.protocol === 'https:') && url.host === host.toLowerCase()
    );
  } catch {
    return false; // `null`, o un valor que no es una URL
  }
}
