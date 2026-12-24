import { Navegacion } from '@/compartido/interfaz/navegacion';

/** Pantallas con navegación. Estudiar (etapa 2) vive fuera de este grupo: sin menús. */
export default function LayoutConNavegacion({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh">
      <Navegacion />
      <main className="w-full min-w-0 px-4 pt-[max(1.25rem,env(safe-area-inset-top))] pb-[calc(6rem+env(safe-area-inset-bottom))] lg:px-12 lg:pt-10 lg:pb-12">
        {children}
      </main>
    </div>
  );
}
