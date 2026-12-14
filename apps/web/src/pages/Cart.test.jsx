// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.js'
import { saveCart } from '../lib/cart.js'
import { ToastProvider } from '../components/ui.jsx'
import Cart from './Cart.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  api.mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(cleanup)

function show(user, store) {
  render(
    <ToastProvider>
      <AuthContext.Provider value={{ user }}>
        <MemoryRouter initialEntries={['/keranjang']}>
          <Routes>
            <Route element={<Outlet context={{ store }} />}>
              <Route path="/keranjang" element={<Cart />} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ToastProvider>,
  )
}

test('pemilik membuka /keranjang: ditolak, ada tautan ke dasbor, tanpa validasi ke server', () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 1 }])
  show({ id: 9, name: 'Pemilik', role: 'owner' })
  expect(screen.getByText('Keranjang hanya untuk pembeli.')).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Buka dashboard' }).getAttribute('href')).toBe('/dashboard-pemilik')
  expect(api).not.toHaveBeenCalled()
})

test('pembeli tetap melihat isi keranjang dan keranjang divalidasi', () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 1 }])
  show({ id: 1, name: 'Siti', role: 'customer' })
  expect(screen.getByText('Gula')).toBeTruthy()
  expect(api).toHaveBeenCalledWith('/cart/validate', expect.anything())
})

test('barang habis dipesan orang lain: tetap tampil bertanda Habis, checkout terkunci sampai dihapus', async () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 2, stock: 5 }, { id: 2, name: 'Mie', price: 3000, qty: 1, stock: 9 }])
  api.mockResolvedValue({
    items: [{ product: { id: 2, name: 'Mie', unit_label: 'bungkus', price: 3000, stock: 9 }, qty: 1 }],
    adjusted: [{ product_id: 1, name: 'Gula', requested_qty: 2, new_qty: 0, reason: 'out_of_stock' }],
  })
  show({ id: 1, name: 'Siti', role: 'customer' })
  expect(await screen.findByText('Habis')).toBeTruthy()
  expect(screen.getByText('Gula')).toBeTruthy()
  expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Keranjang, 1 barang')
  expect(screen.getByRole('button', { name: 'Lanjut ke checkout' }).disabled).toBe(true)
  expect(screen.getByText('Hapus barang yang habis untuk lanjut checkout.')).toBeTruthy()
  fireEvent.click(screen.getAllByRole('button', { name: 'Hapus barang' })[0])
  expect(screen.getByRole('button', { name: 'Lanjut ke checkout' }).disabled).toBe(false)
  expect(screen.queryByText('Habis')).toBeNull()
})

test('data toko belum dimuat → ongkir dan total "—", tanpa ajakan gratis ongkir', () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 1, stock: 5 }])
  show({ id: 1, name: 'Siti', role: 'customer' })
  expect(screen.getByText('Ongkos kirim').nextSibling.textContent).toBe('—')
  expect(screen.getByText('Total').nextSibling.textContent).toBe('—')
  expect(screen.queryByText(/Tambah Rp/)).toBeNull()
})

test('ongkir dan batas gratis mengikuti data toko', () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 1, stock: 5 }])
  show({ id: 1, name: 'Siti', role: 'customer' }, { free_shipping_min: 20000, shipping_fee: 7000 })
  expect(screen.getByText('Rp 7.000')).toBeTruthy()
  expect(screen.getByText(/Tambah Rp 5\.000 lagi/)).toBeTruthy()
})
