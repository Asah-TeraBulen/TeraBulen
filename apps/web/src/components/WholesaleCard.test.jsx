// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { useState } from 'react'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api, ApiError } from '../lib/api.js'
import WholesaleCard from './WholesaleCard.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const base = { id: 1, name: 'Siti Aminah', phone: '6281234567890', role: 'customer', price_tier: 'retail', shop_name: null }
const user = (wholesale_status, extra = {}) => ({ ...base, wholesale_status, wholesale_application: null, ...extra })

beforeEach(() => api.mockReset())
afterEach(cleanup)

test.each([
  ['none', 'Ajukan akun warung'],
  ['pending', 'Menunggu persetujuan toko'],
  ['approved', 'Harga warung berlaku di semua halaman.'],
])('status %s menampilkan %s', (status, text) => {
  render(<WholesaleCard user={user(status)} onChange={() => {}} />)
  expect(screen.getByText(text)).toBeTruthy()
})

test('rejected menampilkan pesan toko dan tombol Ajukan lagi', () => {
  const app = { id: 3, status: 'rejected', shop_name: 'Warung Siti', rejection_message: 'Alamat warung belum jelas.' }
  render(<WholesaleCard user={user('rejected', { wholesale_application: app })} onChange={() => {}} />)
  expect(screen.getByText('Alamat warung belum jelas.')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Ajukan lagi' })).toBeTruthy()
})

function openAndFill() {
  fireEvent.click(screen.getByRole('button', { name: 'Ajukan akun warung' }))
  fireEvent.change(screen.getByLabelText('Nama warung'), { target: { value: 'Warung Bu Siti' } })
}

test('kirim pengajuan → POST lalu GET /me lalu onChange', async () => {
  const fresh = user('pending')
  api.mockResolvedValueOnce({ id: 9, status: 'pending' }).mockResolvedValueOnce(fresh)
  const onChange = vi.fn()
  render(<WholesaleCard user={user('none')} onChange={onChange} />)
  openAndFill()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim pengajuan' }))
  await waitFor(() => expect(onChange).toHaveBeenCalledWith(fresh))
  expect(api).toHaveBeenNthCalledWith(1, '/me/wholesale-application', {
    method: 'POST',
    body: { shop_name: 'Warung Bu Siti', shop_address: null, note: null },
  })
  expect(api).toHaveBeenNthCalledWith(2, '/me')
})

test('tombol terkunci saat mengirim (tidak bisa kirim dua kali)', async () => {
  let finish
  api.mockReturnValueOnce(new Promise((r) => (finish = r))).mockResolvedValueOnce(user('pending'))
  render(<WholesaleCard user={user('none')} onChange={() => {}} />)
  openAndFill()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim pengajuan' }))
  const busy = await screen.findByRole('button', { name: 'Memproses…' })
  expect(busy.disabled).toBe(true)
  fireEvent.click(busy)
  expect(api).toHaveBeenCalledTimes(1)
  finish({})
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2))
})

test('409 APPLICATION_EXISTS → pesan server tampil dan status dimuat ulang', async () => {
  const fresh = user('pending')
  api
    .mockRejectedValueOnce(new ApiError(409, { code: 'APPLICATION_EXISTS', message: 'Pengajuan masih diproses.' }))
    .mockResolvedValueOnce(fresh)
  render(<Stateful initial={user('none')} />)
  openAndFill()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim pengajuan' }))
  await screen.findByText('Menunggu persetujuan toko')
  expect(screen.getByText('Pengajuan masih diproses.')).toBeTruthy()
  expect(screen.queryByLabelText('Nama warung')).toBeNull()
  expect(api).toHaveBeenLastCalledWith('/me')
})

// Pemakai asli (Akun saya) memperbarui user lewat updateUser; di sini lewat state lokal.
function Stateful({ initial }) {
  const [u, setU] = useState(initial)
  return <WholesaleCard user={u} onChange={setU} />
}

test('berhasil → form tertutup dan status menjadi pending', async () => {
  api.mockResolvedValueOnce({ id: 9, status: 'pending' }).mockResolvedValueOnce(user('pending'))
  render(<Stateful initial={user('none')} />)
  openAndFill()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim pengajuan' }))
  await screen.findByText('Menunggu persetujuan toko')
  expect(screen.queryByRole('button', { name: 'Kirim pengajuan' })).toBeNull()
})

test('422 dengan field menampilkan pesan di field itu', async () => {
  api.mockRejectedValueOnce(new ApiError(422, { code: 'VALIDATION_ERROR', message: 'Nama warung terlalu panjang.', field: 'shop_name' }))
  render(<WholesaleCard user={user('none')} onChange={() => {}} />)
  openAndFill()
  fireEvent.click(screen.getByRole('button', { name: 'Kirim pengajuan' }))
  await screen.findByText('Nama warung terlalu panjang.')
  expect(screen.getByLabelText('Nama warung').getAttribute('aria-invalid')).toBe('true')
})
