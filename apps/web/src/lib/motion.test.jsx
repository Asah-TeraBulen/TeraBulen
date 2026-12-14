// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render } from '@testing-library/react'
import { canAnimate, reveal, useBump } from './motion.js'

let lastObserver
let lastObserverCallback

beforeEach(() => {
  globalThis.IntersectionObserver = vi.fn(function (callback) {
    lastObserverCallback = callback
    this.observe = vi.fn()
    this.disconnect = vi.fn()
    lastObserver = this
  })
})

afterEach(() => {
  cleanup()
  delete window.matchMedia
  delete globalThis.IntersectionObserver
  delete HTMLElement.prototype.animate
  delete HTMLElement.prototype.getAnimations
})

test('canAnimate false tanpa matchMedia (jsdom)', () => {
  expect(canAnimate()).toBe(false)
})

test('canAnimate false saat kurangi gerak', () => {
  window.matchMedia = vi.fn(() => ({ matches: true }))
  expect(canAnimate()).toBe(false)
  expect(window.matchMedia).toHaveBeenCalledWith('(prefers-reduced-motion: reduce)')
})

test('canAnimate true tanpa preferensi kurangi gerak', () => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
  expect(canAnimate()).toBe(true)
})

test('reveal tidak menyembunyikan elemen saat animasi mati', () => {
  const el = document.createElement('section')
  reveal(el)
  expect(el.className).toBe('')
})

test('reveal membiarkan elemen yang sudah terlihat', () => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
  const el = document.createElement('section') // jsdom: top 0 < innerHeight
  reveal(el)
  expect(el.classList.contains('reveal')).toBe(false)
})

test('reveal memunculkan elemen di bawah layar saat masuk layar, lalu berhenti memantau', () => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
  const el = document.createElement('section')
  el.getBoundingClientRect = () => ({ top: 5000 })
  const stop = reveal(el)
  expect(el.classList.contains('reveal')).toBe(true)
  lastObserverCallback([{ isIntersecting: true }])
  expect(el.classList.contains('reveal-in')).toBe(true)
  expect(lastObserver.disconnect).toHaveBeenCalled()
  expect(typeof stop).toBe('function')
})

function Badge({ n }) {
  const ref = useBump(n)
  return <span ref={ref}>{n}</span>
}

test('useBump melompat hanya saat nilai naik', () => {
  window.matchMedia = vi.fn(() => ({ matches: false }))
  HTMLElement.prototype.animate = vi.fn()
  HTMLElement.prototype.getAnimations = vi.fn(() => [])
  const { rerender } = render(<Badge n={0} />)
  expect(HTMLElement.prototype.animate).not.toHaveBeenCalled()
  rerender(<Badge n={2} />)
  expect(HTMLElement.prototype.animate).toHaveBeenCalledTimes(1)
  expect(HTMLElement.prototype.animate).toHaveBeenCalledWith([{ scale: 1.3 }, { scale: 1 }], {
    duration: 350,
    easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
  })
  rerender(<Badge n={1} />)
  expect(HTMLElement.prototype.animate).toHaveBeenCalledTimes(1)
})
