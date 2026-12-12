// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import OrderStatus from './OrderStatus.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const order = (over) => ({
  id: 1,
  code: 'TB-0001',
  fulfillment: 'pickup',
  timeline: [{ step: 'created', state: 'done', at: '2026-12-12T06:52:00+07:00' }],
  items: [],
  subtotal: 15500,
  shipping_fee: 0,
  total: 15500,
  delivery: null,
  payment_proof: null,
  ...over,
})

function show() {
  render(
    <AuthContext.Provider value={{ user: { id: 1, role: 'customer' } }}>
      <MemoryRouter initialEntries={['/pesanan/1']}>
        <Routes>
          <Route path="/pesanan/:id" element={<OrderStatus />} />
        </Routes>
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

const rejectedAt = '2026-12-12T07:10:00+07:00'

beforeEach(() => api.mockReset())
afterEach(cleanup)

test('alasan penolakan tampil di kotak sendiri dengan catatan toko', async () => {
  api.mockResolvedValue(order({ status: 'payment_rejected',
    rejection: { reason: 'other', message: 'bukti yang terkirim tidak sesuai', rejected_at: rejectedAt } }))
  show()
  const box = await screen.findByRole('region', { name: 'Alasan penolakan' })
  expect(within(box).getByText('Ditolak oleh toko')).toBeTruthy()
  expect(within(box).getByText('Catatan toko: bukti yang terkirim tidak sesuai')).toBeTruthy()
})

test('tanpa catatan, kotak menampilkan label alasan, bukan kode', async () => {
  api.mockResolvedValue(order({ status: 'payment_rejected',
    rejection: { reason: 'amount_mismatch', message: null, rejected_at: rejectedAt } }))
  show()
  const box = await screen.findByRole('region', { name: 'Alasan penolakan' })
  expect(within(box).getByText('Nominal transfer tidak sesuai')).toBeTruthy()
  expect(screen.queryByText(/amount_mismatch/)).toBeNull()
  expect(screen.queryByText(/Catatan toko/)).toBeNull()
})

test('alasan baru yang tidak dikenal tampil apa adanya', async () => {
  api.mockResolvedValue(order({ status: 'payment_rejected',
    rejection: { reason: 'fraud', message: null, rejected_at: rejectedAt } }))
  show()
  const box = await screen.findByRole('region', { name: 'Alasan penolakan' })
  expect(within(box).getByText('fraud')).toBeTruthy()
})

test('pesanan yang tidak ditolak tidak punya kotak alasan', async () => {
  api.mockResolvedValue(order({ status: 'processing', rejection: null }))
  show()
  await screen.findByText('Pesanan TB-0001')
  expect(screen.queryByRole('region', { name: 'Alasan penolakan' })).toBeNull()
})

const proof = { image_url: 'https://cdn.test/bukti.jpg?token=x', uploaded_at: '2026-12-12T07:00:00+07:00' }

test('bukti bayar tampil sebagai thumbnail yang membuka ukuran penuh', async () => {
  api.mockResolvedValue(order({ status: 'awaiting_verification', payment_proof: proof }))
  show()
  const img = await screen.findByRole('img', { name: 'Bukti bayar TB-0001' })
  expect(img.getAttribute('src')).toBe(proof.image_url)
  const link = screen.getByRole('link', { name: 'Lihat bukti bayar TB-0001 ukuran penuh' })
  expect(link.getAttribute('href')).toBe(proof.image_url)
  expect(link.getAttribute('target')).toBe('_blank')
  expect(screen.queryByText(/belum bisa dimuat/)).toBeNull()
})

test('foto bukti yang gagal dimuat diganti pesan muat ulang', async () => {
  api.mockResolvedValue(order({ status: 'awaiting_verification', payment_proof: proof }))
  show()
  fireEvent.error(await screen.findByRole('img', { name: 'Bukti bayar TB-0001' }))
  expect(screen.queryByRole('img', { name: 'Bukti bayar TB-0001' })).toBeNull()
  expect(screen.queryByRole('link', { name: /ukuran penuh/ })).toBeNull()
  expect(screen.getByText('Foto bukti belum bisa dimuat. Muat ulang halaman.')).toBeTruthy()
})

test('tanpa image_url tidak ada thumbnail maupun tautan', async () => {
  api.mockResolvedValue(order({ status: 'awaiting_verification', payment_proof: { ...proof, image_url: null } }))
  show()
  await screen.findByText('Bukti bayar terkirim')
  expect(screen.queryByRole('img', { name: 'Bukti bayar TB-0001' })).toBeNull()
  expect(screen.queryByRole('link', { name: /ukuran penuh/ })).toBeNull()
  expect(screen.getByText('Foto bukti belum bisa dimuat. Muat ulang halaman.')).toBeTruthy()
})
