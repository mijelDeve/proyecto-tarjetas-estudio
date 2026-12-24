import { DefaultScheduler, type Grade, State } from 'ts-fsrs';
import type { Programador } from '../aplicacion/puertos/programador';
import type { EstadoDeMemoria, Fase } from '../dominio/estado-de-memoria';
import type { Calificacion } from '../dominio/repaso';

const crearPlanificador = (retencion: number) =>
  DefaultScheduler({ version: 'FSRS-7', desiredRetention: retencion, enableFuzz: false });

type Planificador = Awaited<ReturnType<typeof crearPlanificador>>;
type TarjetaFsrs = Parameters<Planificador['review']>[0]['card'];

const FASE_DE_ESTADO: Record<State, Fase> = {
  [State.New]: 'nueva',
  [State.Learning]: 'aprendizaje',
  [State.Review]: 'repaso',
  [State.Relearning]: 'reaprendizaje',
};
const ESTADO_DE_FASE: Record<Fase, State> = {
  nueva: State.New,
  aprendizaje: State.Learning,
  repaso: State.Review,
  reaprendizaje: State.Relearning,
};

const aEstado = (tarjetaId: string, c: TarjetaFsrs): EstadoDeMemoria => ({
  tarjetaId,
  fase: FASE_DE_ESTADO[c.state as State],
  estabilidad: c.stability,
  estabilidadRapida: c.stabilityFast,
  dificultad: c.difficulty,
  repeticiones: c.reps,
  fallos: c.lapses,
  diasProgramados: c.scheduledDays,
  pasoDeAprendizaje: c.learningStep ?? 0,
  marca: c.scheduleStatus,
  proximoRepasoEn: c.dueAt,
  ultimoRepasoEn: c.lastReviewAt ?? null,
});

/**
 * Adaptador de `ts-fsrs` (v6, modelo FSRS-7). Sin variación aleatoria (TARJETAS.md §7): reproducir
 * el historial da siempre el mismo estado.
 */
class ProgramadorFsrs implements Programador {
  constructor(private readonly fsrs: Planificador) {}

  private tarjeta(estado: EstadoDeMemoria | null, tarjetaId: string, en: Date): TarjetaFsrs {
    if (!estado) return { ...this.fsrs.newCard({ now: en }), cardId: tarjetaId } as TarjetaFsrs;
    return {
      ...this.fsrs.newCard({ now: en }),
      cardId: tarjetaId,
      stability: estado.estabilidad,
      stabilityFast: estado.estabilidadRapida,
      difficulty: estado.dificultad,
      state: ESTADO_DE_FASE[estado.fase],
      scheduleStatus: estado.marca,
      reps: estado.repeticiones,
      lapses: estado.fallos,
      scheduledDays: estado.diasProgramados,
      learningStep: estado.pasoDeAprendizaje,
      dueAt: estado.proximoRepasoEn,
      lastReviewAt: estado.ultimoRepasoEn,
    } as TarjetaFsrs;
  }

  calificar(
    estado: EstadoDeMemoria | null,
    tarjetaId: string,
    calificacion: Calificacion,
    en: Date,
  ) {
    const { card } = this.fsrs.review({
      card: this.tarjeta(estado, tarjetaId, en),
      grade: calificacion as Grade,
      now: en,
    });
    return aEstado(tarjetaId, card);
  }

  previsualizar(estado: EstadoDeMemoria | null, tarjetaId: string, en: Date) {
    const resultado = {} as Record<Calificacion, Date>;
    for (const { grade, card } of this.fsrs.preview({
      card: this.tarjeta(estado, tarjetaId, en),
      now: en,
    })) {
      resultado[grade as unknown as Calificacion] = card.dueAt;
    }
    return resultado;
  }

  recuperabilidad(estado: EstadoDeMemoria, en: Date) {
    if (!estado.ultimoRepasoEn) return 0;
    const transcurridos = this.fsrs.chrono.difference(estado.ultimoRepasoEn, en);
    return this.fsrs.model.forgettingCurve(
      this.tarjeta(estado, estado.tarjetaId, en),
      transcurridos,
    );
  }
}

const planificadores = new Map<number, Promise<Planificador>>();

/** Un planificador por retención deseada, creado una sola vez por proceso. */
export function programadorFsrs(retencion: number): Promise<Programador> {
  let planificador = planificadores.get(retencion);
  if (!planificador) {
    planificador = crearPlanificador(retencion);
    planificadores.set(retencion, planificador);
  }
  return planificador.then((p) => new ProgramadorFsrs(p));
}
