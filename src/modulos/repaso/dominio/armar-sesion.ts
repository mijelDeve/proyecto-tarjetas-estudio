import { enAprendizaje, type Fase } from './estado-de-memoria';

/**
 * La sesión del día (TARJETAS.md §7). El mismo código decide en el servidor qué toca estudiar y,
 * en el dispositivo, qué tarjeta sigue.
 */
export interface Candidata {
  readonly tarjetaId: string;
  readonly contenidoId: string;
  readonly fase: Fase;
  /** `null` en una tarjeta nueva. */
  readonly proximoRepasoEn: Date | null;
  /** Probabilidad de recordarla ahora (0–1). Solo en repasos: ordena el atraso. */
  readonly recuperabilidad: number | null;
  /** Orden de las nuevas: las creadas antes salen antes. */
  readonly orden: number;
}

export interface Limites {
  readonly nuevas: number;
  readonly repasos: number;
  /** Con atraso, las nuevas se pausan salvo que se pida lo contrario. */
  readonly nuevasConAtraso: boolean;
}

/** Lo que ya se estudió hoy: cuenta para los límites y para no repetir contenido. */
export interface HechoHoy {
  readonly nuevas: number;
  readonly repasos: number;
  readonly contenidos: ReadonlySet<string>;
}

export const NADA_HECHO: HechoHoy = { nuevas: 0, repasos: 0, contenidos: new Set() };

export interface EnAprendizaje {
  readonly tarjetaId: string;
  readonly proximoRepasoEn: Date;
}

export interface Sesion {
  /** Tarjetas en orden: primero las de aprendizaje que ya toca ver, luego repasos y nuevas. */
  readonly cola: readonly string[];
  /** En aprendizaje, vuelven más tarde hoy. */
  readonly masTarde: readonly EnAprendizaje[];
  readonly nuevas: number;
  readonly repasos: number;
  /** Repasos vencidos que no caben en el límite de hoy: quedan para los días siguientes. */
  readonly atraso: number;
  /** Las nuevas se pausaron porque hay atraso. */
  readonly nuevasEnPausa: boolean;
}

const porFecha = (a: EnAprendizaje, b: EnAprendizaje) =>
  a.proximoRepasoEn.getTime() - b.proximoRepasoEn.getTime() || (a.tarjetaId < b.tarjetaId ? -1 : 1);

