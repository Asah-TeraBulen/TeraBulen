import { useEffect, useRef } from 'react'

// Sama dengan token --ease-out di styles.css.
const EASE_OUT = 'cubic-bezier(0.23, 1, 0.32, 1)'

export function canAnimate() {
  return typeof window.matchMedia === 'function' && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

// Callback ref: bagian di bawah layar disembunyikan oleh JS lalu dimunculkan sekali saat masuk layar.
// Kalau JS gagal atau animasi mati, class tidak pernah dipasang sehingga isi tetap tampil.
export function reveal(el) {
  if (!el || !canAnimate() || typeof IntersectionObserver === 'undefined' || el.classList.contains('reveal-in')) return
  if (el.getBoundingClientRect().top < window.innerHeight) return
  el.classList.add('reveal')
  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return
      el.classList.add('reveal-in')
      observer.disconnect()
    },
    { rootMargin: '0px 0px -10% 0px' },
  )
  observer.observe(el)
  return () => observer.disconnect()
}

// Lompatan kecil saat nilai naik (badge keranjang).
export function useBump(value) {
  const ref = useRef(null)
  const prev = useRef(value)
  useEffect(() => {
    const el = ref.current
    if (value > prev.current && el?.animate && canAnimate()) {
      el.getAnimations().forEach((a) => a.cancel())
      el.animate([{ scale: 1.3 }, { scale: 1 }], { duration: 350, easing: EASE_OUT })
    }
    prev.current = value
  }, [value])
  return ref
}
