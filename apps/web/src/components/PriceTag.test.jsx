// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import PriceTag from './PriceTag.jsx'

afterEach(cleanup)

test('akun warung: harga biasa dicoret di atas harga warung', () => {
  const { container } = render(<PriceTag product={{ price: 2800, price_tier: 'wholesale', retail_price: 3000 }} />)
  expect(screen.getByText('Rp 3.000').closest('s')).not.toBeNull()
  expect(screen.getByText('Rp 2.800').closest('s')).toBeNull()
  // Pembaca layar mendengar label sebelum tiap harga, harga biasa lebih dulu.
  expect(container.textContent).toBe('Harga biasa Rp 3.000Harga warung Rp 2.800')
})

test('akun warung, harga sama: tidak ada coretan', () => {
  const { container } = render(<PriceTag product={{ price: 3000, price_tier: 'wholesale', retail_price: 3000 }} />)
  expect(container.querySelector('s')).toBeNull()
  expect(screen.getByText('Rp 3.000')).toBeTruthy()
})

test('eceran/tamu: satu harga tanpa coretan', () => {
  const { container } = render(<PriceTag product={{ price: 3000, price_tier: 'retail', retail_price: 3000 }} />)
  expect(container.querySelector('s')).toBeNull()
  expect(screen.getByText('Rp 3.000')).toBeTruthy()
})
