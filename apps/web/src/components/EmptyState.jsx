import { CircleAlert, SearchX } from 'lucide-react'

// C-11: apa yang kosong/gagal, lalu apa yang bisa dilakukan.
export default function EmptyState({ title, hint, error = false, children }) {
  const Icon = error ? CircleAlert : SearchX
  return (
    <div role={error ? 'alert' : undefined} className="flex flex-col items-start gap-3 rounded-lg bg-ink-2 p-5 ring-1 ring-ink-6">
      <Icon size={18} className="text-ink-11" aria-hidden />
      <div>
        <p>{title}</p>
        {hint && <p className="text-ink-11">{hint}</p>}
      </div>
      {children}
    </div>
  )
}
