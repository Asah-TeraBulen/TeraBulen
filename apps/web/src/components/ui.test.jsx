// @vitest-environment jsdom
import { afterEach, expect, test } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { Field, StockBadge, ToastProvider } from './ui.jsx'
import { useToast } from './toast.js'

afterEach(cleanup)

test('StockBadge sesuai stock_status', () => {
  render(<StockBadge status="low" stock={3} />)
  expect(screen.getByText('Sisa 3')).toBeTruthy()
  render(<StockBadge status="out" stock={0} />)
  expect(screen.getByText('Habis')).toBeTruthy()
  render(<StockBadge status="available" stock={40} />)
  expect(screen.getByText('Tersedia')).toBeTruthy()
})

test('Field menampilkan error dan aria-invalid', () => {
  render(<Field label="Nomor HP" error="Nomor HP tidak valid." />)
  const input = screen.getByLabelText('Nomor HP')
  expect(input.getAttribute('aria-invalid')).toBe('true')
  expect(document.getElementById(input.getAttribute('aria-describedby')).textContent).toBe('Nomor HP tidak valid.')
})

test('toast tampil lalu hilang setelah 2 detik', async () => {
  function Add() {
    const toast = useToast()
    return <button onClick={() => toast('Gula pasir masuk keranjang')}>Tambah</button>
  }
  render(
    <ToastProvider>
      <Add />
    </ToastProvider>,
  )
  fireEvent.click(screen.getByText('Tambah'))
  expect(screen.getByText('Gula pasir masuk keranjang')).toBeTruthy()
  await act(() => new Promise((r) => setTimeout(r, 2100)))
  expect(screen.queryByText('Gula pasir masuk keranjang')).toBeNull()
})
