import { NextResponse, type NextRequest } from 'next/server';
import { hostsPermitidos, revisarPeticion } from '@/compartido/infraestructura/red';

const permitidos = hostsPermitidos(process.env.HOSTS_PERMITIDOS);

/**
 * Corre antes de cada petición, también las Server Actions y los archivos estáticos
 * (TARJETAS.md §11). Sin CORS: no se responde ninguna cabecera Access-Control-*.
 */
export function proxy(request: NextRequest) {
  const rechazo = revisarPeticion(
    {
      metodo: request.method,
      host: request.headers.get('host'),
      origen: request.headers.get('origin'),
    },
    permitidos,
  );
  if (rechazo) {
    return new NextResponse(rechazo.mensaje, {
      status: rechazo.estado,
      headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
    });
  }
  return NextResponse.next();
}
