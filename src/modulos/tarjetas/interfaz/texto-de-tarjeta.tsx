import Markdown, { defaultUrlTransform, type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { reemplazarEspacios, type Aspecto } from '../dominio/espacios';
import { textoPlano } from '../dominio/contenido';

/** Una tarjeta larga baja de tamaño en vez de cortarse (docs/diseno.md, Tipografía). */
const LARGO = 220;

const PROTOCOLO = 'espacio:';

const escapar = (texto: string) => texto.replace(/[[\]\\]/g, (c) => `\\${c}`);

/**
 * Cada espacio se convierte en un enlace con el protocolo `espacio:`, que `components.a` dibuja
 * como un `<span>`. Así el Markdown de alrededor y el de dentro del espacio se respetan.
 */
function conEspacios(texto: string, activo: number | null, revelado: boolean): string {
  return reemplazarEspacios(texto, activo, revelado, (espacio, aspecto) => {
    if (aspecto === 'normal') return espacio.texto;
    const visible =
      aspecto === 'oculto' ? `[${espacio.pista ?? '…'}]` : espacio.texto.trim() || '…';
    return `[${escapar(visible)}](${PROTOCOLO}${aspecto})`;
  });
}

const componentes: Components = {
  a: ({ href, children }) => {
    if (href?.startsWith(PROTOCOLO)) {
      const aspecto = href.slice(PROTOCOLO.length) as Aspecto;
      return (
        <span className="espacio" data-aspecto={aspecto}>
          {aspecto === 'oculto' && <span className="sr-only">Espacio por completar: </span>}
          {children}
        </span>
      );
    }
    return (
      <a href={href} target="_blank" rel="noopener noreferrer nofollow">
        {children}
      </a>
    );
  },
  // Las imágenes llegan en la etapa 4, con su propio almacenamiento
  img: ({ alt }) => <span className="text-secundario">[{alt || 'imagen'}]</span>,
};

/** Solo se aceptan las direcciones seguras de siempre y los espacios propios. */
const transformarUrl = (url: string) =>
  url.startsWith(PROTOCOLO) ? url : defaultUrlTransform(url);

/**
 * Texto de una tarjeta: Markdown saneado, sin HTML (TARJETAS.md §6).
 * `espacio`: número del espacio que se pregunta, o `null` para resaltar todos (vista previa).
 */
export function TextoDeTarjeta({
  texto,
  espacio = null,
  revelado = true,
  tamano = 'estudio',
}: {
  texto: string;
  espacio?: number | null;
  revelado?: boolean;
  tamano?: 'estudio' | 'compacto';
}) {
  return (
    <div
      className="texto-de-tarjeta"
      data-tamano={tamano}
      data-largo={tamano === 'estudio' && textoPlano(texto).length > LARGO ? 'true' : undefined}
    >
      <Markdown
        remarkPlugins={[remarkGfm]}
        skipHtml
        components={componentes}
        urlTransform={transformarUrl}
      >
        {conEspacios(texto, espacio, revelado)}
      </Markdown>
    </div>
  );
}
