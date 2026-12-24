import type { Reloj } from '@/compartido/dominio/reloj';
import type { FabricaDeProgramador } from './puertos/programador';
import type { RepositorioDeRepasos } from './puertos/repositorio-de-repasos';

export interface DependenciasDeRepaso {
  readonly repasos: RepositorioDeRepasos;
  readonly programador: FabricaDeProgramador;
  readonly reloj: Reloj;
}
