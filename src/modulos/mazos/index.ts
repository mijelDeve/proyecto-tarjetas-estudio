/**
 * Módulo «mazos»: mazos y submazos.
 * Única API pública del módulo: otros módulos y las rutas solo importan de aquí.
 */
export { LIMITE_DE_NOMBRE, type Mazo } from './dominio/mazo';
export { mazos as tablaDeMazos } from './infraestructura/mazos.esquema';
export { AccionesDeMazo } from './interfaz/acciones-de-mazo';
export { ArbolLateral, BotonNuevoMazo, ListaDeArchivados, ListaDeMazos } from './interfaz/listas';
export {
  idsConSubmazos,
  rutaCorta,
  vistaDeMazos,
  type MazoEnVista,
  type VistaDeMazos,
} from './interfaz/vista';
