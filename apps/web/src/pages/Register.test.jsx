// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { api } from '../lib/api.js'
import { AuthContext } from '../lib/auth.jsx'
import Register from './Register.jsx'

vi.mock('../lib/api.js', async (orig) => ({ ...(await orig()), api: vi.fn() }))

const register = vi.fn()

beforeEach(() => {
  api.mockReturnValue(new Promise(() => {}))
  register.mockReset().mockResolvedValue({})
})
afterEach(cleanup)

function fill(password, confirm) {
  render(
    <AuthContext.Provider value={{ user: null, login: vi.fn(), register }}>
      <MemoryRouter initialEntries={['/daftar']}>
        <Register />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
  fireEvent.change(screen.getByPlaceholderText('Nama Lengkap'), { target: { value: 'Budi' } })
  fireEvent.change(screen.getByPlaceholderText('081234567890'), { target: { value: '081234567890' } })
  fireEvent.change(screen.getByLabelText('Kata sandi'), { target: { value: password } })
  fireEvent.change(screen.getByLabelText('Ulangi kata sandi'), { target: { value: confirm } })
  fireEvent.click(screen.getByRole('button', { name: /Buat akun/ }))
}

test('kata sandi dan konfirmasi berbeda: tidak dikirim, muncul pesan', async () => {
  fill('rahasia-kuat-1', 'rahasia-kuat-2')
  expect((await screen.findByRole('alert')).textContent).toBe('Konfirmasi kata sandi tidak sama.')
  expect(register).not.toHaveBeenCalled()
  expect(screen.getByLabelText('Ulangi kata sandi').value).toBe('rahasia-kuat-2')
})

test('kata sandi sama: register dipanggil tanpa field konfirmasi', async () => {
  fill('rahasia-kuat-1', 'rahasia-kuat-1')
  await waitFor(() => expect(register).toHaveBeenCalledTimes(1))
  expect(register.mock.calls[0][0]).toEqual({
    name: 'Budi', phone: '081234567890', email: null, password: 'rahasia-kuat-1', shop_name: null,
  })
})
