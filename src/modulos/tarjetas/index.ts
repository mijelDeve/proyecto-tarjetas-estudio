/**
 * Módulo «tarjetas»: contenidos, sus tarjetas e imágenes.
 * Única API pública del módulo: otros módulos y las rutas solo importan de aquí.
 */
export { NOMBRE_DEL_TIPO, TIPOS, type Tipo } from './dominio/contenido';
export { FormularioDeContenido, type ContenidoEnEdicion } from './interfaz/formulario-de-contenido';
export { ListaDeContenidos, type ContenidoEnLista } from './interfaz/lista-de-contenidos';
export { ListaPegada } from './interfaz/lista-pegada';
export { TextoDeTarjeta } from './interfaz/texto-de-tarjeta';
export {
  contenidos as tablaDeContenidos,
  tarjetas as tablaDeTarjetas,
} from './infraestructura/tarjetas.esquema';
export { numeroDeVariante } from './dominio/contenido';
export { pausarContenidoAccion } from './interfaz/acciones';
