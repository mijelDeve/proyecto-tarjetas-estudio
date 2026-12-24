import type { ComponentProps, ReactNode } from 'react';
import { cn } from './utilidades';

/** Estilo común de los campos: 16 px o más, 44 px de alto en el celular, borde ≥ 3:1. */
export const estiloDeCampo =
  'border-borde-fuerte bg-superficie text-texto placeholder:text-tenue rounded-control w-full border px-3 text-base outline-none focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-acento aria-invalid:border-peligro';

export function Etiqueta({
  htmlFor,
  children,
  extra,
}: {
  htmlFor: string;
  children: ReactNode;
  extra?: ReactNode;
}) {
  return (
    <div className="mb-1.5 flex items-baseline justify-between gap-3">
      <label htmlFor={htmlFor} className="text-[15px] font-semibold">
        {children}
      </label>
      {extra}
    </div>
  );
}

export function MensajeDeCampo({ id, error }: { id: string; error?: string | null }) {
  if (!error) return null;
  return (
    <p id={id} className="text-peligro mt-1.5 text-[14px]">
      {error}
    </p>
  );
}

export function CampoDeTexto({ className, ...props }: ComponentProps<'input'>) {
  return <input className={cn(estiloDeCampo, 'min-h-11', className)} {...props} />;
}

export function Selector({ className, ...props }: ComponentProps<'select'>) {
  return <select className={cn(estiloDeCampo, 'min-h-11 pr-8', className)} {...props} />;
}

export function AreaDeTexto({ className, ...props }: ComponentProps<'textarea'>) {
  return (
    <textarea
      className={cn(estiloDeCampo, 'block min-h-24 resize-y py-2.5', className)}
      {...props}
    />
  );
}
