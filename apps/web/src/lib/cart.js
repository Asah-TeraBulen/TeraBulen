const CART_KEY = "terabulen_cart";

// Sama dengan aturan contract; server tetap menghitung ulang ongkir saat pesanan dibuat.
export const FREE_SHIPPING_MIN = 50000;
export const SHIPPING_FEE = 10000;

export const shippingFor = (subtotal, method) =>
  method === "ambil" || subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;

export function getCart() {
  try {
    const items = JSON.parse(localStorage.getItem(CART_KEY)) || [];
    // Pastikan hanya ID produk integer yang valid tersimpan di keranjang.
    return Array.isArray(items)
      ? items.filter((i) => Number.isInteger(Number(i.id)) && Number(i.id) > 0 && Number(i.qty) > 0)
      : [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  // Badge keranjang di Layout mendengarkan event ini.
  window.dispatchEvent(new Event("cart-updated"));
}

export function addToCart(product, qty = 1) {
  const cart = getCart();
  const id = Number(product.id);
  if (!Number.isInteger(id) || id <= 0) return cart;
  const index = cart.findIndex((item) => Number(item.id) === id);

  if (index > -1) {
    cart[index].qty += qty;
    cart[index].price = product.price ?? cart[index].price;
    if (product.image_url !== undefined) cart[index].image_url = product.image_url;
  } else {
    cart.push({ ...product, id, qty });
  }

  saveCart(cart);
  return cart;
}

export function updateCartQty(id, delta) {
  const cart = getCart()
    .map((item) => (item.id === id ? { ...item, qty: item.qty + delta } : item))
    .filter((item) => item.qty > 0);

  saveCart(cart);
  return cart;
}

export function removeFromCart(id) {
  const cart = getCart().filter((item) => item.id !== id);
  saveCart(cart);
  return cart;
}

export function clearCart() {
  saveCart([]);
}
