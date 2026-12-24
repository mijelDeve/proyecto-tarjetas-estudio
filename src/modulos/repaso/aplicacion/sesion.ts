import { exito, type Resultado } from '@/compartido/dominio/resultado';
import { validarAjustes, type Ajustes, type ErrorDeAjustes } from '../dominio/ajustes';
import {
  armarSesion,
  tiempoEstimadoMs,
  type Candidata,
  type HechoHoy,
  type Sesion,
} from '../dominio/armar-sesion';
import { hoy } from '../dominio/dia-de-estudio';
import type { Calificacion } from '../dominio/repaso';
import type { DependenciasDeRepaso } from './dependencias';
import type { Programador } from './puertos/programador';
import type { ContenidoParaEstudiar, TarjetaCandidata } from './puertos/repositorio-de-repasos';

export interface TarjetaDeSesion extends ContenidoParaEstudiar {
  readonly fase: Candidata['fase'];
  readonly proximoRepasoEn: Date | null;
  readonly previsualizacion: Record<Calificacion, Date>;
}

export interface ResumenDeSesion {
  readonly total: number;
  readonly nuevas: number;
  readonly repasos: number;
  readonly aprendizaje: number;
  readonly atraso: number;
  readonly nuevasEnPausa: boolean;
  readonly estimadoMs: number;
}

const aCandidata =
  (programador: Programador, ahora: Date) =>
  (t: TarjetaCandidata): Candidata => ({
    tarjetaId: t.tarjetaId,
    contenidoId: t.contenidoId,
    fase: t.estado?.fase ?? 'nueva',
    proximoRepasoEn: t.estado?.proximoRepasoEn ?? null,
    recuperabilidad:
      t.estado?.fase === 'repaso' ? programador.recuperabilidad(t.estado, ahora) : null,
    orden: t.creadaEn.getTime(),
  });

function resumen(sesion: Sesion, promedioMs: number | null): ResumenDeSesion {
  const aprendizaje = sesion.cola.length - sesion.nuevas - sesion.repasos + sesion.masTarde.length;
  const total = sesion.cola.length + sesion.masTarde.length;
  return {
    total,
    nuevas: sesion.nuevas,
    repasos: sesion.repasos,
    aprendizaje,
    atraso: sesion.atraso,
    nuevasEnPausa: sesion.nuevasEnPausa,
    estimadoMs: tiempoEstimadoMs(total, promedioMs),
  };
}

async function preparar(deps: DependenciasDeRepaso, mazoIds: readonly string[]) {
  const ahora = deps.reloj.ahora();
  const ajustes = await deps.repasos.ajustes();
  const dia = hoy(ahora, ajustes);
  const [programador, tarjetas, hechoCrudo, promedioMs] = await Promise.all([
    deps.programador(ajustes.retencion),
    deps.repasos.candidatas(mazoIds),
    deps.repasos.hechoDesde(dia.inicio),
    deps.repasos.duracionPromedioMs(),
  ]);
  const hecho: HechoHoy = { ...hechoCrudo, contenidos: new Set(hechoCrudo.contenidos) };
  const limites = {
    nuevas: ajustes.limiteNuevas,
    repasos: ajustes.limiteRepasos,
    nuevasConAtraso: ajustes.nuevasConAtraso,
  };
  return { ahora, ajustes, dia, programador, tarjetas, hecho, promedioMs, limites };
}

/** La sesión del día de esos mazos (un mazo incluye sus submazos: lo resuelve quien llama). */
export async function sesionDelDia(deps: DependenciasDeRepaso, mazoIds: readonly string[]) {
  const p = await preparar(deps, mazoIds);
  const porId = new Map(p.tarjetas.map((t) => [t.tarjetaId, t]));
  const sesion = armarSesion(
    p.tarjetas.map(aCandidata(p.programador, p.ahora)),
    { ahora: p.ahora, finDelDia: p.dia.fin },
    p.limites,
    p.hecho,
  );
  const ids = [...sesion.cola, ...sesion.masTarde.map((m) => m.tarjetaId)];
  const contenidos = new Map((await deps.repasos.paraEstudiar(ids)).map((c) => [c.tarjetaId, c]));
  const tarjeta = (id: string): TarjetaDeSesion | null => {
    const c = contenidos.get(id);
    const estado = porId.get(id)?.estado ?? null;
    if (!c) return null;
    return {
      ...c,
      fase: estado?.fase ?? 'nueva',
      proximoRepasoEn: estado?.proximoRepasoEn ?? null,
      previsualizacion: p.programador.previsualizar(estado, id, p.ahora),
    };
  };
  return {
    finDelDia: p.dia.fin,
    cola: sesion.cola.map(tarjeta).filter((t): t is TarjetaDeSesion => t !== null),
    masTarde: sesion.masTarde
      .map((m) => tarjeta(m.tarjetaId))
      .filter((t): t is TarjetaDeSesion => t !== null),
    resumen: resumen(sesion, p.promedioMs),
  };
}

/** Para Hoy: el total de todos los mazos y lo pendiente de cada grupo (un mazo con sus submazos). */
export async function resumenDeHoy(
  deps: DependenciasDeRepaso,
  todos: readonly string[],
  grupos: ReadonlyArray<{ mazoId: string; ids: readonly string[] }>,
) {
  const p = await preparar(deps, todos);
  const candidatas = p.tarjetas.map(aCandidata(p.programador, p.ahora));
  const mazoDe = new Map(p.tarjetas.map((t) => [t.tarjetaId, t.mazoId]));
  const momento = { ahora: p.ahora, finDelDia: p.dia.fin };
  const general = armarSesion(candidatas, momento, p.limites, p.hecho);
  const porMazo = grupos.map(({ mazoId, ids }) => {
    const incluidos = new Set(ids);
    const sesion = armarSesion(
      candidatas.filter((c) => incluidos.has(mazoDe.get(c.tarjetaId)!)),
      momento,
      p.limites,
      p.hecho,
    );
    return { mazoId, pendientes: sesion.cola.length + sesion.masTarde.length };
  });
  // Mañana: lo que tocaría si se empezara al inicio del próximo día, sin nada hecho
  const manana = armarSesion(
    candidatas,
    { ahora: p.dia.fin, finDelDia: new Date(p.dia.fin.getTime() + 24 * 3_600_000) },
    p.limites,
  );
  return {
    resumen: resumen(general, p.promedioMs),
    porMazo,
    hechoHoy: p.hecho.nuevas + p.hecho.repasos,
    manana: {
      tarjetas: manana.cola.length + manana.masTarde.length,
      estimadoMs: tiempoEstimadoMs(manana.cola.length + manana.masTarde.length, p.promedioMs),
    },
  };
}

export function leerAjustes(deps: DependenciasDeRepaso): Promise<Ajustes> {
  return deps.repasos.ajustes();
}

export async function guardarAjustes(
  deps: DependenciasDeRepaso,
  ajustes: Ajustes,
): Promise<Resultado<Ajustes, ErrorDeAjustes>> {
  const valido = validarAjustes(ajustes);
  if (!valido.ok) return valido;
  await deps.repasos.guardarAjustes(valido.valor);
  return exito(valido.valor);
}

/** Con atraso, las nuevas se pausan; esto lo cambia (TARJETAS.md §7, «Atrasos»). */
export async function cambiarNuevasConAtraso(deps: DependenciasDeRepaso, permitir: boolean) {
  const actuales = await deps.repasos.ajustes();
  await deps.repasos.guardarAjustes({ ...actuales, nuevasConAtraso: permitir });
  return exito(null);
}