export function armarSesion(
  candidatas: readonly Candidata[],
  momento: { ahora: Date; finDelDia: Date },
  limites: Limites,
  hecho: HechoHoy = NADA_HECHO,
): Sesion {
  const ahora = momento.ahora.getTime();
  const fin = momento.finDelDia.getTime();
  const usados = new Set(hecho.contenidos);

  // 1. Aprendizaje: no cuenta en los límites ni respeta la regla de contenido (ya empezó)
  const aprendizaje = candidatas
    .filter((c) => enAprendizaje(c.fase) && c.proximoRepasoEn && c.proximoRepasoEn.getTime() < fin)
    .map((c) => ({
      tarjetaId: c.tarjetaId,
      contenidoId: c.contenidoId,
      proximoRepasoEn: c.proximoRepasoEn!,
    }))
    .sort(porFecha);
  for (const c of aprendizaje) usados.add(c.contenidoId);
  const ahoraAprendizaje = aprendizaje.filter((c) => c.proximoRepasoEn.getTime() <= ahora);
  const masTarde = aprendizaje.filter((c) => c.proximoRepasoEn.getTime() > ahora);

  // 2. Repasos vencidos hoy: si no caben, primero los de mayor probabilidad de olvido
  const vencidos = candidatas
    .filter((c) => c.fase === 'repaso' && c.proximoRepasoEn && c.proximoRepasoEn.getTime() < fin)
    .sort(
      (a, b) =>
        (a.recuperabilidad ?? 0) - (b.recuperabilidad ?? 0) ||
        a.proximoRepasoEn!.getTime() - b.proximoRepasoEn!.getTime() ||
        (a.tarjetaId < b.tarjetaId ? -1 : 1),
    );
  const cupoDeRepasos = Math.max(0, limites.repasos - hecho.repasos);
  const repasos: string[] = [];
  let elegibles = 0;
  for (const c of vencidos) {
    // Las tarjetas del mismo contenido no aparecen el mismo día
    if (usados.has(c.contenidoId)) continue;
    elegibles++;
    if (repasos.length < cupoDeRepasos) {
      repasos.push(c.tarjetaId);
      usados.add(c.contenidoId);
    }
  }
  const atraso = Math.max(0, elegibles - cupoDeRepasos);

  // 3. Nuevas: en pausa mientras haya atraso, salvo que se haya cambiado
  const nuevasEnPausa = atraso > 0 && !limites.nuevasConAtraso;
  const nuevas: string[] = [];
  if (!nuevasEnPausa) {
    const cupoDeNuevas = Math.max(0, limites.nuevas - hecho.nuevas);
    const candidatasNuevas = candidatas
      .filter((c) => c.fase === 'nueva')
      .sort((a, b) => a.orden - b.orden || (a.tarjetaId < b.tarjetaId ? -1 : 1));
    for (const c of candidatasNuevas) {
      if (nuevas.length >= cupoDeNuevas) break;
      if (usados.has(c.contenidoId)) continue;
      nuevas.push(c.tarjetaId);
      usados.add(c.contenidoId);
    }
  }

  return {
    cola: [...ahoraAprendizaje.map((c) => c.tarjetaId), ...intercalar(repasos, nuevas)],
    masTarde: masTarde.map(({ tarjetaId, proximoRepasoEn }) => ({ tarjetaId, proximoRepasoEn })),
    nuevas: nuevas.length,
    repasos: repasos.length,
    atraso,
    nuevasEnPausa,
  };
}

/** Reparte las nuevas de forma pareja entre los repasos. */
export function intercalar<T>(repasos: readonly T[], nuevas: readonly T[]): T[] {
  const conPosicion = [
    ...repasos.map((valor, i) => ({ valor, lugar: (i + 1) / (repasos.length + 1), tipo: 0 })),
    ...nuevas.map((valor, i) => ({ valor, lugar: (i + 1) / (nuevas.length + 1), tipo: 1 })),
  ];
  return conPosicion.sort((a, b) => a.lugar - b.lugar || a.tipo - b.tipo).map((x) => x.valor);
}

/** Sin más cola, una fallada se adelanta si vuelve dentro de este margen. */
export const ADELANTO_MAXIMO_MS = 20 * 60_000;

/**
 * Qué tarjeta sigue durante la sesión: primero una de aprendizaje que ya toca ver; luego la cola;
 * y al final las falladas que vuelven pronto, para que vuelvan dentro de la misma sesión. Las que
 * vuelven más tarde quedan para cuando toque: `null` significa «por ahora, nada».
 */
export function siguienteTarjeta(
  cola: readonly string[],
  masTarde: readonly EnAprendizaje[],
  ahora: Date,
  adelantoMs = ADELANTO_MAXIMO_MS,
): string | null {
  const primera = [...masTarde].sort(porFecha)[0];
  if (primera && primera.proximoRepasoEn.getTime() <= ahora.getTime()) return primera.tarjetaId;
  if (cola[0] !== undefined) return cola[0];
  if (primera && primera.proximoRepasoEn.getTime() - ahora.getTime() <= adelantoMs) {
    return primera.tarjetaId;
  }
  return null;
}

/** Tiempo estimado: promedio reciente por tarjeta; sin historial, 15 segundos. */
export const SEGUNDOS_SIN_HISTORIAL = 15;

export function tiempoEstimadoMs(tarjetas: number, promedioMs: number | null): number {
  return tarjetas * (promedioMs ?? SEGUNDOS_SIN_HISTORIAL * 1000);
}
