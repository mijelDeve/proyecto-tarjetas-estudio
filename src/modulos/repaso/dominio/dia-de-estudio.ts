/**
 * El día de estudio (TARJETAS.md §7): en la zona horaria de la app, y cambia a la hora indicada
 * (por defecto 04:00), no a medianoche. Estudiar a la 01:30 cuenta para el día anterior.
 * Sin librerías: usa `Intl`, que es parte del lenguaje.
 */
export interface ConfiguracionDelDia {
  readonly zonaHoraria: string;
  /** Hora local (0–23) en la que empieza un nuevo día de estudio. */
  readonly horaDeCambio: number;
}

interface PartesLocales {
  anio: number;
  mes: number;
  dia: number;
  hora: number;
  minuto: number;
  segundo: number;
}

const formatos = new Map<string, Intl.DateTimeFormat>();

function formato(zona: string): Intl.DateTimeFormat {
  let f = formatos.get(zona);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: zona,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatos.set(zona, f);
  }
  return f;
}

export function partesLocales(instante: Date, zona: string): PartesLocales {
  const partes = Object.fromEntries(
    formato(zona)
      .formatToParts(instante)
      .map((p) => [p.type, p.value]),
  );
  return {
    anio: Number(partes.year),
    mes: Number(partes.month),
    dia: Number(partes.day),
    hora: Number(partes.hour) % 24,
    minuto: Number(partes.minute),
    segundo: Number(partes.second),
  };
}

/** Minutos que la zona está adelantada respecto de UTC en ese instante (Lima: -300). */
function desfase(instante: Date, zona: string): number {
  const p = partesLocales(instante, zona);
  const comoUtc = Date.UTC(p.anio, p.mes - 1, p.dia, p.hora, p.minuto, p.segundo);
  return Math.round((comoUtc - Math.floor(instante.getTime() / 1000) * 1000) / 60_000);
}

/** El instante en que el reloj de la zona marca esa fecha y hora. */
export function instanteLocal(
  anio: number,
  mes: number,
  dia: number,
  hora: number,
  zona: string,
): Date {
  const ingenuo = Date.UTC(anio, mes - 1, dia, hora);
  // Dos pasadas bastan para acertar también cerca de un cambio de horario
  let resultado = ingenuo - desfase(new Date(ingenuo), zona) * 60_000;
  resultado = ingenuo - desfase(new Date(resultado), zona) * 60_000;
  return new Date(resultado);
}

const dosDigitos = (n: number) => String(n).padStart(2, '0');

/** `2026-12-23`: el día de estudio al que pertenece el instante. */
export function diaDeEstudio(instante: Date, config: ConfiguracionDelDia): string {
  const p = partesLocales(instante, config.zonaHoraria);
  const fecha = new Date(Date.UTC(p.anio, p.mes - 1, p.dia));
  if (p.hora < config.horaDeCambio) fecha.setUTCDate(fecha.getUTCDate() - 1);
  return `${fecha.getUTCFullYear()}-${dosDigitos(fecha.getUTCMonth() + 1)}-${dosDigitos(fecha.getUTCDate())}`;
}

/** Inicio (incluido) y fin (excluido) de un día de estudio. */
export function limitesDelDia(
  dia: string,
  config: ConfiguracionDelDia,
): { inicio: Date; fin: Date } {
  const [anio, mes, d] = dia.split('-').map(Number) as [number, number, number];
  const siguiente = new Date(Date.UTC(anio, mes - 1, d + 1));
  return {
    inicio: instanteLocal(anio, mes, d, config.horaDeCambio, config.zonaHoraria),
    fin: instanteLocal(
      siguiente.getUTCFullYear(),
      siguiente.getUTCMonth() + 1,
      siguiente.getUTCDate(),
      config.horaDeCambio,
      config.zonaHoraria,
    ),
  };
}

/** Los límites del día de estudio que contiene `instante`. */
export function hoy(instante: Date, config: ConfiguracionDelDia) {
  return {
    dia: diaDeEstudio(instante, config),
    ...limitesDelDia(diaDeEstudio(instante, config), config),
  };
}

/** ¿La zona horaria existe? */
export function zonaValida(zona: string): boolean {
  try {
    formato(zona);
    return true;
  } catch {
    return false;
  }
}
