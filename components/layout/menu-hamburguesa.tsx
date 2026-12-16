'use client';

import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { Menu, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useTranslation } from '../../hooks/useTranslation';
import { LOCALES, useCambiarIdioma } from './language-switcher';

/** La curva del sitio para entradas (docs/PATTERNS.md, Animación). */
const CURVA = [0.22, 1, 0.36, 1] as const;

/** Distancia al tope por debajo de la cual se cuenta como "arriba del todo". */
const ARRIBA_PX = 40;

/** Entradas del menú y de "Súmate": texto en mayúsculas, Bricolage con un poco de tracking. */
const ENTRADA =
  'flex h-11 items-center whitespace-nowrap px-3 text-[0.8125rem] uppercase tracking-[0.05em] text-black transition-colors hover:text-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue md:px-4';

type Props = {
  /** El menú se ve (la intro, el drawer abierto y el mapa lo retiran). */
  visible: boolean;
  /** "Súmate" se ve: solo tras la intro. Es el mismo botón, cerrado o abierto el menú. */
  sumateVisible: boolean;
  /** Abre el drawer de Súmate. */
  alSumar: () => void;
  /** Texto accesible del botón Súmate. */
  sumateAria: string;
  /** Texto del botón Súmate. */
  sumateTexto: string;
};

/**
 * Menú de la esquina de arriba a la izquierda (Figma `1402:225`, docs/navegacion/DECISIONES.md,
 * D7 y D8). Cerrado: el círculo de la hamburguesa y, a su derecha, el botón negro "Súmate". Abierto:
 * una sola píldora crema y horizontal con la X, "Inicio", "Idioma" y "Súmate". "Inicio" sube de
 * golpe al tope; "Idioma" despliega debajo la lista ES, EN y FR; "Súmate" abre el drawer.
 *
 * La píldora no se monta aparte: la fila es la misma abierta o cerrada. El fondo crema aparece
 * detrás, las entradas de en medio crecen en ancho empujando a "Súmate" a la derecha, y el círculo
 * no se mueve. Es un disclosure: `aria-expanded` y `aria-controls`, Escape cierra (primero el
 * idioma, luego el menú) y devuelve el foco, y también cierran el clic fuera y sacar el foco.
 */
