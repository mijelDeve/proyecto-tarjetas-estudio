/**
 * Módulo «repaso»: el corazón de la app. Programación con FSRS, sesión del día, límites, atrasos y
 * deshacer. Única API pública del módulo: otros módulos y las rutas solo importan de aquí.
 */
export { duracionAproximada } from './dominio/intervalos';
export { AvisoDeAtraso } from './interfaz/aviso-de-atraso';
export { FormularioDeAjustes } from './interfaz/formulario-de-ajustes';
export { ReiniciarAvance } from './interfaz/reiniciar-avance';
export { SesionDeEstudio } from './interfaz/sesion-de-estudio';
export { serializarTarjeta, type TarjetaEnVista } from './interfaz/vista';
