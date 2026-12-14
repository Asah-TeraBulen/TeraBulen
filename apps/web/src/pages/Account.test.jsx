// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { api, ApiError } from '../lib/api.js'
import { AuthContext } from '../lib/auth.js'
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
  expect(api).toHaveBeenCalledWith('/me', { method: 'PATCH', body: { name: 'Siti A.', shop_name: null, email: null } })
})

test('menyimpan email', async () => {
  api.mockResolvedValueOnce({ ...siti, email: 'budi@contoh.com' })
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  fireEvent.change(screen.getByLabelText('Email (opsional)'), { target: { value: ' budi@contoh.com ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(auth.updateUser).toHaveBeenCalled())
  expect(api.mock.calls[0][1].body.email).toBe('budi@contoh.com')
})

test('mengosongkan email mengirim null', async () => {
  api.mockResolvedValueOnce({ ...siti, email: null })
  show({ ...siti, email: 'budi@contoh.com' })
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  const input = screen.getByLabelText('Email (opsional)')
  expect(input.value).toBe('budi@contoh.com')
  fireEvent.change(input, { target: { value: '' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(auth.updateUser).toHaveBeenCalled())
  expect(api.mock.calls[0][1].body.email).toBeNull()
})

test('422 pada email menampilkan pesan format', async () => {
  api.mockRejectedValueOnce(new ApiError(422, { code: 'VALIDATION_ERROR', message: 'Data tidak valid.', field: 'email' }))
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Ubah' }))
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await screen.findByText('Format email belum benar.')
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

test('pemilik melihat Dashboard toko; pembeli tidak', () => {
  show(siti)
  expect(screen.queryByRole('link', { name: 'Dashboard toko' })).toBeNull()
  cleanup()
  show({ ...siti, role: 'owner' })
  expect(screen.getByRole('link', { name: 'Dashboard toko' }).getAttribute('href')).toBe('/dashboard-pemilik')
})

test('Pesanan saya dan Keluar', async () => {
  show(siti)
  expect(screen.getByRole('link', { name: 'Pesanan saya' }).getAttribute('href')).toBe('/pesanan')
  fireEvent.click(screen.getByRole('button', { name: 'Keluar' }))
  await screen.findByText('Halaman masuk')
  expect(auth.logout).toHaveBeenCalled()
})

test('email belum dikonfirmasi: Kirim ulang memanggil API lalu tampil pesan sukses', async () => {
  api.mockResolvedValueOnce(null)
  show({ ...siti, email: 'siti@contoh.com', email_verified: false })
  expect(screen.getByText('Belum dikonfirmasi')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim ulang' }))
  await screen.findByText('Tautan dikirim. Cek kotak masuk atau Spam.')
  expect(api).toHaveBeenCalledWith('/me/email-verification', { method: 'POST' })
})

test('email terkonfirmasi: ada Terkonfirmasi, tanpa Kirim ulang', () => {
  show({ ...siti, email: 'siti@contoh.com', email_verified: true })
  expect(screen.getByText('Terkonfirmasi')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Kirim ulang' })).toBeNull()
})

test('tanpa email: Tambah email membuka form Ubah', () => {
  show(siti)
  fireEvent.click(screen.getByRole('button', { name: 'Tambah email' }))
  expect(screen.getByLabelText('Email (opsional)')).toBeTruthy()
})

test('Kirim ulang dinonaktifkan saat proses: klik dua kali hanya satu POST', async () => {
  let done
  api.mockReturnValueOnce(new Promise((r) => (done = r)))
  show({ ...siti, email: 'siti@contoh.com', email_verified: false })
  const btn = screen.getByRole('button', { name: 'Kirim ulang' })
  fireEvent.click(btn)
  fireEvent.click(btn)
  expect(btn.disabled).toBe(true)
  done(null)
  await screen.findByRole('status')
  expect(api).toHaveBeenCalledTimes(1)
})

test('Kirim ulang 429 menampilkan pesan dari API', async () => {
  api.mockRejectedValueOnce(new ApiError(429, { code: 'TOO_MANY_REQUESTS', message: 'Tunggu sebentar sebelum mengirim ulang.' }))
  show({ ...siti, email: 'siti@contoh.com', email_verified: false })
  fireEvent.click(screen.getByRole('button', { name: 'Kirim ulang' }))
  await screen.findByText('Tunggu sebentar sebelum mengirim ulang.')
})

const owner = { ...siti, role: 'owner', email: null }

test('pemilik: tanpa kartu akun warung dan Pesanan saya, ada Dashboard toko', () => {
  show(owner)
  expect(screen.queryByRole('heading', { name: /Punya warung\?|Akun warung/ })).toBeNull()
  expect(screen.queryByRole('link', { name: /Pesanan saya/ })).toBeNull()
  expect(screen.getByRole('link', { name: /Dashboard toko/ })).toBeTruthy()
})

test('pemilik menambah email untuk masuk: PATCH /me tanpa field nama warung', async () => {
  const saved = { ...owner, email: 'pemilik@contoh.id', email_verified: false }
  api.mockResolvedValueOnce(saved)
  show(owner)
  fireEvent.click(screen.getByRole('button', { name: 'Tambah email' }))
  expect(screen.queryByLabelText(/Nama warung/)).toBeNull()
  expect(screen.getByText('Bisa dipakai untuk masuk setelah dikonfirmasi lewat tautan di email.')).toBeTruthy()
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'pemilik@contoh.id' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan' }))
  await waitFor(() => expect(auth.updateUser).toHaveBeenCalledWith(saved))
  expect(api).toHaveBeenCalledWith('/me', { method: 'PATCH', body: { name: 'Siti Aminah', shop_name: null, email: 'pemilik@contoh.id' } })
})
