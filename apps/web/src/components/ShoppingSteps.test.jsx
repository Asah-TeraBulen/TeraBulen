// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import ShoppingSteps from './ShoppingSteps.jsx'

const toko = { delivery_radius_km: 5, free_shipping_min: 50000 }
const show = (store) =>
  render(
    <MemoryRouter>
      <ShoppingSteps store={store} />
    </MemoryRouter>,
  )

afterEach(cleanup)

test('menampilkan 4 langkah dan tautan panduan lengkap', () => {
  const { container } = show(toko)
  expect(screen.getByRole('heading', { name: 'Cara belanja' })).toBeTruthy()
  expect(screen.getAllByRole('listitem')).toHaveLength(4)
  for (const judul of ['Pilih barang', 'Checkout', 'Bayar dengan QRIS', 'Pantau pesanan']) expect(screen.getByText(judul)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Panduan lengkap' }).getAttribute('href')).toBe('/panduan')
  expect(container.querySelector('#cara-belanja')).not.toBeNull()
})

test('langkah 2 memakai radius dan batas gratis ongkir dari toko', () => {
  show(toko)
  expect(screen.getByText('Pilih Antar (maks. 5 km, gratis ongkir mulai Rp 50.000) atau Ambil di toko.')).toBeTruthy()
})

test('toko belum dimuat: langkah 2 tanpa angka', () => {
  const { container } = show(null)
  expect(screen.getByText('Pilih Antar atau Ambil di toko.')).toBeTruthy()
  expect(container.textContent).not.toContain('undefined')
  expect(container.textContent).not.toContain('NaN')
})
