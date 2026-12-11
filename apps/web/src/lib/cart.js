const CART_KEY = "terabulen_cart";

// Aturan ongkir dari GET /store; null = belum diketahui (data toko belum dimuat). Server tetap menghitung ulang saat pesanan dibuat.
export function shippingFor(subtotal, method, store) {
  if (method === "ambil") return 0;
  if (!store) return null;
  return subtotal >= store.free_shipping_min ? 0 : store.shipping_fee;
}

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

// Stok dari server; item lama tanpa stok tidak dibatasi di klien (server tetap memotong ke stok).
const capQty = (qty, stock) => (Number.isInteger(stock) ? Math.min(qty, stock) : qty);

export function addToCart(product, qty = 1) {
  const cart = getCart();
  const id = Number(product.id);
  if (!Number.isInteger(id) || id <= 0) return cart;
  const index = cart.findIndex((item) => Number(item.id) === id);

  if (index > -1) {
    cart[index].stock = product.stock ?? cart[index].stock;
    cart[index].qty = capQty(cart[index].qty + qty, cart[index].stock);
    cart[index].price = product.price ?? cart[index].price;
    if (product.image_url !== undefined) cart[index].image_url = product.image_url;
  } else {
    cart.push({ ...product, id, qty: capQty(qty, product.stock) });
  }

  saveCart(cart);
  return cart;
}

export function updateCartQty(id, delta) {
  const cart = getCart()
    .map((item) => (item.id === id ? { ...item, qty: capQty(item.qty + delta, item.stock) } : item))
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
