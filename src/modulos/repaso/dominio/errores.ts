import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type ErrorDeRepaso = ErrorDeNegocio<
  'tarjeta_no_encontrada' | 'mazo_no_disponible' | 'repaso_ajeno'
>;
