import { useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import { ChevronRight, CircleHelp, LayoutDashboard, LogOut, ReceiptText } from 'lucide-react'
import { api } from '../lib/api.js'
import { isOwner, useAuth } from '../lib/auth.js'
import { formatPhone } from '../lib/format.js'
import { Button, Field } from '../components/ui.jsx'
import WholesaleCard from '../components/WholesaleCard.jsx'

// Akun saya: docs/mockup/03-akun.md. Foto profil belum ada di contract, jadi avatar selalu inisial.
export default function Account() {
  const { user, updateUser, logout } = useAuth()
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)

  if (!user) return <Navigate to="/masuk" replace />

  async function handleLogout() {
    await logout()
    navigate('/masuk')
  }

  return (
    <div className="mx-auto flex w-full max-w-[640px] flex-col gap-4 px-4 py-6 sm:px-5 lg:gap-5 lg:py-10">
      <h1 className="text-heading">Akun saya</h1>

      <section aria-label="Profil" className="card p-5 lg:p-6">
        <div className="flex items-center gap-4">
          <span
            aria-hidden
            className="flex size-16 shrink-0 items-center justify-center rounded-full bg-rose-tint text-heading font-bold text-navy"
          >
            {user.name.trim().charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-title font-bold">{user.name}</p>
            <p className="text-meta lg:text-body-d">{formatPhone(user.phone)}</p>
            {user.shop_name && <p className="truncate text-meta lg:text-body-d">{user.shop_name}</p>}
            <EmailStatus user={user} onAdd={() => setEditing(true)} />
          </div>
          {!editing && (
            <Button variant="secondary" onClick={() => setEditing(true)}>
              Ubah
            </Button>
          )}
        </div>
        {editing && (
          <ProfileForm
            user={user}
            onSaved={(fresh) => {
              updateUser(fresh)
              setEditing(false)
            }}
            onCancel={() => setEditing(false)}
          />
        )}
      </section>

      {!isOwner(user) && <WholesaleCard user={user} onChange={updateUser} />}

      <nav aria-label="Menu akun" className="card flex flex-col p-2">
        {!isOwner(user) && (
          <Row to="/pesanan" icon={ReceiptText}>
            Pesanan saya
          </Row>
        )}
        {user.role === 'owner' && (
          <Row to="/dashboard-pemilik" icon={LayoutDashboard}>
            Dashboard toko
          </Row>
        )}
        <Row to="/panduan" icon={CircleHelp}>
          Cara belanja
        </Row>
        <button
          type="button"
          onClick={handleLogout}
          className="flex h-12 items-center gap-3 rounded-field px-3 text-bad transition-colors hover:bg-bad-tint"
        >
          <LogOut size={18} aria-hidden />
          Keluar
        </button>
      </nav>
    </div>
  )
}

function EmailStatus({ user, onAdd }) {
  const [sent, setSent] = useState(false)
  const [error, setError] = useState(null)
  const [busy, setBusy] = useState(false)
  const [seen, setSeen] = useState(user.email)
  if (seen !== user.email) { // email diganti: status kirim sebelumnya tidak berlaku lagi
    setSeen(user.email)
    setSent(false)
    setError(null)
  }

  async function resend() {
    if (busy) return
    setBusy(true)
    setError(null)
    try {
      await api('/me/email-verification', { method: 'POST' })
      setSent(true)
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (!user.email) {
    return (
      <button type="button" onClick={onAdd} className="text-meta font-semibold text-navy underline lg:text-body-d">
        Tambah email
      </button>
    )
  }
  return (
    <div className="text-meta lg:text-body-d">
      <p className="flex flex-wrap items-center gap-2">
        <span className="truncate">{user.email}</span>
        {user.email_verified ? (
          <span className="rounded-full bg-ok-tint px-2 py-0.5 text-xs font-semibold text-ok">Terkonfirmasi</span>
        ) : (
          <>
            <span>Belum dikonfirmasi</span>
            {sent ? (
              <span role="status">Tautan dikirim. Cek kotak masuk atau Spam.</span>
            ) : (
              <button type="button" onClick={resend} disabled={busy} className="font-semibold text-navy underline disabled:opacity-60">
                Kirim ulang
              </button>
            )}
          </>
        )}
      </p>
      {error && (
        <p role="alert" className="text-bad">
          {error}
        </p>
      )}
    </div>
  )
}

function Row({ to, icon: Icon, children }) {
  return (
    <Link to={to} className="flex h-12 items-center gap-3 rounded-field px-3 text-navy transition-colors hover:bg-rose-tint">
      <Icon size={18} aria-hidden />
      <span className="flex-1">{children}</span>
      <ChevronRight size={18} className="text-meta" aria-hidden />
    </Link>
  )
}

// Nomor HP tidak bisa diubah di MVP; hanya nama dan nama warung.
function ProfileForm({ user, onSaved, onCancel }) {
  const [form, setForm] = useState({ name: user.name, shop_name: user.shop_name ?? '', email: user.email ?? '' })
  const [error, setError] = useState(null)
  const [saving, setSaving] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const owner = isOwner(user)
  const fieldError = (key) => (error?.field === key ? error.message : undefined)

  async function submit(e) {
    e.preventDefault()
    if (saving) return
    if (!form.name.trim()) return setError({ field: 'name', message: 'Nama wajib diisi.' })
    setSaving(true)
    setError(null)
    try {
      onSaved(await api('/me', { method: 'PATCH', body: { name: form.name.trim(), shop_name: form.shop_name.trim() || null, email: form.email.trim() || null } }))
    } catch (err) {
      setError(err)
      setSaving(false)
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-5 flex flex-col gap-4 border-t border-line pt-5">
      <Field label="Nama" value={form.name} onChange={set('name')} error={fieldError('name')} autoComplete="name" required />
      {!owner && (
        <Field label="Nama warung atau toko (opsional)" value={form.shop_name} onChange={set('shop_name')} error={fieldError('shop_name')} />
      )}
      <Field
        label={owner ? 'Email' : 'Email (opsional)'}
        type="email"
        inputMode="email"
        autoComplete="email"
        value={form.email}
        onChange={set('email')}
        error={fieldError('email') && 'Format email belum benar.'}
        hint={owner ? 'Bisa dipakai untuk masuk setelah dikonfirmasi lewat tautan di email.' : 'Untuk kabar status pesanan. Boleh dikosongkan.'}
      />
      <p className="text-meta lg:text-body-d">Nomor HP tidak bisa diubah. Hubungi toko kalau nomor berganti.</p>
      {error && !error.field && (
        <p role="alert" className="text-bad">
          {error.message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button variant="secondary" type="submit" disabled={saving}>
          {saving ? 'Memproses…' : 'Simpan'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={saving}>
          Batal
        </Button>
      </div>
    </form>
  )
}
