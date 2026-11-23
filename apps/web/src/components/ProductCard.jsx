import { useState } from 'react'
import { Package } from 'lucide-react'
import { formatRupiah } from '../lib/format.js'

const BADGE = {
  available: { cls: 'bg-green-3 text-green-11', text: () => 'Tersedia' },
  low: { cls: 'bg-amber-3 text-amber-11', text: (p) => `Sisa ${p.stock}` },
  out: { cls: 'bg-red-3 text-red-11', text: () => 'Habis' },
}

export function StockBadge({ product }) {
  const b = BADGE[product.stock_status] ?? BADGE.available
  return (
    <span className={`inline-flex h-6 items-center rounded-full px-2 text-meta lg:h-5 lg:text-meta-d ${b.cls} ring-1 ring-current/20`}>
      {b.text(product)}
    </span>
  )
}

// Tombol Tambah dan stepper (C-06) menyusul bersama keranjang.
export default function ProductCard({ product, eager = false }) {
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <ProductImage src={product.image_url} eager={eager} />
      <div className="flex flex-1 flex-col items-start gap-1 p-3">
        <h3 className="line-clamp-2" title={product.name}>
          {product.name}
        </h3>
        <p className="text-meta text-ink-10 lg:text-meta-d">{product.unit_label}</p>
        <p className="mt-auto text-title text-brand-9 tabular-nums">{formatRupiah(product.price)}</p>
        {product.price_tier === 'wholesale' && <p className="text-meta text-green-11 lg:text-meta-d">Harga warung</p>}
        <StockBadge product={product} />
      </div>
    </article>
  )
}

function ProductImage({ src, eager }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="flex aspect-square items-center justify-center bg-ink-3 lg:aspect-[4/3]">
      {src && !failed ? (
        <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} className="size-full object-contain" />
      ) : (
        <Package size={24} strokeWidth={1.5} className="text-ink-9" aria-hidden />
      )}
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="aspect-square bg-ink-3 lg:aspect-[4/3]" />
      <div className="space-y-2 p-3">
        <div className="h-4 w-4/5 rounded bg-ink-3" />
        <div className="h-3 w-1/3 rounded bg-ink-3" />
        <div className="h-5 w-1/2 rounded bg-ink-3" />
        <div className="h-5 w-16 rounded-full bg-ink-3" />
      </div>
    </div>
  )
}
