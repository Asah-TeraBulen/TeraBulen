// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { api, ApiError } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import Account from './Account.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const siti = {
  id: 1,
  name: 'Siti Aminah',
  phone: '6281234567890',
  role: 'customer',
  price_tier: 'retail',
  shop_name: null,
  wholesale_status: 'none',
  wholesale_application: null,
}

let auth
function show(user) {
  auth = { user, updateUser: vi.fn(), logout: vi.fn().mockResolvedValue() }
  render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/akun']}>
        <Routes>
          <Route path="/akun" element={<Account />} />
          <Route path="/masuk" element={<p>Halaman masuk</p>} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

beforeEach(() => api.mockReset())
afterEach(cleanup)

test('tamu diarahkan ke /masuk', () => {
  show(null)
  expect(screen.getByText('Halaman masuk')).toBeTruthy()
})

test('menampilkan inisial, nama, dan nomor HP', () => {
  show(siti)
  expect(screen.getByText('S')).toBeTruthy()
  expect(screen.getByText('Siti Aminah')).toBeTruthy()
  expect(screen.getByText('0812-3456-7890')).toBeTruthy()
})

test('Ubah → Simpan memanggil PATCH /me lalu updateUser', async () => {
  const saved = { ...siti, name: 'Siti A.' }
  api.mockResolvedValueOnce(saved)
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  fireEvent.change(screen.getByLabelText('Nama'), { target: { value: 'Siti A.' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith(saved))
  expect(api).toHaveBeenCalledWith('/me', { method: 'PATCH', body: { name: 'Siti A.', shop_name: null } })
})

test('422 dengan field menampilkan pesan di field itu', async () => {
  api.mockRejectedValueOnce(new ApiError(422, { code: 'VALIDATION_ERROR', message: 'Nama terlalu panjang.', field: 'name' }))
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await screen.findByText('Nama terlalu panjang.')
  expect(screen.getByLabelText('Nama').getAttribute('aria-invalid')).toBe('true')
  expect(screen.getByLabelText('Nama').value).toBe('Siti Aminah')
})

test('nama kosong ditolak sebelum dikirim', () => {
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  fireEvent.change(screen.getByLabelText('Nama'), { target: { value: '  ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  expect(screen.getByText('Nama wajib diisi.')).toBeTruthy()
  expect(api).not.toHaveBeenCalled()
})

test('pemilik melihat Dasbor toko; pembeli tidak', () => {
  show(siti)
  expect(screen.queryByRole('link', { name: 'Dasbor toko' })).toBeNull()
  cleanup()
  show({ ...siti, role: 'owner' })
  expect(screen.getByRole('link', { name: 'Dasbor toko' }).getAttribute('href')).toBe('/dashboard-pemilik')
})

test('Pesanan saya dan Keluar', async () => {
  show(siti)
  expect(screen.getByRole('link', { name: 'Pesanan saya' }).getAttribute('href')).toBe('/pesanan')
  fireEvent.click(screen.getByRole('button', { name: 'Keluar' }))
  await screen.findByText('Halaman masuk')
  expect(auth.logout).toHaveBeenCalled()
})
