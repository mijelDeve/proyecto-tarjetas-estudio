import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type CodigoDeTarjetas =
  | 'frente_vacio'
  | 'reverso_vacio'
  | 'texto_largo'
  | 'sin_espacios'
  | 'contenido_no_encontrado'
  | 'mazo_no_disponible'
  | 'tipo_con_repasos'
  | 'lista_vacia';

export type ErrorDeTarjetas = ErrorDeNegocio<CodigoDeTarjetas>;
