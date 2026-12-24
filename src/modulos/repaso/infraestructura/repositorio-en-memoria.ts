import type {
  ContenidoParaEstudiar,
  NuevoRepaso,
  RepositorioDeRepasos,
  TarjetaCandidata,
} from '../aplicacion/puertos/repositorio-de-repasos';
import { AJUSTES_POR_DEFECTO, type Ajustes } from '../dominio/ajustes';
import type { EstadoDeMemoria } from '../dominio/estado-de-memoria';
import type { Repaso } from '../dominio/repaso';

interface TarjetaEnMemoria {
  readonly tarjetaId: string;
  readonly contenidoId: string;
  readonly mazoId: string;
  readonly creadaEn: Date;
}

/** Adaptador en memoria para pruebas rápidas de los casos de uso (sin base de datos). */
export class RepositorioDeRepasosEnMemoria implements RepositorioDeRepasos {
  ajustesActuales: Ajustes = AJUSTES_POR_DEFECTO;
  readonly tarjetas = new Map<string, TarjetaEnMemoria>();
  readonly repasos = new Map<string, NuevoRepaso>();
  readonly anulaciones = new Map<string, Date>();
  readonly reinicios: Array<{ tarjetaId: string; en: Date }> = [];
  readonly estados = new Map<string, EstadoDeMemoria>();

  agregarTarjeta(t: TarjetaEnMemoria) {
    this.tarjetas.set(t.tarjetaId, t);
  }

  async ajustes() {
    return this.ajustesActuales;
  }
  async guardarAjustes(a: Ajustes) {
    this.ajustesActuales = a;
  }
  async existeTarjeta(id: string) {
    return this.tarjetas.has(id);
  }
  private conAnulacion(r: NuevoRepaso): Repaso {
    const { horaCorregida: _h, fasePrevia: _f, ...resto } = r;
    return { ...resto, anuladoEn: this.anulaciones.get(r.id) ?? null };
  }
  async buscarRepaso(id: string) {
    const r = this.repasos.get(id);
    return r ? this.conAnulacion(r) : null;
  }
  async insertarRepaso(r: NuevoRepaso) {
    if (this.repasos.has(r.id)) return false;
    this.repasos.set(r.id, r);
    return true;
  }
  async anular(id: string, en: Date) {
    if (!this.anulaciones.has(id)) this.anulaciones.set(id, en);
  }
  async reiniciar(tarjetaId: string, en: Date) {
    this.reinicios.push({ tarjetaId, en });
  }
  async historial(tarjetaId: string) {
    const reinicios = this.reinicios.filter((x) => x.tarjetaId === tarjetaId);
    return {
      repasos: [...this.repasos.values()]
        .filter((r) => r.tarjetaId === tarjetaId)
        .map((r) => this.conAnulacion(r)),
      reinicioEn: reinicios.length
        ? new Date(Math.max(...reinicios.map((x) => x.en.getTime())))
        : null,
    };
  }
  async estado(id: string) {
    return this.estados.get(id) ?? null;
  }
  async guardarEstado(id: string, estado: EstadoDeMemoria | null) {
    if (estado) this.estados.set(id, estado);
    else this.estados.delete(id);
  }
  async candidatas(mazoIds: readonly string[]): Promise<TarjetaCandidata[]> {
    const mazos = new Set(mazoIds);
    return [...this.tarjetas.values()]
      .filter((t) => mazos.has(t.mazoId))
      .map((t) => ({ ...t, estado: this.estados.get(t.tarjetaId) ?? null }));
  }
  async hechoDesde(desde: Date) {
    const vigentes = [...this.repasos.values()].filter(
      (r) => r.repasadaEn >= desde && !this.anulaciones.has(r.id),
    );
    return {
      nuevas: vigentes.filter((r) => r.fasePrevia === 'nueva').length,
      repasos: vigentes.filter((r) => r.fasePrevia === 'repaso').length,
      contenidos: [
        ...new Set(vigentes.map((r) => this.tarjetas.get(r.tarjetaId)?.contenidoId ?? '')),
      ],
    };
  }
  async duracionPromedioMs() {
    const vigentes = [...this.repasos.values()].filter((r) => !this.anulaciones.has(r.id));
    if (vigentes.length === 0) return null;
    return Math.round(vigentes.reduce((s, r) => s + r.duracionMs, 0) / vigentes.length);
  }
  async paraEstudiar(ids: readonly string[]): Promise<ContenidoParaEstudiar[]> {
    return ids.flatMap((id) => {
      const t = this.tarjetas.get(id);
      return t
        ? [
            {
              ...t,
              variante: 'frente',
              tipo: 'pregunta' as const,
              frente: `Pregunta ${id}`,
              reverso: `Respuesta ${id}`,
              notaExtra: null,
            },
          ]
        : [];
    });
  }
  async tarjetasDeContenido(contenidoId: string) {
    return [...this.tarjetas.values()]
      .filter((t) => t.contenidoId === contenidoId)
      .map((t) => t.tarjetaId);
  }
  async contenidoTieneRepasos(contenidoId: string) {
    return [...this.repasos.values()].some(
      (r) => this.tarjetas.get(r.tarjetaId)?.contenidoId === contenidoId,
    );
  }
  async conTarjetaBloqueada<T>(
    _id: string,
    trabajo: (repo: RepositorioDeRepasos) => Promise<T>,
  ): Promise<T> {
    return trabajo(this);
  }
}
