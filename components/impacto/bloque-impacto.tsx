'use client';

import Image from 'next/image';
import { useRef, type CSSProperties } from 'react';
import { useTranslation } from '../../hooks/useTranslation';
import { renderTextWithMarks } from '../../lib/render-text-with-bold';
import { type Bloque, type BloqueId, type Capa } from './bloques.data';
import { useEntradaBloque } from './use-entrada-bloque';

const k = (px: number) => `calc(${px}px * var(--k))`;
const ANCHO = 390;

/**
 * Sitio de cada bloque en la rejilla de 12 columnas de desktop (docs/impacto/DECISIONES.md, D1).
 * Filas intercaladas: el mapa (fila 1) lleva la ilustración a la izquierda, la piscina a la
 * derecha, y así alternando. El texto ocupa 6 columnas (7 en la copa, para que la frase en
 * francés no deje "an." sola), unos 55 caracteres por línea a 20 px. Las ilustraciones altas
 * (lámparas, copa) ocupan 4 columnas y dejan una de aire; las apaisadas (piscina, persona)
 * ocupan 6 y sangran hasta el borde de la página por su lado, sobre el margen de 40.
 */
const DESKTOP: Record<BloqueId, { arte: string; texto: string }> = {
  piscina: {
    arte: 'lg:col-span-6 lg:col-start-7 lg:-mr-page-margin',
    texto: 'lg:col-span-6 lg:col-start-1',
  },
  luces: {
    arte: 'lg:col-span-4 lg:col-start-2',
    texto: 'lg:col-span-6 lg:col-start-7',
  },
  copa: {
    arte: 'lg:col-span-4 lg:col-start-9',
    texto: 'lg:col-span-7 lg:col-start-1',
  },
  // La niña se posa sobre Quiénes somos (D12): baja 22 px con `top` (antes 56; a 96 y a 72 se pasaba: la mano debe quedar justo sobre la línea que divide las secciones, Johan, 2026-12-15) (sin tocar el layout, así no
  // hay hueco) y se pinta sobre la sección siguiente, pero bajo el título fijo (`z-10`).
  persona: {
    arte: 'lg:top-[1.375rem] lg:z-[5] lg:col-span-6 lg:col-start-1 lg:-ml-page-margin',
    texto: 'lg:col-span-6 lg:col-start-7',
  },
};

/** Una capa en porcentaje del lienzo de su bloque (mismo esquema que la Introducción, D13). */
function CapaImg({
  capa,
  top,
  height,
  className = '',
  delay,
  ventana = false,
}: {
  capa: Capa;
  top: number;
  height: number;
  className?: string;
  delay?: number;
  /** La capa es una ventana que recorta y se desliza: lleva un `contenido` con el movimiento inverso. */
  ventana?: boolean;
}) {
  const { box, inset, rotate, inner } = capa;
  const style = {
    // Va como variable para que sirva igual a la transición y a la animación de la capa.
    ['--delay' as string]: delay ? `${delay}s` : undefined,
    left: `${(box.left / ANCHO) * 100}%`,
    top: `${((box.top - top) / height) * 100}%`,
    width: `${(box.width / ANCHO) * 100}%`,
    height: `${(box.height / height) * 100}%`,
  };
  // Carga inmediata: las capas "después" nacen recortadas (fuera de su ventana) y Chrome no pide
  // una imagen lazy que no se ve, así que la animación arrancaba sin nada que descubrir.
  const img = <Image src={capa.src} alt="" fill sizes="100vw" loading="eager" />;
  const conInset = inset ? (
    <div className="absolute" style={{ inset }}>
      {img}
    </div>
  ) : (
    img
  );
  const girada =
    rotate && inner ? (
      <div
        className="relative flex-none"
        style={{
          width: `${(inner.width / box.width) * 100}%`,
          height: `${(inner.height / box.height) * 100}%`,
          transform: `rotate(${rotate}deg)`,
        }}
      >
        {conInset}
      </div>
    ) : (
      conInset
    );
  const centrado = rotate && inner ? ' flex items-center justify-center' : '';
  return (
    <div className={`absolute${ventana ? '' : centrado} ${className}`} style={style}>
      {ventana ? (
        <div className={`impacto-contenido absolute inset-0${centrado}`}>{girada}</div>
      ) : (
        girada
      )}
    </div>
  );
}

/**
 * Las capas "después" de un bloque. En `subir` y `florecer` el bloque entero es la ventana; en
 * `llenar` lo es cada capa; el resto no recorta. Ver el comentario de los revelados en
 * styles/global.css.
 */
