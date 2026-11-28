import { useState } from 'react'
import { Package } from 'lucide-react'
import { formatRupiah } from '../lib/format.js'
import { Badge, StockBadge } from './ui.jsx'

// Tombol Tambah dan stepper (C-06) menyusul bersama keranjang.
export default function ProductCard({ product, eager = false }) {
  return (
    <article className="card flex h-full flex-col overflow-hidden">
      <ProductImage src={product.image_url} eager={eager} />
      <div className="flex flex-1 flex-col items-start gap-1 p-3">
        <h3 className="line-clamp-2" title={product.name}>
          {product.name}
        </h3>
        <p className="text-meta text-meta lg:text-meta-d">{product.unit_label}</p>
        <p className="mt-auto text-title font-bold text-navy tabular-nums">{formatRupiah(product.price)}</p>
        {product.price_tier === 'wholesale' && <Badge tone="active">Harga warung</Badge>}
        <StockBadge status={product.stock_status} stock={product.stock} />
      </div>
    </article>
  )
}

function ProductImage({ src, eager }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="flex aspect-square items-center justify-center bg-pink-soft lg:aspect-[4/3]">
      {src && !failed ? (
        <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} className="size-full object-contain" />
      ) : (
        <Package size={24} strokeWidth={1.5} className="text-muted" aria-hidden />
      )}
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="card overflow-hidden" aria-hidden>
      <div className="aspect-square bg-pink-soft lg:aspect-[4/3]" />
      <div className="space-y-2 p-3">
        <div className="h-4 w-4/5 rounded bg-pink-soft" />
        <div className="h-3 w-1/3 rounded bg-pink-soft" />
        <div className="h-5 w-1/2 rounded bg-pink-soft" />
        <div className="h-5 w-16 rounded-full bg-pink-soft" />
      </div>
    </div>
  )
}
