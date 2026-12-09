// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext, OWNER_SHOP_BLOCKED } from '../lib/auth.jsx'
import { saveCart } from '../lib/cart.js'
import { ToastProvider } from './ui.jsx'
import Layout from './Layout.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const siti = { id: 1, name: 'Siti Aminah', phone: '6281234567890', role: 'customer', wholesale_status: 'none' }

function show(user) {
  render(
    <ToastProvider>
      <AuthContext.Provider value={{ user, logout: vi.fn() }}>
        <MemoryRouter>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<p>Isi beranda</p>} />
            </Route>
          </Routes>
        </MemoryRouter>
      </AuthContext.Provider>
    </ToastProvider>,
  )
  return within(screen.getByRole('navigation', { name: 'Navigasi bawah' }))
}

const hrefs = (nav) => nav.getAllByRole('link').map((a) => [a.textContent.split(',')[0], a.getAttribute('href')])

beforeEach(() => {
  localStorage.clear()
  api.mockReset().mockReturnValue(new Promise(() => {}))
})
afterEach(cleanup)

test('navigasi bawah tamu: Beranda, Katalog, Keranjang, Akun → /masuk', () => {
  expect(hrefs(show(null))).toEqual([
    ['Beranda', '/'],
    ['Katalog', '/katalog'],
    ['Keranjang', '/keranjang'],
    ['Akun', '/masuk'],
  ])
})

test('Akun mengarah ke /akun saat sudah masuk', () => {
  expect(show(siti).getByRole('link', { name: 'Akun' }).getAttribute('href')).toBe('/akun')
})

test('badge keranjang di navigasi bawah mengikuti isi keranjang', () => {
  saveCart([
    { id: 1, qty: 2 },
    { id: 2, qty: 3 },
  ])
  expect(show(null).getByRole('link', { name: 'Keranjang, 5 barang' })).toBeTruthy()
})

test('menu avatar desktop punya Akun saya', () => {
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Menu akun' }))
  expect(screen.getByRole('link', { name: 'Akun saya' }).getAttribute('href')).toBe('/akun')
})

test('navbar tidak punya menu Kategori', () => {
  show(null)
  const nav = screen.getByRole('navigation', { name: 'Navigasi utama' })
  expect(within(nav).queryByRole('button', { name: /Kategori/ })).toBeNull()
  expect(within(nav).getAllByRole('link').map((a) => a.textContent)).toEqual(['Beranda', 'Katalog'])
})

test('pemilik: ikon keranjang tetap ada tapi ditolak dan tidak pindah halaman', () => {
  const nav = show({ ...siti, role: 'owner' })
  expect(hrefs(nav)).toEqual([
    ['Beranda', '/'],
    ['Katalog', '/katalog'],
    ['Keranjang', '/keranjang'],
    ['Akun', '/akun'],
  ])
  fireEvent.click(nav.getByRole('link', { name: 'Keranjang' }))
  expect(screen.getByText(OWNER_SHOP_BLOCKED)).toBeTruthy()
  expect(screen.getByText('Isi beranda')).toBeTruthy()
})

test('pemilik: tautan "Antar ke" di header juga ditolak', () => {
  show({ ...siti, role: 'owner' })
  fireEvent.click(screen.getByRole('link', { name: /Antar ke/ }))
  expect(screen.getByText(OWNER_SHOP_BLOCKED)).toBeTruthy()
  expect(screen.getByText('Isi beranda')).toBeTruthy()
})