function Despues({ bloque }: { bloque: Bloque }) {
  const { lienzo, entrada } = bloque;
  const capas = bloque.despues.map(capa => (
    <CapaImg
      key={capa.src}
      capa={capa}
      top={lienzo.top}
      height={lienzo.height}
      className={`impacto-capa${capa.anim ? ` impacto-capa--${capa.anim}` : ''}`}
      delay={capa.delay}
      ventana={entrada === 'llenar'}
    />
  ));
  const clase = `impacto-despues impacto-despues--${entrada} absolute inset-0`;

  if (entrada === 'subir') {
    return (
      <div className={clase}>
        <div className="impacto-contenido absolute inset-0">{capas}</div>
      </div>
    );
  }
  if (entrada === 'florecer') {
    // El círculo termina cubriendo el lienzo: radio de 75 % de la referencia de `circle()`, que
    // es raiz((ancho^2 + alto^2) / 2). Todo en anchos del lienzo; el centro cae en (50 %, 60 %).
    const alto = lienzo.height / ANCHO;
    const diametro = 2 * 0.75 * Math.sqrt((1 + alto * alto) / 2);
    return (
      <div className={clase}>
        <div
          className="impacto-ventana absolute"
          style={{ left: '50%', top: '60%', width: `${diametro * 100}%`, aspectRatio: '1' }}
        >
          <div
            className="impacto-contenido absolute"
            style={{
              width: `${100 / diametro}%`,
              height: `${(alto / diametro) * 100}%`,
              left: `${(0.5 - 0.5 / diametro) * 100}%`,
              top: `${(0.5 - (0.6 * alto) / diametro) * 100}%`,
              transformOrigin: '50% 60%',
            }}
          >
            {capas}
          </div>
        </div>
      </div>
    );
  }
  return <div className={clase}>{capas}</div>;
}

/**
 * Un bloque de impacto: ilustración con estado "antes" y "después" (D8), título en chips y
 * párrafo. La secuencia va en CSS (`.impacto-bloque` en styles/global.css) con dos disparadores
 * (`useEntradaBloque`, docs/impacto/DECISIONES.md, D5): en cuanto el bloque asoma recibe
 * `data-entrada` y entran el título, el párrafo y la ilustración en su estado "antes"; cuando se
 * asienta recibe `data-encendido` con `--inicio`, y tras esa pausa llega el cambio a "después"
 * (agua que sube, líquido que llena, color que florece, lámparas que chispean) y los `extras`
 * rematando con un rebote.
 */
export function BloqueImpacto({ bloque }: { bloque: Bloque }) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const { entrada, inicio } = useEntradaBloque(ref);
  const { lienzo } = bloque;
  const desktop = DESKTOP[bloque.id];

  return (
    <div
      ref={ref}
      className="impacto-bloque mx-auto w-full max-w-[var(--ancho-bloque)] lg:grid lg:max-w-none lg:grid-cols-12 lg:items-center lg:gap-x-grid-gutter"
      data-entrada={entrada || undefined}
      data-encendido={inicio !== null || undefined}
      style={
        {
          ['--ancho-bloque' as string]: k(ANCHO),
          ['--inicio' as string]: inicio === null ? undefined : `${inicio}s`,
        } as CSSProperties
      }
    >
      <div
        className={`impacto-arte relative mx-auto w-full max-w-[calc((var(--alto-fijo,100svh)-var(--fuera-del-arte,0rem))*var(--proporcion))] lg:row-start-1 lg:mx-0 lg:w-auto lg:max-w-none lg:justify-self-stretch ${desktop.arte}`}
        style={
          {
            aspectRatio: `${ANCHO} / ${lienzo.height}`,
            ['--proporcion' as string]: ANCHO / lienzo.height,
          } as CSSProperties
        }
        aria-hidden="true"
      >
        {bloque.base?.map(capa => (
          <CapaImg key={capa.src} capa={capa} top={lienzo.top} height={lienzo.height} />
        ))}
        {bloque.antes.length > 0 && (
          <div className={`impacto-antes impacto-antes--${bloque.entrada} absolute inset-0`}>
            {bloque.antes.map(capa => (
              <CapaImg key={capa.src} capa={capa} top={lienzo.top} height={lienzo.height} />
            ))}
          </div>
        )}
        <Despues bloque={bloque} />
        {bloque.frente?.map(capa => (
          <CapaImg key={capa.src} capa={capa} top={lienzo.top} height={lienzo.height} />
        ))}
        {bloque.extras?.map((capa, i) => (
          <div
            key={`${capa.src}-${i}`}
            className="impacto-extra absolute inset-0"
            style={{ ['--i' as string]: i }}
          >
            <CapaImg capa={capa} top={lienzo.top} height={lienzo.height} />
          </div>
        ))}
      </div>

      {/* Imagen y texto a la misma distancia en los cinco bloques (docs/impacto, D2): los lienzos
          ya van ceñidos al dibujo, así que el aire es solo `mt-xl`. */}
      <div
        className={`impacto-texto mt-xl pl-[var(--texto-izq)] pr-[var(--texto-der)] lg:row-start-1 lg:mt-0 lg:px-0 ${desktop.texto}`}
        style={
          {
            ['--texto-izq' as string]: k(46),
            ['--texto-der' as string]: k(20),
          } as CSSProperties
        }
      >
        <h3
          className="font-bold leading-tight tracking-[-0.04em] text-black"
          style={{ fontSize: k(30) }}
        >
          {renderTextWithMarks(t(`impacto.bloques.${bloque.id}.title`), { variante: 'titulo' })}
        </h3>
        <p
          className="mt-[var(--p-arriba)] max-w-[var(--p-ancho)] text-[length:var(--p-letra)] leading-normal text-black lg:mt-m lg:max-w-none lg:text-balance lg:text-h3 lg:leading-normal"
          style={
            {
              ['--p-letra' as string]: k(16),
              ['--p-arriba' as string]: k(10),
              ['--p-ancho' as string]: k(297),
            } as CSSProperties
          }
        >
          {t(`impacto.bloques.${bloque.id}.text`)}
        </p>
      </div>
    </div>
  );
}
