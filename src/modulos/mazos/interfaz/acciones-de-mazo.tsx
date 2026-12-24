'use client';

import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  FolderInputIcon,
  FolderPlusIcon,
  MoreHorizontalIcon,
  PencilIcon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import {
  ContenidoDeMenu,
  DisparadorDeMenu,
  Menu,
  OpcionDeMenu,
  SeparadorDeMenu,
} from '@/compartido/interfaz/menu';
import {
  archivarMazoAccion,
  crearMazoAccion,
  moverMazoAccion,
  renombrarMazoAccion,
  reordenarMazoAccion,
} from './acciones';
import { DialogoDeMover, DialogoDeNombre } from './dialogos';
import type { MazoEnVista } from './vista';

type Abierto = 'submazo' | 'renombrar' | 'mover' | 'archivar' | null;

/** Menú del mazo abierto: submazo, renombrar, mover, ordenar y archivar. */
export function AccionesDeMazo({
  mazo,
  vigentes,
  esPrimero,
  esUltimo,
}: {
  mazo: MazoEnVista;
  vigentes: readonly MazoEnVista[];
  esPrimero: boolean;
  esUltimo: boolean;
}) {
  const router = useRouter();
  const [abierto, setAbierto] = useState<Abierto>(null);
  const cambiar = (cual: Abierto) => (a: boolean) => setAbierto(a ? cual : null);
  const reordenar = (direccion: 'arriba' | 'abajo') =>
    ejecutar(() => reordenarMazoAccion({ id: mazo.id, direccion }));

  return (
    <>
      <Menu>
        <DisparadorDeMenu asChild>
          <Boton tamano="icono" variante="fantasma" aria-label={`Acciones de «${mazo.nombre}»`}>
            <MoreHorizontalIcon />
          </Boton>
        </DisparadorDeMenu>
        <ContenidoDeMenu>
          <OpcionDeMenu onSelect={() => setAbierto('submazo')}>
            <FolderPlusIcon /> Nuevo submazo
          </OpcionDeMenu>
          <OpcionDeMenu onSelect={() => setAbierto('renombrar')}>
            <PencilIcon /> Renombrar
          </OpcionDeMenu>
          <OpcionDeMenu onSelect={() => setAbierto('mover')}>
            <FolderInputIcon /> Mover a…
          </OpcionDeMenu>
          <OpcionDeMenu disabled={esPrimero} onSelect={() => reordenar('arriba')}>
            <ArrowUpIcon /> Subir
          </OpcionDeMenu>
          <OpcionDeMenu disabled={esUltimo} onSelect={() => reordenar('abajo')}>
            <ArrowDownIcon /> Bajar
          </OpcionDeMenu>
          <SeparadorDeMenu />
          <OpcionDeMenu onSelect={() => setAbierto('archivar')}>
            <ArchiveIcon /> Archivar
          </OpcionDeMenu>
        </ContenidoDeMenu>
      </Menu>

      <DialogoDeNombre
        abierto={abierto === 'submazo'}
        alCambiar={cambiar('submazo')}
        titulo="Nuevo submazo"
        descripcion={`Dentro de «${mazo.nombre}».`}
        textoDelBoton="Crear"
        accion={async (nombre) => {
          const r = await crearMazoAccion({ nombre, mazoPadreId: mazo.id });
          if (r.ok) router.push(`/mazos/${r.valor.id}`);
          return r;
        }}
      />
      <DialogoDeNombre
        abierto={abierto === 'renombrar'}
        alCambiar={cambiar('renombrar')}
        titulo="Renombrar mazo"
        inicial={mazo.nombre}
        textoDelBoton="Guardar"
        accion={(nombre) => renombrarMazoAccion({ id: mazo.id, nombre })}
      />
      <DialogoDeMover
        abierto={abierto === 'mover'}
        alCambiar={cambiar('mover')}
        mazo={mazo}
        vigentes={vigentes}
        accion={(destino) => moverMazoAccion({ id: mazo.id, mazoPadreId: destino })}
      />
      <Dialogo
        abierto={abierto === 'archivar'}
        alCambiar={cambiar('archivar')}
        titulo={`¿Archivar «${mazo.nombre}»?`}
        descripcion="El mazo, sus submazos y sus tarjetas dejan de verse y de estudiarse. No se borra nada: puedes restaurarlo desde Mazos."
        pie={
          <>
            <CerrarDialogo asChild>
              <Boton>Cancelar</Boton>
            </CerrarDialogo>
            <Boton
              variante="principal"
              onClick={async () => {
                const r = await ejecutar(() => archivarMazoAccion(mazo.id));
                if (!r) return;
                setAbierto(null);
                toast.success(`«${mazo.nombre}» está archivado`);
                router.push('/mazos');
              }}
            >
              Archivar
            </Boton>
          </>
        }
      />
    </>
  );
}
