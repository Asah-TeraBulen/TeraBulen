// @vitest-environment jsdom
import { afterEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import Guide from './Guide.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn(() => new Promise(() => {})) }))
afterEach(cleanup)

const show = (user) =>
  render(
    <AuthContext.Provider value={{ user }}>
      <MemoryRouter>
        <Guide />
      </MemoryRouter>
    </AuthContext.Provider>,
  )

test('pembeli melihat langkah belanja, tanpa bagian pemilik', () => {
  show(null)
  expect(screen.getByRole('heading', { name: '3. Bayar dengan QRIS (maks. 1 jam)' })).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Untuk pemilik toko' })).toBeNull()
  expect(api).toHaveBeenCalled()
})

test('pemilik juga melihat panduan dasbor', () => {
  show({ id: 1, name: 'Pemilik', role: 'owner' })
  expect(screen.getByRole('heading', { name: 'Untuk pemilik toko' })).toBeTruthy()
  expect(screen.getByRole('heading', { name: '1. Periksa pembayaran' })).toBeTruthy()
})
