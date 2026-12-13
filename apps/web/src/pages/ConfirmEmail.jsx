import { useEffect, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../lib/api.js'
import { useAuth } from '../lib/auth.js'

const RESULT = {
  ok: {
    title: 'Email berhasil dikonfirmasi',
    text: 'Kabar status pesanan akan dikirim ke email ini, dan email ini bisa dipakai untuk masuk.',
    to: '/',
    action: 'Ke beranda',
  },
  invalid: {
    title: 'Tautan tidak berlaku',
    text: 'Tautan sudah dipakai atau lewat 24 jam. Minta tautan baru di Akun saya.',
    to: '/akun',
    action: 'Buka Akun saya',
  },
  taken: {
    title: 'Email sudah dipakai',
    text: 'Email ini sudah dikonfirmasi di akun lain. Pakai email lain di Akun saya.',
    to: '/akun',
    action: 'Buka Akun saya',
  },
}

export default function ConfirmEmail() {
  const token = useSearchParams()[0].get('token') ?? ''
  const { user, updateUser } = useAuth()
  const [state, setState] = useState(token ? 'loading' : 'invalid')
  const started = useRef(false)

  useEffect(() => {
    if (!token || started.current) return // StrictMode menjalankan efek dua kali; token sekali pakai.
    started.current = true
    window.history.replaceState(null, '', '/konfirmasi-email') // token tidak tertinggal di riwayat/URL
    api('/auth/verify-email', { method: 'POST', body: { token } })
      .then(async () => {
        setState('ok')
        if (user) {
          try {
            updateUser(await api('/me'))
          } catch { /* segar ulang gagal: konfirmasi tetap berhasil */ }
        }
      })
      .catch((err) => {
        if (err.code === 'INVALID_TOKEN' || err.status === 422) setState('invalid')
        else if (err.code === 'EMAIL_TAKEN') setState('taken')
        else setState('error')
      })
  }, [token]) // eslint-disable-line react-hooks/exhaustive-deps

  const r = RESULT[state]
  return (
    <div className="flex min-h-dvh flex-col items-center justify-start bg-gradient-to-b from-[#FBE4E8] via-[#FDF2E9] to-white px-4 py-6 lg:justify-center">
      <div className="w-full max-w-[440px] rounded-3xl bg-white p-6 shadow-sm sm:p-9">
        <img src="/logo.png" alt="Tera' Bulen" className="mx-auto mb-6 h-14 w-auto object-contain" />
        {state === 'loading' && (
          <p role="status" className="text-center text-sm text-meta">
            Mengonfirmasi email…
          </p>
        )}
        {state === 'error' && (
          <p role="alert" className="text-center text-sm font-medium text-red-700">
            Gagal mengonfirmasi. Coba buka tautan lagi.
          </p>
        )}
        {state === 'error' && (
          <Link to="/akun" className="btn-primary mt-4 h-11 w-full justify-center rounded-full text-sm font-semibold">
            Buka Akun saya
          </Link>
        )}
        {r && (
          <div className="step-in">
            <h1 className="mb-1.5 text-xl font-bold text-navy sm:text-2xl">{r.title}</h1>
            <p className="mb-6 text-xs leading-relaxed text-meta sm:text-sm">{r.text}</p>
            <Link to={r.to} className="btn-primary h-11 w-full justify-center rounded-full text-sm font-semibold">
              {r.action}
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}
