import { CircleAlert, SearchX } from 'lucide-react'

// C-11: apa yang kosong/gagal, lalu apa yang bisa dilakukan.
export default function EmptyState({ title, hint, error = false, children }) {
  const Icon = error ? CircleAlert : SearchX
  return (
    <div role={error ? 'alert' : undefined} className="flex flex-col items-start gap-3 rounded-card border border-line bg-white p-5">
      <Icon size={18} className="text-meta" aria-hidden />
      <div>
        <p>{title}</p>
        {hint && <p className="text-meta">{hint}</p>}
      </div>
      {children}
    </div>
  )
}
