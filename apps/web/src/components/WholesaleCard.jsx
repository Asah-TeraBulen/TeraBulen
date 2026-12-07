import { useState } from 'react'
import { api } from '../lib/api.js'
import { Badge, Button, Field } from './ui.jsx'

// Status akun warung di Akun saya: docs/mockup/03-akun.md "Akun warung".
export default function WholesaleCard({ user, onChange }) {
  const [open, setOpen] = useState(false)
  const [notice, setNotice] = useState(null)
  const status = user.wholesale_status
  const app = user.wholesale_application

  return (
    <section aria-labelledby="judul-warung" className="card p-5 lg:p-6">
      <h2 id="judul-warung" className="text-title">
        {status === 'none' ? 'Punya warung?' : 'Akun warung'}
      </h2>
      {notice && !open && <p className="mt-2 text-meta lg:text-body-d">{notice}</p>}

      {open ? (
        <ApplyForm
          user={user}
          onDone={(fresh, message = null) => {
            setOpen(false)
            setNotice(message)
            onChange(fresh)
          }}
          onCancel={() => setOpen(false)}
        />
      ) : status === 'pending' ? (
        <div className="mt-3 flex flex-col items-start gap-2">
          <Badge tone="warn">Menunggu persetujuan toko</Badge>
          {app?.shop_name && <p className="text-meta lg:text-body-d">Diajukan untuk {app.shop_name}</p>}
        </div>
      ) : status === 'approved' ? (
        <div className="mt-3 flex flex-col items-start gap-2">
          <Badge tone="ok">Akun warung</Badge>
          <p className="text-meta lg:text-body-d">Harga warung berlaku di semua halaman.</p>
        </div>
      ) : status === 'rejected' ? (
        <div className="mt-3 flex flex-col items-start gap-3">
          <p className="w-full rounded-field bg-bad-tint px-4 py-3 text-bad">
            {app?.rejection_message || 'Pengajuan belum disetujui toko.'}
          </p>
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Ajukan lagi
          </Button>
        </div>
      ) : (
        <div className="mt-1 flex flex-col items-start gap-3">
          <p className="text-meta lg:text-body-d">Daftar sebagai akun warung untuk harga grosir.</p>
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Ajukan akun warung
          </Button>
        </div>
      )}
    </section>
  )
}

function ApplyForm({ user, onDone, onCancel }) {
  const [form, setForm] = useState({ shop_name: user.shop_name ?? '', shop_address: '', note: '' })
  const [error, setError] = useState(null)
  const [sending, setSending] = useState(false)
  const set = (key) => (e) => setForm({ ...form, [key]: e.target.value })
  const fieldError = (key) => (error?.field === key ? error.message : undefined)

  async function submit(e) {
    e.preventDefault()
    if (sending) return
    if (!form.shop_name.trim()) return setError({ field: 'shop_name', message: 'Nama warung wajib diisi.' })
    setSending(true)
    setError(null)
    try {
      await api('/me/wholesale-application', {
        method: 'POST',
        body: {
          shop_name: form.shop_name.trim(),
          shop_address: form.shop_address.trim() || null,
          note: form.note.trim() || null,
        },
      })
      onDone(await api('/me'))
    } catch (err) {
      setError(err)
      setSending(false)
      // 409: sudah ada pengajuan (mis. dari tab lain); tampilkan status terbaru.
      if (err.status === 409) api('/me').then((fresh) => onDone(fresh, err.message), () => {})
    }
  }

  return (
    <form onSubmit={submit} noValidate className="mt-4 flex flex-col gap-4">
      <Field label="Nama warung" value={form.shop_name} onChange={set('shop_name')} error={fieldError('shop_name')} maxLength={120} required />
      <Field label="Alamat warung (opsional)" value={form.shop_address} onChange={set('shop_address')} error={fieldError('shop_address')} />
      <Field
        label="Catatan untuk toko (opsional)"
        value={form.note}
        onChange={set('note')}
        error={fieldError('note')}
        placeholder="Warung di Jl. [nama jalan], belanja tiap minggu"
      />
      {error && !error.field && (
        <p role="alert" className="text-bad">
          {error.message}
        </p>
      )}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-start">
        <Button type="submit" disabled={sending}>
          {sending ? 'Memproses…' : 'Kirim pengajuan'}
        </Button>
        <Button variant="secondary" onClick={onCancel} disabled={sending}>
          Batal
        </Button>
      </div>
    </form>
  )
}
