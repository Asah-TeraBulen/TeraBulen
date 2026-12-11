// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { api } from '../../lib/api.js'
import { ToastProvider } from '../ui.jsx'
import OwnerProductsTab from './OwnerProductsTab.jsx'

vi.mock('../../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const GULA = { id: 7, code: 'G1', name: 'Gula', category_id: 1, category_name: 'Sembako', unit: 'PCS', retail_price: 15000, wholesale_price: 14000, stock: 10, low_stock_threshold: 3, image_url: null }

beforeEach(() => {
  api.mockReset().mockImplementation(async (path) => {
    if (path === '/categories') return [{ id: 1, name: 'Sembako' }]
    if (path.startsWith('/admin/products?')) return { items: [GULA], total: 1 }
    return GULA
  })
})
afterEach(cleanup)

const show = () => render(<ToastProvider><OwnerProductsTab /></ToastProvider>)
const patchBody = () => api.mock.calls.find(([path, opts]) => path === '/admin/products/7' && opts?.method === 'PATCH')?.[1].body

// Stok bisa berubah karena checkout selama form terbuka, jadi stok lama tidak boleh ikut terkirim.
test('ubah harga saja → stok tidak dikirim', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: /Ubah/ }))
  fireEvent.change(screen.getByDisplayValue('15000'), { target: { value: '16000' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }))
  await waitFor(() => expect(patchBody()).toBeTruthy())
  expect(patchBody()).toMatchObject({ retail_price: 16000 })
  expect(patchBody()).not.toHaveProperty('stock')
})

test('stok diubah pemilik → stok dikirim', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: /Ubah/ }))
  fireEvent.change(screen.getByDisplayValue('10'), { target: { value: '25' } })
  fireEvent.click(screen.getByRole('button', { name: 'Simpan perubahan' }))
  await waitFor(() => expect(patchBody()).toMatchObject({ stock: 25 }))
})

test('ada barang ditahan pesanan → label "Stok tersedia" dan keterangan jumlah ditahan', async () => {
  api.mockImplementation(async (path) => {
    if (path === '/categories') return [{ id: 1, name: 'Sembako' }]
    if (path.startsWith('/admin/products?')) return { items: [{ ...GULA, reserved_qty: 3 }], total: 1 }
    return GULA
  })
  show()
  fireEvent.click(await screen.findByRole('button', { name: /Ubah/ }))
  expect(screen.getByText('Stok tersedia')).toBeTruthy()
  expect(screen.getByText('3 lagi ditahan pesanan yang belum dikirim. Isi di rak = stok tersedia + 3.')).toBeTruthy()
})

test('tidak ada barang ditahan → tanpa keterangan', async () => {
  show()
  fireEvent.click(await screen.findByRole('button', { name: /Ubah/ }))
  expect(screen.queryByText(/ditahan pesanan/)).toBeNull()
})
