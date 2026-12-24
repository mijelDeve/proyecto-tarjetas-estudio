import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import type { Reloj } from '@/compartido/dominio/reloj';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  normalizarParaComparar,
  planDeTarjetas,
  validarContenido,
  variantesDe,
  type Contenido,
  type DatosDeContenido,
  type Tarjeta,
  type Tipo,
} from '../dominio/contenido';
import type { ErrorDeTarjetas } from '../dominio/errores';
import { LIMITE_DE_LINEAS } from '../dominio/lista-pegada';
import type {
  ContenidoConTarjetas,
  HistorialDeRepasos,
  MazoDisponible,
  ParecidoEncontrado,
  RepositorioDeContenidos,
} from './puertos';

export interface DependenciasDeTarjetas {
  readonly contenidos: RepositorioDeContenidos;
  readonly repasos: HistorialDeRepasos;
  readonly mazoDisponible: MazoDisponible;
  readonly reloj: Reloj;
  readonly nuevoId: () => string;
}

const noEncontrado = () =>
  fallo(errorDeNegocio('contenido_no_encontrado', 'Esta tarjeta ya no existe.') as ErrorDeTarjetas);

const mazoNoDisponible = () =>
  fallo(
    errorDeNegocio(
      'mazo_no_disponible',
      'Ese mazo ya no está disponible. Elige otro.',
      'mazoId',
    ) as ErrorDeTarjetas,
  );

function nuevasTarjetas(
  deps: DependenciasDeTarjetas,
  contenidoId: string,
  variantes: readonly string[],
  ahora: Date,
): Tarjeta[] {
  return variantes.map((variante) => ({
    id: deps.nuevoId(),
    contenidoId,
    variante,
    estado: 'activa',
    creadaEn: ahora,
    actualizadaEn: ahora,
  }));
}

function armar(
  deps: DependenciasDeTarjetas,
  datos: Required<DatosDeContenido>,
  ahora: Date,
): ContenidoConTarjetas {
  const contenido: Contenido = {
    id: deps.nuevoId(),
    ...datos,
    creadoEn: ahora,
    actualizadoEn: ahora,
    eliminadoEn: null,
  };
  return {
    contenido,
    tarjetas: nuevasTarjetas(deps, contenido.id, variantesDe(datos.tipo, datos.frente), ahora),
  };
}

export async function crearContenido(
  deps: DependenciasDeTarjetas,
  datos: DatosDeContenido,
): Promise<Resultado<{ id: string; tarjetas: number }, ErrorDeTarjetas>> {
  const valido = validarContenido(datos);
  if (!valido.ok) return valido;
  if (!(await deps.mazoDisponible(valido.valor.mazoId))) return mazoNoDisponible();
  const item = armar(deps, valido.valor, deps.reloj.ahora());
  await deps.contenidos.crear([item]);
  return exito({ id: item.contenido.id, tarjetas: item.tarjetas.length });
}

/** Crea una lista pegada (`pregunta ; respuesta`). Todo lo confirmado o nada. */
export async function crearVarios(
  deps: DependenciasDeTarjetas,
  datos: {
    mazoId: string;
    tipo: Exclude<Tipo, 'completar'>;
    pares: ReadonlyArray<{ frente: string; reverso: string }>;
  },
): Promise<Resultado<{ contenidos: number; tarjetas: number }, ErrorDeTarjetas>> {
  if (datos.pares.length === 0 || datos.pares.length > LIMITE_DE_LINEAS) {
    return fallo(
      errorDeNegocio(
        'lista_vacia',
        `Pega entre 1 y ${LIMITE_DE_LINEAS} líneas, una tarjeta por línea.`,
      ),
    );
  }
  const validos: Required<DatosDeContenido>[] = [];
  for (const par of datos.pares) {
    const r = validarContenido({ mazoId: datos.mazoId, tipo: datos.tipo, ...par });
    if (!r.ok) return r;
    validos.push(r.valor);
  }
  if (!(await deps.mazoDisponible(datos.mazoId))) return mazoNoDisponible();
  const ahora = deps.reloj.ahora();
  // Un milisegundo entre cada uno: las tarjetas nuevas se estudian en el orden de la lista
  const items = validos.map((v, i) => armar(deps, v, new Date(ahora.getTime() + i)));
  await deps.contenidos.crear(items);
  return exito({
    contenidos: items.length,
    tarjetas: items.reduce((n, i) => n + i.tarjetas.length, 0),
  });
}

/**
 * Guarda los cambios de un contenido (TARJETAS.md §6, «Al editar»). Corregir el texto conserva el
 * avance; los espacios nuevos crean tarjetas y los que desaparecen se retiran con su historial.
 * El tipo solo cambia si aún no hay repasos; si los hay, se ofrece duplicar.
 */
export async function editarContenido(
  deps: DependenciasDeTarjetas,
  id: string,
  datos: DatosDeContenido,
): Promise<
  Resultado<{ creadas: number; retiradas: number; reactivadas: number }, ErrorDeTarjetas>
