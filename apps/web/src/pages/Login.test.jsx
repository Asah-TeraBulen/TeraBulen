// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.js'
import Login from './Login.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

beforeEach(() => {
  api.mockReset()
})
afterEach(cleanup)

function show() {
  render(
    <AuthContext.Provider value={{ user: null, login: vi.fn() }}>
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

test('lupa kata sandi menautkan WhatsApp toko dari GET /store', async () => {
  api.mockResolvedValue({ whatsapp: '6281234567890' })
  show()
  const link = await screen.findByRole('link', { name: 'Lupa kata sandi?' })
  expect(link.getAttribute('title')).toBe('Hubungi toko: 0812-3456-7890')
  expect(link.getAttribute('href')).toBe('https://wa.me/6281234567890')
  expect(api).toHaveBeenCalledWith('/store', expect.anything())
  expect(screen.queryByText(/62812-3456-7890/)).toBeNull()
})

test('data toko belum ada → tanpa nomor karangan', () => {
  api.mockReturnValue(new Promise(() => {}))
  show()
  expect(screen.queryByRole('link', { name: /WhatsApp|08\d\d-/ })).toBeNull()
  expect(screen.queryByText(/62812-3456-7890/)).toBeNull()
})

test('kolom identitas memakai placeholder "Nomor atau email"', () => {
  api.mockReturnValue(new Promise(() => {}))
  show()
  expect(screen.getByPlaceholderText('Nomor atau email')).toBeTruthy()
})
