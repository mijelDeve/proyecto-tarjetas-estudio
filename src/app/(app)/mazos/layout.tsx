import { ArbolLateral } from '@/modulos/mazos';
import { cargarMazos } from '../datos';

/** En escritorio, el árbol de mazos a la izquierda y el mazo abierto a la derecha. */
export default async function LayoutDeMazos({ children }: { children: React.ReactNode }) {
  const { vigentes } = await cargarMazos();
  return (
    <div className="lg:grid lg:grid-cols-[240px_minmax(0,1fr)] lg:gap-12">
      <aside className="hidden lg:block">
        <ArbolLateral vigentes={vigentes} />
      </aside>
      <div className="min-w-0">{children}</div>
    </div>
  );
}
