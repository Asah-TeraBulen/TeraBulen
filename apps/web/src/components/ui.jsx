import { createContext, useCallback, useContext, useEffect, useId, useState } from 'react'

const BUTTON = { primary: 'btn-primary', secondary: 'btn-secondary', danger: 'btn-danger' }

// Aturan tombol: docs/mockup/README.md §4. Satu area hanya punya satu primary.
export function Button({ variant = 'primary', className = '', type = 'button', ...props }) {
  return <button type={type} className={`${BUTTON[variant]} ${className}`} {...props} />
}

// Field HP 16px supaya iOS tidak zoom; error dibacakan lewat aria-describedby.
export function Field({ label, error, hint, id, className = '', ...input }) {
  const auto = useId()
  const fieldId = id ?? auto
  const noteId = `${fieldId}-note`
  const note = error || hint
  return (
    <div className={`flex flex-col gap-1.5 ${className}`}>
      <label htmlFor={fieldId}>{label}</label>
      <input
        id={fieldId}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={note ? noteId : undefined}
        className={`h-11 rounded-field border bg-white px-4 text-base text-navy placeholder:text-meta focus:outline-2 focus:outline-navy lg:h-9 lg:text-body-d ${error ? 'border-bad' : 'border-line'}`}
        {...input}
      />
      {note && (
        <p id={noteId} className={`text-meta lg:text-meta-d ${error ? 'text-bad' : 'text-meta'}`}>
          {note}
        </p>
      )}
    </div>
  )
}

export function Chip({ active = false, className = '', type = 'button', ...props }) {
  return <button type={type} aria-pressed={active} className={`chip ${active ? 'chip-active' : ''} ${className}`} {...props} />
}

const TONE = {
  ok: 'bg-ok-tint text-ok',
  warn: 'bg-warn-tint text-warn',
  bad: 'bg-bad-tint text-bad',
  active: 'bg-rose-tint text-navy',
  accent: 'bg-pink text-navy',
}

export function Badge({ tone = 'ok', className = '', children }) {
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2.5 text-meta lg:h-5 lg:px-2 lg:text-meta-d ${TONE[tone]} ${className}`}>
      {children}
    </span>
  )
}

const STOCK = {
  available: { tone: 'ok', text: () => 'Tersedia' },
  low: { tone: 'warn', text: (n) => `Sisa ${n}` },
  out: { tone: 'bad', text: () => 'Habis' },
}

export function StockBadge({ status, stock }) {
  const s = STOCK[status] ?? STOCK.available
  return <Badge tone={s.tone}>{s.text(stock)}</Badge>
}

// C-14: satu kalimat hasil aksi, hilang sendiri setelah 2 detik.
const ToastContext = createContext(() => {})

export function ToastProvider({ children }) {
  const [toast, setToast] = useState(null)
  const show = useCallback((text) => setToast({ text, key: Date.now() }), [])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(null), 2000)
    return () => clearTimeout(t)
  }, [toast])

  return (
    <ToastContext.Provider value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-4 z-50 flex justify-center lg:inset-x-auto lg:top-auto lg:right-6 lg:bottom-6">
        {toast && (
          <p key={toast.key} className="w-full max-w-[358px] rounded-field bg-navy px-4 py-3 text-white shadow-soft lg:w-[400px] lg:max-w-none">
            {toast.text}
          </p>
        )}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast() {
  return useContext(ToastContext)
}
