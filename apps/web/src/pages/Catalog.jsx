import { useEffect, useRef, useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import { ChevronDown, ListFilter, X } from 'lucide-react'
import { api } from '../lib/api.js'
import { useApi } from '../lib/useApi.js'
import { PAGE_SIZE, SORTS, readFilters, toApiQuery } from '../lib/catalog.js'
import ProductCard, { ProductCardSkeleton } from '../components/ProductCard.jsx'
import EmptyState from '../components/EmptyState.jsx'
import WholesaleHint from '../components/WholesaleHint.jsx'

export default function Catalog() {
  const { user } = useOutletContext()
  const [params, setParams] = useSearchParams()
  const filters = readFilters(params)
  const categories = useApi('/categories').data ?? []
  const products = useProducts(toApiQuery(filters))
  const activeCategory = categories.find((c) => String(c.id) === filters.category)
  const filterCount = (filters.category ? 1 : 0) + (filters.available ? 1 : 0)

  function update(changes) {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    setParams(next)
  }
  const clearFilters = () => update({ kategori: '', tersedia: '' })

  return (
    <div className="page py-6 lg:py-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-heading">{filters.q ? `Hasil untuk “${filters.q}”` : 'Katalog'}</h1>
          <p className="text-meta text-meta lg:text-body-d" aria-live="polite">
            {products.data ? `${products.data.total} barang` : ' '}
          </p>
        </div>
        <div className="hidden items-center gap-4 lg:flex">
          <Switch label="Hanya yang tersedia" checked={filters.available} onChange={(on) => update({ tersedia: on ? '1' : '' })} />
          <SortMenu value={filters.sort} onChange={(urut) => update({ urut })} />
        </div>
      </div>

      <div className="mt-4 lg:mt-6 lg:grid lg:grid-cols-[220px_1fr] lg:items-start lg:gap-6">
        <CategoryList categories={categories} active={filters.category} onSelect={(kategori) => update({ kategori })} />

        <div className="min-w-0">
          <div className="flex items-center justify-between gap-3 lg:hidden">
            <FilterSheet
              categories={categories}
              filters={filters}
              count={filterCount}
              onApply={(f) => update({ kategori: f.category, tersedia: f.available ? '1' : '' })}
            />
            <SortMenu value={filters.sort} onChange={(urut) => update({ urut })} />
          </div>

          {filterCount > 0 && (
            <div className="mt-4 flex flex-wrap items-center gap-3 lg:mt-0 lg:mb-4">
              {activeCategory && <RemovableChip label={activeCategory.name} onRemove={() => update({ kategori: '' })} />}
              {filters.available && <RemovableChip label="Hanya yang tersedia" onRemove={() => update({ tersedia: '' })} />}
              <button className="link h-11 lg:h-auto" onClick={clearFilters}>
                Hapus semua filter
              </button>
            </div>
          )}

          <WholesaleHint user={user} className="mt-4 lg:mt-0 lg:mb-4" />

          <Results products={products} filters={filters} filterCount={filterCount} onClearFilters={clearFilters} />
        </div>
      </div>
    </div>
  )
}

// Halaman 1 diganti saat filter berubah; "Tampilkan lebih banyak" menambah halaman berikutnya.
function useProducts(query) {
  const [state, setState] = useState({ query, page: 1, items: [], total: 0, loaded: false })
  const [attempt, setAttempt] = useState(0)
  const page = state.query === query ? state.page : 1
  // Status dicatat per kunci permintaan; kunci baru berarti sedang memuat.
  const key = `${query}|${page}|${attempt}`
  const [status, setStatus] = useState({ key: null, error: null })

  useEffect(() => {
    const ac = new AbortController()
    api(`/products?${query}&page=${page}&limit=${PAGE_SIZE}`, { signal: ac.signal }).then(
      (data) => {
        setState((s) => ({
          query,
          page,
          items: page === 1 ? data.items : [...s.items, ...data.items],
          total: data.total,
          loaded: true,
        }))
        setStatus({ key, error: null })
      },
      (error) => !ac.signal.aborted && setStatus({ key, error }),
    )
    return () => ac.abort()
  }, [query, page, key])

  const loading = status.key !== key
  return {
    loading,
    error: loading ? null : status.error,
    data: state.loaded ? state : null,
    page,
    loadMore: () => setState((s) => ({ ...s, query, page: page + 1 })),
    reload: () => setAttempt((n) => n + 1),
  }
}

function Results({ products, filters, filterCount, onClearFilters }) {
  const { data, loading, error, page } = products

  if (error && page === 1) {
    return (
      <div className="mt-4">
        <EmptyState error title="Daftar barang belum bisa dimuat." hint="Periksa koneksi lalu coba lagi.">
          <button className="btn-secondary" onClick={products.reload}>
            Coba lagi
          </button>
        </EmptyState>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:mt-0 lg:grid-cols-4 lg:gap-4" aria-busy>
        {Array.from({ length: 8 }, (_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    )
  }

  if (data.items.length === 0 && !loading) {
    return (
      <div className="mt-4 lg:mt-0">
        {filterCount > 0 ? (
          <EmptyState title="Tidak ada barang yang cocok dengan filter ini.">
            <button className="link" onClick={onClearFilters}>
              Hapus filter
            </button>
          </EmptyState>
        ) : filters.q ? (
          <EmptyState title={`Belum ada barang yang cocok dengan “${filters.q}”.`} hint="Coba kata lain, atau tanyakan ke toko." />
        ) : (
          <EmptyState title="Belum ada barang di katalog." />
        )}
      </div>
    )
  }

  const refreshing = loading && page === 1
  return (
    <>
      <div
        className={`mt-4 grid grid-cols-2 gap-3 transition-opacity md:grid-cols-3 lg:mt-0 lg:grid-cols-4 lg:gap-4 ${refreshing ? 'opacity-60' : ''}`}
        aria-busy={refreshing}
      >
        {data.items.map((p, i) =>
          // Hanya kartu dari "Tampilkan lebih banyak" yang memudar; halaman pertama langsung tampil.
          i < PAGE_SIZE ? (
            <ProductCard key={p.id} product={p} eager={i < 4} />
          ) : (
            <div key={p.id} className="transition-[opacity,translate] duration-200 ease-out starting:translate-y-2 starting:opacity-0">
              <ProductCard product={p} />
            </div>
          ),
        )}
      </div>
      {data.items.length < data.total && (
        <div className="mt-6 flex flex-col items-stretch gap-2 text-center lg:items-center">
          <p className="text-meta text-meta lg:text-meta-d">
            Menampilkan {data.items.length} dari {data.total} barang
          </p>
          <button className="btn-secondary" onClick={error ? products.reload : products.loadMore} disabled={loading}>
            {loading ? 'Memuat…' : 'Tampilkan lebih banyak'}
          </button>
          {error && <p className="text-bad">Gagal memuat. Coba lagi.</p>}
        </div>
      )}
    </>
  )
}

function CategoryList({ categories, active, onSelect }) {
  const all = { id: '', name: 'Semua', product_count: categories.reduce((n, c) => n + c.product_count, 0) }
  const list = [all, ...categories]
  return (
    <nav aria-label="Kategori">
      <div className="-mx-5 flex gap-2 overflow-x-auto px-5 [scrollbar-width:none] pb-4 lg:hidden">
        {list.map((c) => (
          <button
            key={c.id}
            aria-pressed={String(c.id) === active}
            onClick={() => onSelect(String(c.id))}
            className={`chip ${String(c.id) === active ? 'chip-active' : ''}`}
          >
            {c.name}
          </button>
        ))}
      </div>
      <div className="sticky top-32 hidden lg:block">
        <h2 className="mb-2 text-meta-d text-meta">Kategori</h2>
        <ul className="space-y-1">
          {list.map((c) => {
            const isActive = String(c.id) === active
            return (
              <li key={c.id}>
                <button
                  aria-current={isActive || undefined}
                  onClick={() => onSelect(String(c.id))}
                  className={`flex min-h-9 w-full items-center justify-between gap-2 rounded-field px-2 py-1.5 text-left transition-colors ${isActive ? 'bg-rose-tint font-bold text-navy' : 'text-meta hover:bg-rose-tint'}`}
                >
                  {c.name}
                  <span className="text-meta-d text-meta tabular-nums">{c.product_count}</span>
                </button>
              </li>
            )
          })}
        </ul>
      </div>
    </nav>
  )
}

function SortMenu({ value, onChange }) {
  return (
    <label className="btn-secondary relative cursor-pointer pr-9 focus-within:outline-2 focus-within:outline-navy">
      <span className="hidden lg:inline">Urutkan:</span>
      <select
        value={value}
        onChange={(e) => onChange(e.target.value)}
        aria-label="Urutkan"
        className="cursor-pointer appearance-none bg-transparent outline-none"
      >
        {SORTS.map((s) => (
          <option key={s.value} value={s.value}>
            {s.label}
          </option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute right-3" aria-hidden />
    </label>
  )
}

function Switch({ label, checked, onChange }) {
  return (
    <label className="flex cursor-pointer items-center gap-3">
      {label}
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={`relative h-[31px] w-[51px] shrink-0 rounded-full transition-colors lg:h-5 lg:w-9 ${checked ? 'bg-navy' : 'bg-line'}`}
      >
        <span
          className={`absolute top-0.5 left-0.5 size-[27px] rounded-full bg-white shadow transition-transform lg:size-4 ${checked ? 'translate-x-5 lg:translate-x-4' : ''}`}
        />
      </button>
    </label>
  )
}

function RemovableChip({ label, onRemove }) {
  return (
    <button onClick={onRemove} className="chip chip-active" aria-label={`Hapus filter ${label}`}>
      {label}
      <X size={16} aria-hidden />
    </button>
  )
}

// Bottom sheet filter HP. Pilihan berlaku setelah "Tampilkan barang".
function FilterSheet({ categories, filters, count, onApply }) {
  const dialog = useRef()
  const [draft, setDraft] = useState(filters)

  function open() {
    setDraft(filters)
    dialog.current.showModal()
  }
  function apply(f) {
    onApply(f)
    dialog.current.close()
  }

  return (
    <>
      <button className="btn-secondary" onClick={open}>
        <ListFilter size={18} aria-hidden />
        Filter{count > 0 && ` (${count})`}
      </button>
      <dialog
        ref={dialog}
        aria-labelledby="judul-filter"
        onClick={(e) => e.target === dialog.current && dialog.current.close()}
        className="m-0 mt-auto max-h-[85dvh] w-full max-w-none rounded-t-2xl bg-white p-0 text-navy backdrop:bg-navy/40"
      >
        <div className="px-5 pt-2 pb-[max(20px,env(safe-area-inset-bottom))]">
          <button aria-label="Tutup" onClick={() => dialog.current.close()} className="mx-auto flex h-6 w-full items-center justify-center">
            <span className="h-[5px] w-9 rounded-full bg-line" />
          </button>
          <h2 id="judul-filter" className="mb-4 text-title">
            Filter
          </h2>
          <div className="[&>label]:justify-between">
            <Switch label="Hanya yang tersedia" checked={draft.available} onChange={(available) => setDraft({ ...draft, available })} />
          </div>
          <fieldset className="mt-5">
            <legend className="mb-1 text-meta">Kategori</legend>
            {[{ id: '', name: 'Semua' }, ...categories].map((c) => (
              <label key={c.id} className="flex h-11 cursor-pointer items-center gap-3">
                <input
                  type="radio"
                  name="kategori"
                  checked={String(c.id) === draft.category}
                  onChange={() => setDraft({ ...draft, category: String(c.id) })}
                  className="size-5 accent-navy"
                />
                {c.name}
              </label>
            ))}
          </fieldset>
          <div className="mt-5 flex flex-col gap-2">
            <button className="btn-primary" onClick={() => apply(draft)}>
              Tampilkan barang
            </button>
            <button className="btn-secondary" onClick={() => apply({ ...draft, category: '', available: false })}>
              Hapus filter
            </button>
          </div>
        </div>
      </dialog>
    </>
  )
}
