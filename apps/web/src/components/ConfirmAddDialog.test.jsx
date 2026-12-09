// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router'
import { AuthContext, OWNER_SHOP_BLOCKED } from '../lib/auth.jsx'
import { getCart } from '../lib/cart.js'
import { formatRupiah } from '../lib/format.js'
import { ToastProvider } from './ui.jsx'
import ProductCard from './ProductCard.jsx'
import ConfirmAddDialog from './ConfirmAddDialog.jsx'

// jsdom belum punya showModal/close.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true
  }
  HTMLDialogElement.prototype.close = function () {
    if (!this.open) return
    this.open = false
    this.dispatchEvent(new Event('close'))
  }
})
beforeEach(() => localStorage.clear())
afterEach(cleanup)

const minyak = { id: 7, name: 'Minyak Goreng 1 L', price: 18000, unit: 'botol', stock: 10, stock_status: 'available' }

function renderCard(user = { id: 1, role: 'customer' }) {
  render(
    <AuthContext.Provider value={{ user }}>
      <ToastProvider>
        <MemoryRouter>
          <Routes>
            <Route path="/" element={<ProductCard product={minyak} />} />
            <Route path="/masuk" element={<h1>Halaman masuk</h1>} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </AuthContext.Provider>,
  )
}

function showCard() {
  renderCard()
  fireEvent.click(screen.getByRole('button', { name: 'Tambah Minyak Goreng 1 L ke keranjang' }))
  return screen.getByRole('dialog', { name: 'Tambah ke keranjang?', hidden: true })
}

test('tombol + membuka konfirmasi dan belum menambah ke keranjang', () => {
  const dialog = showCard()
  expect(dialog.open).toBe(true)
  expect(getCart()).toEqual([])
})

test('konfirmasi menambah 1 barang, klik ganda tetap 1', () => {
  const dialog = showCard()
  const confirm = within(dialog).getByRole('button', { name: 'Tambah ke keranjang', hidden: true })
  fireEvent.click(confirm)
  fireEvent.click(confirm)
  expect(getCart()).toMatchObject([{ id: 7, qty: 1 }])
  expect(dialog.open).toBe(false)
})

test('Batal dan Esc menutup tanpa menambah', () => {
  const dialog = showCard()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Batal', hidden: true }))
  expect(dialog.open).toBe(false)

  fireEvent.click(screen.getByRole('button', { name: 'Tambah Minyak Goreng 1 L ke keranjang' }))
  expect(dialog.open).toBe(true)
  dialog.close() // Esc: browser menutup dialog lewat close()
  expect(getCart()).toEqual([])
})

test('jumlah bisa diatur di dialog, dibatasi stok, dan jumlah itu yang dikonfirmasi', () => {
  const onConfirm = vi.fn()
  render(<ConfirmAddDialog product={minyak} qty={3} stock={5} open onConfirm={onConfirm} onClose={vi.fn()} />)
  expect(screen.getByText('3 × botol')).toBeTruthy()
  expect(screen.getByText(formatRupiah(54000))).toBeTruthy()

  const plus = screen.getByRole('button', { name: 'Tambah jumlah' })
  fireEvent.click(plus)
  fireEvent.click(plus)
  fireEvent.click(plus) // sudah di batas stok 5
  expect(screen.getByText('5 × botol')).toBeTruthy()
  expect(plus.disabled).toBe(true)

  fireEvent.click(screen.getByRole('button', { name: 'Tambah ke keranjang' }))
  expect(onConfirm).toHaveBeenCalledWith(5)
})

test('jumlah tidak bisa kurang dari 1', () => {
  render(<ConfirmAddDialog product={minyak} qty={1} open onConfirm={vi.fn()} onClose={vi.fn()} />)
  expect(screen.getByRole('button', { name: 'Kurangi jumlah' }).disabled).toBe(true)
})

test('dari kartu produk: tambah jumlah jadi 2 lalu konfirmasi', () => {
  const dialog = showCard()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Tambah jumlah', hidden: true }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Tambah ke keranjang', hidden: true }))
  expect(getCart()).toMatchObject([{ id: 7, qty: 2 }])
})

test('dibuka ulang, jumlah kembali ke awal', () => {
  const dialog = showCard()
  fireEvent.click(within(dialog).getByRole('button', { name: 'Tambah jumlah', hidden: true }))
  fireEvent.click(within(dialog).getByRole('button', { name: 'Batal', hidden: true }))
  fireEvent.click(screen.getByRole('button', { name: 'Tambah Minyak Goreng 1 L ke keranjang' }))
  expect(within(dialog).getByText('1 × botol')).toBeTruthy()
})

test('tamu diarahkan ke halaman masuk dan keranjang tetap kosong', () => {
  renderCard(null)
  fireEvent.click(screen.getByRole('button', { name: 'Tambah Minyak Goreng 1 L ke keranjang' }))
  expect(screen.getByRole('heading', { name: 'Halaman masuk' })).toBeTruthy()
  expect(getCart()).toEqual([])
})

test('pemilik: tombol + tetap ada, klik ditolak tanpa dialog dan keranjang kosong', () => {
  renderCard({ id: 9, role: 'owner' })
  fireEvent.click(screen.getByRole('button', { name: 'Tambah Minyak Goreng 1 L ke keranjang' }))
  expect(screen.getByText(OWNER_SHOP_BLOCKED)).toBeTruthy()
  expect(document.querySelector('dialog[open]')).toBeNull()
  expect(localStorage.getItem('terabulen_cart')).toBeNull()
})