export default function MenuHamburguesa({
  visible,
  sumateVisible,
  alSumar,
  sumateAria,
  sumateTexto,
}: Props) {
  const router = useRouter();
  const { t, locale } = useTranslation();
  const cambiarIdioma = useCambiarIdioma();
  const reducido = useReducedMotion();
  const [abierto, setAbierto] = useState(false);
  const [idiomaAbierto, setIdiomaAbierto] = useState(false);
  // Mientras las entradas crecen o se encogen se recorta el desborde; en reposo abierto, no,
  // para que el anillo de foco y la lista de idiomas no se corten.
  const [asentado, setAsentado] = useState(false);
  const raizRef = useRef<HTMLDivElement>(null);
  const botonRef = useRef<HTMLButtonElement>(null);
  const idiomaBotonRef = useRef<HTMLButtonElement>(null);
  // Arriba del todo "Inicio" no hace nada: no se ofrece (mismo umbral que el selector de idioma).
  const [arriba, setArriba] = useState(true);
  useEffect(() => {
    const medir = () => setArriba(window.scrollY < ARRIBA_PX);
    medir();
    window.addEventListener('scroll', medir, { passive: true });
    return () => window.removeEventListener('scroll', medir);
  }, []);
  const idMenu = useId();
  const idLista = useId();

  const dur = (s: number) => (reducido ? 0 : s);

  const cerrarIdioma = useCallback((devolverFoco: boolean) => {
    setIdiomaAbierto(false);
    if (devolverFoco) idiomaBotonRef.current?.focus({ preventScroll: true });
  }, []);

  const cerrar = useCallback((devolverFoco: boolean) => {
    setAbierto(false);
    setIdiomaAbierto(false);
    setAsentado(false);
    if (devolverFoco) botonRef.current?.focus({ preventScroll: true });
  }, []);

  // Si el menú se retira (drawer abierto, mapa), se cierra.
  useEffect(() => {
    if (!visible) cerrar(false);
  }, [visible, cerrar]);

  useEffect(() => {
    if (!abierto) return;
    const alPulsar = (e: PointerEvent) => {
      if (!raizRef.current?.contains(e.target as Node)) cerrar(false);
    };
    const alTecla = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      // Que la intro u otra capa no reciban también este Escape.
      e.stopPropagation();
      if (idiomaAbierto) cerrarIdioma(true);
      else cerrar(true);
    };
    document.addEventListener('pointerdown', alPulsar);
    document.addEventListener('keydown', alTecla, true);
    return () => {
      document.removeEventListener('pointerdown', alPulsar);
      document.removeEventListener('keydown', alTecla, true);
    };
  }, [abierto, idiomaAbierto, cerrar, cerrarIdioma]);

  const alternar = () => {
    setAsentado(false);
    if (abierto) cerrar(false);
    else setAbierto(true);
  };

  // Inicio: salto directo al tope (sin recorrido suave, que pasaría por el pin de la intro a
  // medio camino) y foco en `main`, para que el siguiente Tab entre por arriba. Fuera de la home
  // (Términos) lleva a la home.
  const irAlInicio = () => {
    cerrar(false);
    if (router.pathname !== '/') {
      router.push('/');
      return;
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
    document.getElementById('contenido')?.focus({ preventScroll: true });
  };

  const sumar = () => {
    // El foco pasa al botón del menú: el drawer lo guarda como disparador y lo devuelve ahí.
    botonRef.current?.focus({ preventScroll: true });
    cerrar(false);
    alSumar();
  };

  return (
    <div
      ref={raizRef}
      data-menu-hamburguesa=""
      inert={!visible}
      aria-hidden={!visible || undefined}
      onBlur={e => {
        if (abierto && !raizRef.current?.contains(e.relatedTarget as Node | null)) cerrar(false);
      }}
      className={`relative transition duration-300 ${
        visible ? 'translate-y-0 opacity-100' : 'pointer-events-none -translate-y-3 opacity-0'
      }`}
    >
      <div className="relative isolate flex items-center">
        {/* El fondo crema de la píldora abierta: detrás de la fila, un poco más grande que ella
            (Figma: 4 px arriba y abajo, 6 a la izquierda y 11 a la derecha). Sigue el ancho de la
            fila, así crece con ella. */}
        <motion.div
          aria-hidden
          initial={false}
          animate={{ opacity: abierto ? 1 : 0, scale: abierto ? 1 : 0.96 }}
          transition={{ duration: dur(0.3), ease: CURVA }}
          className="pointer-events-none absolute -z-10 -bottom-1 -left-1.5 -right-[0.6875rem] -top-1 origin-left rounded-full bg-papel shadow-[0_0_1.5px_rgba(0,0,0,0.25),0_6px_16px_-6px_rgba(36,36,36,0.25)]"
        />

        <button
          ref={botonRef}
          type="button"
          aria-expanded={abierto}
          aria-controls={abierto ? idMenu : undefined}
          aria-label={abierto ? t('nav.cerrar') : t('nav.abrir')}
          onClick={alternar}
          data-nav-boton=""
          className="relative flex h-12 w-12 flex-none items-center justify-center rounded-full bg-papel-tostado text-black shadow-[0_1px_4px_rgba(36,36,36,0.2)] transition-colors hover:text-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
        >
          <AnimatePresence initial={false} mode="wait">
            <motion.span
              key={abierto ? 'x' : 'menu'}
              initial={{ opacity: 0, rotate: abierto ? -45 : 45, scale: 0.7 }}
              animate={{ opacity: 1, rotate: 0, scale: 1 }}
              exit={{ opacity: 0, rotate: abierto ? 45 : -45, scale: 0.7 }}
              transition={{ duration: dur(0.15), ease: 'easeOut' }}
              className="flex"
            >
              {abierto ? (
                <X className="h-6 w-6" strokeWidth={2.25} aria-hidden />
              ) : (
                <Menu className="h-6 w-6" strokeWidth={2.75} aria-hidden />
              )}
            </motion.span>
          </AnimatePresence>
        </button>

        {/* Inicio e Idioma: crecen en ancho al abrir y empujan a "Súmate" a la derecha. */}
        <motion.div
          id={idMenu}
          role="group"
          aria-label={t('nav.etiqueta')}
          inert={!abierto}
          aria-hidden={!abierto || undefined}
          initial={false}
          animate={{ width: abierto ? 'auto' : 0 }}
          transition={{ duration: dur(0.4), ease: CURVA }}
          onAnimationComplete={() => setAsentado(abierto)}
          style={{ overflow: abierto && asentado ? 'visible' : 'hidden' }}
          className="flex-none"
        >
          <motion.div
            initial={false}
            animate={{ opacity: abierto ? 1 : 0, x: abierto ? 0 : -12 }}
            transition={{ duration: dur(0.3), ease: CURVA, delay: abierto ? dur(0.1) : 0 }}
            className="flex items-center pl-1 md:pl-2"
          >
            <AnimatePresence initial={false}>
              {!arriba && (
                <motion.div
                  key="inicio"
                  initial={{ width: 0, opacity: 0 }}
                  animate={{ width: 'auto', opacity: 1 }}
                  exit={{ width: 0, opacity: 0 }}
                  transition={{ duration: dur(0.25), ease: CURVA }}
                  className="overflow-hidden"
                >
                  <button type="button" onClick={irAlInicio} data-nav-inicio="" className={ENTRADA}>
                    {t('nav.inicio')}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="relative">
              <button
                ref={idiomaBotonRef}
                type="button"
                aria-expanded={idiomaAbierto}
                aria-controls={idiomaAbierto ? idLista : undefined}
                aria-haspopup="true"
                onClick={() => setIdiomaAbierto(a => !a)}
                data-nav-idioma=""
                className={`${ENTRADA} ${idiomaAbierto ? 'text-blue' : ''}`}
              >
                {t('nav.idioma')}
              </button>

              {/* La lista de idiomas de siempre, centrada bajo "Idioma". */}
              <div className="absolute left-1/2 top-full -translate-x-1/2 pt-s">
                <AnimatePresence>
                  {idiomaAbierto && (
                    <motion.div
                      id={idLista}
                      role="group"
                      aria-label={t('lang.label')}
                      initial={{ opacity: 0, y: -8, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -8, scale: 0.96 }}
                      transition={{ duration: dur(0.25), ease: CURVA }}
                      className="flex origin-top flex-col gap-xs rounded-3xl bg-papel p-1 shadow-[0_0_1.5px_rgba(0,0,0,0.25),0_8px_20px_-8px_rgba(36,36,36,0.3)]"
                    >
                      {LOCALES.map(({ code, label, nombre }) => {
                        const activo = locale === code;
                        return (
                          // Enlace real (con `hreflang`) para que buscadores y teclado encuentren
                          // /en y /fr; el clic normal lo atiende `cambiarIdioma`, que conserva el
                          // hash.
                          <Link
                            key={code}
                            href={router.asPath.split('#')[0]}
                            locale={code}
                            hrefLang={code}
                            lang={code}
                            scroll={false}
                            aria-label={`${label}, ${nombre}`}
                            aria-current={activo ? 'true' : undefined}
                            onClick={e => {
                              if (
                                e.metaKey ||
                                e.ctrlKey ||
                                e.shiftKey ||
                                e.altKey ||
                                e.button !== 0
                              )
                                return;
                              e.preventDefault();
                              cambiarIdioma(code);
                              cerrar(true);
                            }}
                            className={`flex items-center gap-s whitespace-nowrap rounded-full px-m py-2 text-[0.85rem] font-bold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue ${
                              activo ? 'bg-blue text-white' : 'text-black hover:text-blue'
                            }`}
                          >
                            <span>{label}</span>
                            <span className="font-normal">{nombre}</span>
                          </Link>
                        );
                      })}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </motion.div>
        </motion.div>

        {/* Súmate: el mismo botón cerrado o abierto. Cerrado va a la derecha del círculo con un
            hueco; abierto, ese hueco pasa a ser el aire de la píldora. Solo se ve tras la intro. */}
        <motion.div
          inert={!sumateVisible}
          aria-hidden={!sumateVisible || undefined}
          initial={false}
          animate={{
            opacity: sumateVisible ? 1 : 0,
            x: sumateVisible ? 0 : -8,
            marginLeft: sumateVisible ? (abierto ? 4 : 12) : 0,
          }}
          transition={{ duration: dur(0.3), ease: CURVA }}
          className={
            sumateVisible ? 'relative flex-none' : 'pointer-events-none relative flex-none'
          }
          style={{
            width: sumateVisible ? 'auto' : 0,
            overflow: sumateVisible ? 'visible' : 'hidden',
          }}
        >
          <button
            type="button"
            aria-haspopup="dialog"
            aria-label={sumateAria}
            onClick={sumar}
            data-sumate-flotante=""
            // Visible de 36 px; la zona de pulsación llega a 44 (`before`).
            className="relative flex h-9 items-center whitespace-nowrap rounded-full border border-black bg-[#000] px-6 text-[0.75rem] font-extrabold uppercase text-papel shadow-[0_1px_4px_rgba(36,36,36,0.2)] transition-colors before:absolute before:-inset-y-1 before:inset-x-0 before:content-[''] hover:bg-blue hover:border-blue focus:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2"
          >
            {sumateTexto}
          </button>
        </motion.div>
      </div>
    </div>
  );
}
