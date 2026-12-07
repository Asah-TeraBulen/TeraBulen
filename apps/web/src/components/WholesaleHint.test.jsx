// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import WholesaleHint from './WholesaleHint.jsx'

const show = (user) =>
  render(
    <MemoryRouter>
      <WholesaleHint user={user} />
    </MemoryRouter>,
  )
const text = /Punya warung\?/

beforeEach(() => localStorage.clear())
afterEach(cleanup)

test('tamu melihat info, Ajukan → /daftar', () => {
  show(null)
  expect(screen.getByText(text)).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Ajukan' }).getAttribute('href')).toBe('/daftar')
})

test('akun eceran tanpa pengajuan: Ajukan → /akun', () => {
  show({ wholesale_status: 'none' })
  expect(screen.getByRole('link', { name: 'Ajukan' }).getAttribute('href')).toBe('/akun')
})

test.each(['pending', 'approved', 'rejected'])('status %s tidak melihat info', (status) => {
  show({ wholesale_status: status })
  expect(screen.queryByText(text)).toBeNull()
})

test('ditutup → hilang dan tetap hilang setelah render ulang', () => {
  show(null)
  fireEvent.click(screen.getByRole('button', { name: 'Tutup info akun warung' }))
  expect(screen.queryByText(text)).toBeNull()
  expect(localStorage.getItem('tb_wholesale_hint_closed')).toBe('1')
  cleanup()
  show(null)
  expect(screen.queryByText(text)).toBeNull()
})
