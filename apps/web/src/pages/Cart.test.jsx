// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import { saveCart } from '../lib/cart.js'
import { ToastProvider } from '../components/ui.jsx'
import Cart from './Cart.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

beforeEach(() => {
  localStorage.clear()
  api.mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(cleanup)

function show(user) {
  render(
    <ToastProvider>
      <AuthContext.Provider value={{ user }}>
        <MemoryRouter initialEntries={['/keranjang']}>
          <Routes>
            <Route path="/keranjang" element={<Cart />} />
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
  expect(screen.getByRole('link', { name: 'Buka dasbor' }).getAttribute('href')).toBe('/dashboard-pemilik')
  expect(api).not.toHaveBeenCalled()
})

test('pembeli tetap melihat isi keranjang dan keranjang divalidasi', () => {
  saveCart([{ id: 1, name: 'Gula', price: 15000, qty: 1 }])
  show({ id: 1, name: 'Siti', role: 'customer' })
  expect(screen.getByText('Gula')).toBeTruthy()
  expect(api).toHaveBeenCalledWith('/cart/validate', expect.anything())
})