> {
  const valido = validarContenido(datos);
  if (!valido.ok) return valido;
  const actual = await deps.contenidos.buscar(id);
  if (!actual || actual.contenido.eliminadoEn) return noEncontrado();
  if (
    valido.valor.mazoId !== actual.contenido.mazoId &&
    !(await deps.mazoDisponible(valido.valor.mazoId))
  ) {
    return mazoNoDisponible();
  }

  const ahora = deps.reloj.ahora();
  const contenido: Contenido = { ...actual.contenido, ...valido.valor, actualizadoEn: ahora };
  const variantes = variantesDe(contenido.tipo, contenido.frente);

  if (contenido.tipo !== actual.contenido.tipo) {
    if (await deps.repasos.tieneRepasos(id)) {
      return fallo(
        errorDeNegocio(
          'tipo_con_repasos',
          'Esta tarjeta ya tiene repasos: su tipo no se cambia. Puedes duplicarla con otro tipo.',
          'tipo',
        ),
      );
    }
    const crear = nuevasTarjetas(deps, id, variantes, ahora);
    await deps.contenidos.guardar({
      contenido,
      crear,
      estados: [],
      eliminar: actual.tarjetas.map((t) => t.id),
    });
    return exito({ creadas: crear.length, retiradas: 0, reactivadas: 0 });
  }

  const plan = planDeTarjetas(actual.tarjetas, variantes);
  const crear = nuevasTarjetas(deps, id, plan.crear, ahora);
  await deps.contenidos.guardar({
    contenido,
    crear,
    estados: [
      ...plan.retirar.map((t) => ({ id: t.id, estado: 'retirada' as const })),
      ...plan.reactivar.map((t) => ({ id: t.id, estado: 'activa' as const })),
    ],
    eliminar: [],
  });
  return exito({
    creadas: crear.length,
    retiradas: plan.retirar.length,
    reactivadas: plan.reactivar.length,
  });
}

/** Copia el contenido con otro tipo, como tarjetas nuevas y sin avance. */
export async function duplicarContenido(
  deps: DependenciasDeTarjetas,
  id: string,
  datos: DatosDeContenido,
): Promise<Resultado<{ id: string; tarjetas: number }, ErrorDeTarjetas>> {
  const actual = await deps.contenidos.buscar(id);
  if (!actual || actual.contenido.eliminadoEn) return noEncontrado();
  return crearContenido(deps, datos);
}

/** Pausa o reanuda todas las tarjetas vigentes del contenido. Las retiradas no cambian. */
export async function pausarContenido(
  deps: DependenciasDeTarjetas,
  id: string,
  pausar: boolean,
): Promise<Resultado<{ cambiadas: number }, ErrorDeTarjetas>> {
  const actual = await deps.contenidos.buscar(id);
  if (!actual || actual.contenido.eliminadoEn) return noEncontrado();
  const [desde, hacia] = pausar
    ? (['activa', 'pausada'] as const)
    : (['pausada', 'activa'] as const);
  const cambios = actual.tarjetas
    .filter((t) => t.estado === desde)
    .map((t) => ({ id: t.id, estado: hacia }));
  await deps.contenidos.cambiarEstados(cambios);
  return exito({ cambiadas: cambios.length });
}

/** Lo marca como eliminado: deja de verse y de estudiarse, pero sus repasos se conservan. */
export async function eliminarContenido(
  deps: DependenciasDeTarjetas,
  id: string,
): Promise<Resultado<null, ErrorDeTarjetas>> {
  const actual = await deps.contenidos.buscar(id);
  if (!actual) return noEncontrado();
  if (actual.contenido.eliminadoEn) return exito(null);
  const ahora = deps.reloj.ahora();
  await deps.contenidos.guardar({
    contenido: { ...actual.contenido, eliminadoEn: ahora, actualizadoEn: ahora },
    crear: [],
    estados: [],
    eliminar: [],
  });
  return exito(null);
}

/** Posibles duplicados del frente: solo avisan, no impiden guardar. */
export async function buscarParecidos(
  deps: DependenciasDeTarjetas,
  frente: string,
  excluirId: string | null,
): Promise<ParecidoEncontrado[]> {
  const normalizado = normalizarParaComparar(frente);
  if (normalizado.length < 2) return [];
  return deps.contenidos.parecidos(normalizado, excluirId);
}

export async function contenidoParaEditar(
  deps: DependenciasDeTarjetas,
  id: string,
): Promise<(ContenidoConTarjetas & { tieneRepasos: boolean }) | null> {
  const actual = await deps.contenidos.buscar(id);
  if (!actual || actual.contenido.eliminadoEn) return null;
  return { ...actual, tieneRepasos: await deps.repasos.tieneRepasos(id) };
}

export function contenidosDeMazos(deps: DependenciasDeTarjetas, mazoIds: readonly string[]) {
  return deps.contenidos.deMazos(mazoIds);
}

export function activasPorMazo(deps: DependenciasDeTarjetas) {
  return deps.contenidos.activasPorMazo();
}
