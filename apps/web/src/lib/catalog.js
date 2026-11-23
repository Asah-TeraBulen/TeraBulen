// Query di URL berbahasa Indonesia (02-katalog.md), dipetakan ke parameter contract /products.
export const SORTS = [
  { value: 'terlaris', api: 'popular', label: 'Terlaris' },
  { value: 'nama', api: 'name', label: 'Nama A–Z' },
  { value: 'termurah', api: 'price_asc', label: 'Harga terendah' },
  { value: 'termahal', api: 'price_desc', label: 'Harga tertinggi' },
]

export const PAGE_SIZE = 20

export function readFilters(params) {
  return {
    q: params.get('q')?.trim() ?? '',
    category: params.get('kategori') ?? '',
    sort: SORTS.some((s) => s.value === params.get('urut')) ? params.get('urut') : 'terlaris',
    available: params.get('tersedia') === '1',
  }
}

export function toApiQuery({ q, category, sort, available }) {
  const p = new URLSearchParams()
  if (q) p.set('q', q)
  if (category) p.set('category', category)
  p.set('sort', SORTS.find((s) => s.value === sort).api)
  if (available) p.set('available', 'true')
  return p.toString()
}
