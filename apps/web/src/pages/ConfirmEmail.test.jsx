// @vitest-environment jsdom
import { StrictMode } from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { api, ApiError } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import ConfirmEmail from './ConfirmEmail.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const token = 'a'.repeat(43)
function show(url, user = null) {
  render(
    <StrictMode>
      <AuthContext.Provider value={{ user, updateUser: vi.fn() }}>
        <MemoryRouter initialEntries={[url]}>
          <ConfirmEmail />
        </MemoryRouter>
      </AuthContext.Provider>
    </StrictMode>,
  )
}

beforeEach(() => api.mockReset())
afterEach(cleanup)

test('memanggil verify-email tepat sekali dan menampilkan berhasil', async () => {
  api.mockResolvedValueOnce({ email_verified: true })
  show(`/konfirmasi-email?token=${token}`)
  await screen.findByText('Email berhasil dikonfirmasi')
  expect(api).toHaveBeenCalledTimes(1)
  expect(api).toHaveBeenCalledWith('/auth/verify-email', { method: 'POST', body: { token } })
})

test('INVALID_TOKEN menampilkan Tautan tidak berlaku', async () => {
  api.mockRejectedValueOnce(new ApiError(400, { code: 'INVALID_TOKEN', message: 'x' }))
  show(`/konfirmasi-email?token=${token}`)
  await screen.findByText('Tautan tidak berlaku')
})

test('EMAIL_TAKEN menampilkan Email sudah dipakai', async () => {
  api.mockRejectedValueOnce(new ApiError(409, { code: 'EMAIL_TAKEN', message: 'x' }))
  show(`/konfirmasi-email?token=${token}`)
  await screen.findByText('Email sudah dipakai')
})

test('tanpa token: API tidak dipanggil', async () => {
  show('/konfirmasi-email')
  await screen.findByText('Tautan tidak berlaku')
  expect(api).not.toHaveBeenCalled()
})
