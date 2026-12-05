import { useState } from 'react'
import { Package, Plus } from 'lucide-react'
import { addToCart } from '../lib/cart.js'
import { formatRupiah } from '../lib/format.js'
import { Badge, StockBadge, useToast } from './ui.jsx'

// C-04: foto pink-soft di dalam kartu, tombol + rose di pojok foto, harga di atas nama.
export default function ProductCard({ product, eager = false, badge }) {
  const toast = useToast()
  const out = product.stock_status === 'out'

  function add() {
    addToCart({ id: product.id, name: product.name, unit: product.unit_label, price: product.price })
    toast(`${product.name} masuk keranjang`)
  }

  return (
    <article className="card flex h-full flex-col p-2">
      <div className="relative">
        <ProductImage src={product.image_url} eager={eager} />
        {badge && (
          <Badge tone="accent" className="absolute top-2 left-2">
            {badge}
          </Badge>
        )}
        <button
          type="button"
          onClick={add}
          disabled={out}
          aria-label={`Tambah ${product.name} ke keranjang`}
          className="absolute right-2 bottom-2 flex size-11 items-center justify-center rounded-full bg-rose text-white shadow-soft transition-[background-color,scale] hover:bg-rose-pressed active:scale-95 disabled:opacity-40 lg:size-9"
        >
          <Plus size={20} strokeWidth={2.5} aria-hidden />
        </button>
      </div>
      <div className="flex flex-1 flex-col items-start gap-1 px-1 pt-2 pb-1">
        <p className="text-title font-bold text-navy tabular-nums">{formatRupiah(product.price)}</p>
        <h3 className="line-clamp-2 font-medium" title={product.name}>
          {product.name}
        </h3>
        <p className="text-meta text-meta lg:text-meta-d">{product.unit_label}</p>
        <div className="mt-auto flex flex-wrap gap-1 pt-1">
          {product.price_tier === 'wholesale' && <Badge tone="active">Harga warung</Badge>}
          <StockBadge status={product.stock_status} stock={product.stock} />
        </div>
      </div>
    </article>
  )
}

function ProductImage({ src, eager }) {
  const [failed, setFailed] = useState(false)
  return (
    <div className="flex aspect-square items-center justify-center overflow-hidden rounded-photo bg-pink-soft">
      {src && !failed ? (
        <img src={src} alt="" loading={eager ? 'eager' : 'lazy'} onError={() => setFailed(true)} className="size-full object-contain p-2 mix-blend-multiply" />
      ) : (
        <Package size={24} strokeWidth={1.5} className="text-muted" aria-hidden />
      )}
    </div>
  )
}

export function ProductCardSkeleton() {
  return (
    <div className="card p-2" aria-hidden>
      <div className="aspect-square rounded-photo bg-pink-soft" />
      <div className="space-y-2 px-1 pt-2 pb-1">
        <div className="h-5 w-1/2 rounded bg-pink-soft" />
        <div className="h-4 w-4/5 rounded bg-pink-soft" />
        <div className="h-3 w-1/3 rounded bg-pink-soft" />
        <div className="h-5 w-16 rounded-full bg-pink-soft" />
      </div>
    </div>
  )
}
