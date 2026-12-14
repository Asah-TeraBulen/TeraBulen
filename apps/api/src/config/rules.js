// Aturan bisnis tetap dari contract (info.description dan skema Store).
export const STORE_TIMEZONE = 'Asia/Jakarta'
export const DELIVERY_RADIUS_KM = 5
export const FREE_SHIPPING_MIN = 50000
export const SHIPPING_FEE = 10000
export const PAYMENT_WINDOW_MINUTES = 60
// Checkout menahan stok, jadi satu akun tidak boleh menimbun pesanan yang tidak dibayar.
export const MAX_UNPAID_ORDERS = 3
export const MAX_ORDER_TOTAL = 100_000_000

export const shippingFeeFor = (subtotal) => (subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE)
