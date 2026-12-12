export const PRODUCT_COLUMNS = `p.id, p.code, p.name, p.unit, p.retail_price, p.wholesale_price, p.stock,
  p.low_stock_threshold, p.category_id, c.name as category_name, p.image_url`

// reserved_qty: barang pesanan yang stoknya sudah dipotong tapi masih ada di rak toko. out_for_delivery tidak dihitung
// karena barangnya sudah keluar. Isi rak = stock + reserved_qty.
export const ADMIN_PRODUCT_COLUMNS = `${PRODUCT_COLUMNS}, p.ipos_name, p.is_active,
  (select coalesce(sum(i.qty), 0)::int from order_items i join orders o on o.id = i.order_id
   where i.product_id = p.id and o.status in ('awaiting_payment', 'awaiting_verification', 'processing', 'ready_for_pickup')) as reserved_qty`

export const UNIT_LABELS = { PCS: 'pcs', BKS: 'bungkus', RCG: 'renceng' }

export const tierOf = (user) => (user?.price_tier === 'wholesale' ? 'wholesale' : 'retail')

// Bentuk Product di contract. wholesale_price hanya untuk akun warung dan pemilik.
export function toProduct(row, user) {
  const tier = tierOf(user)
  const product = {
    id: row.id,
    code: row.code,
    name: row.name,
    unit: row.unit,
    unit_label: UNIT_LABELS[row.unit] ?? row.unit.toLowerCase(),
    price: tier === 'wholesale' ? row.wholesale_price : row.retail_price,
    price_tier: tier,
    retail_price: row.retail_price,
    stock: row.stock,
    low_stock_threshold: row.low_stock_threshold,
    stock_status: row.stock === 0 ? 'out' : row.stock <= row.low_stock_threshold ? 'low' : 'available',
    category_id: row.category_id,
    category_name: row.category_name,
    image_url: row.image_url,
  }
  if (tier === 'wholesale' || user?.role === 'owner') product.wholesale_price = row.wholesale_price
  return product
}

export function toAdminProduct(row) {
  return {
    ...toProduct(row, { role: 'owner' }),
    ipos_name: row.ipos_name ?? null,
    is_active: row.is_active,
    wholesale_price: row.wholesale_price,
    reserved_qty: row.reserved_qty,
  }
}
