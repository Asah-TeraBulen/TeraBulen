const CART_KEY = "terabulen_cart";

// Sama dengan aturan contract; server tetap menghitung ulang ongkir saat pesanan dibuat.
export const FREE_SHIPPING_MIN = 50000;
export const SHIPPING_FEE = 10000;

export const shippingFor = (subtotal, method) =>
  method === "ambil" || subtotal >= FREE_SHIPPING_MIN ? 0 : SHIPPING_FEE;

export function getCart() {
  try {
    return JSON.parse(localStorage.getItem(CART_KEY)) || [];
  } catch {
    return [];
  }
}

export function saveCart(items) {
  localStorage.setItem(CART_KEY, JSON.stringify(items));
  // Badge keranjang di Layout mendengarkan event ini.
  window.dispatchEvent(new Event("cart-updated"));
}

export function addToCart(product) {
  const cart = getCart();
  const index = cart.findIndex((item) => item.id === product.id);

  if (index > -1) {
    cart[index].qty += 1;
  } else {
    cart.push({ ...product, qty: 1 });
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
