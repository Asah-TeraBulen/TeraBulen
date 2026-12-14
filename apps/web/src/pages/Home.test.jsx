// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter, Outlet, Route, Routes } from 'react-router'
import Home from './Home.jsx'

// Kategori dan Terlaris gagal dimuat: Beranda menampilkan keadaan error.
vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn(() => Promise.reject(new Error('jaringan'))) }))
afterEach(cleanup)

const show = () =>
  render(
    <MemoryRouter>
      <Routes>
        <Route element={<Outlet context={{ store: null, user: null }} />}>
          <Route index element={<Home />} />
        </Route>
      </Routes>
    </MemoryRouter>,
  )

test('tautan hero menggulir ke bagian Cara belanja', () => {
  show()
  expect(screen.getByRole('link', { name: 'Baru pertama belanja? Lihat caranya' }).getAttribute('href')).toBe('#cara-belanja')
})

test('Cara belanja tetap tampil saat daftar barang gagal dimuat', async () => {
  show()
  expect(await screen.findByText('Daftar barang belum bisa dimuat.')).toBeTruthy()
  expect(screen.getByRole('heading', { name: 'Cara belanja' })).toBeTruthy()
})
