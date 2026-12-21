// Animations (anime.js) : compteurs, apparition en cascade. Respecte « réduire les animations » du système.
import anime from 'animejs/lib/anime.es.js'
import { useEffect, useLayoutEffect, useRef } from 'react'

export const reduit = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

export function useCompteur(valeur, format) {
  const ref = useRef(null)
  const prec = useRef(0)
  useEffect(() => {
    const el = ref.current
    if (!el || valeur == null) return
    if (reduit()) { el.textContent = format(valeur); prec.current = valeur; return }
    const o = { v: prec.current }
    const a = anime({ targets: o, v: valeur, duration: 1100, easing: 'easeOutExpo', update: () => { el.textContent = format(o.v) } })
    prec.current = valeur
    return () => a.pause()
  }, [valeur]) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}

export function useCascade(deps = []) {
  const ref = useRef(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const cibles = el.querySelectorAll('[data-cascade]')
    if (reduit()) { cibles.forEach((c) => { c.style.opacity = 1 }); return }
    const a = anime({ targets: cibles, opacity: [0, 1], translateY: [14, 0], delay: anime.stagger(55), duration: 650, easing: 'easeOutCubic' })
    return () => { a.pause(); cibles.forEach((c) => { c.style.opacity = 1; c.style.transform = '' }) }
  }, deps) // eslint-disable-line react-hooks/exhaustive-deps
  return ref
}

export { anime }
