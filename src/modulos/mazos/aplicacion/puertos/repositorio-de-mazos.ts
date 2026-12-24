import type { Mazo } from '../../dominio/mazo';

export interface RepositorioDeMazos {
  /** Todos los mazos, también los archivados. Son pocos: se cargan enteros. */
  todos(): Promise<Mazo[]>;
  buscar(id: string): Promise<Mazo | null>;
  crear(mazo: Mazo): Promise<void>;
  actualizar(mazo: Mazo): Promise<void>;
  actualizarPosiciones(cambios: ReadonlyArray<{ id: string; posicion: number }>): Promise<void>;
  /** Ejecuta `trabajo` en una transacción que serializa los cambios del árbol. */
  enTransaccion<T>(trabajo: (mazos: RepositorioDeMazos) => Promise<T>): Promise<T>;
}
