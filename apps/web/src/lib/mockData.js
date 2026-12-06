export const PRODUCTS = [
  {
    id: "p1",
    name: "Minyak Goreng Bimoli 2L",
    category: "Minyak & Bumbu",
    unit: "Pouch 2L",
    unit_label: "Pouch 2L",
    price: 36500,
    wholesalePrice: 34500,
    stock: 24,
    stock_status: "in",
    isBestseller: true,
  },
  {
    id: "p2",
    name: "Beras Ramos Setra 5kg",
    category: "Sembako",
    unit: "Karung 5kg",
    unit_label: "Karung 5kg",
    price: 72000,
    wholesalePrice: 69000,
    stock: 15,
    stock_status: "in",
    isBestseller: true,
  },
  {
    id: "p3",
    name: "Gula Pasir Gulaku 1kg",
    category: "Sembako",
    unit: "Bungkus 1kg",
    unit_label: "Bungkus 1kg",
    price: 17500,
    wholesalePrice: 16200,
    stock: 3,
    stock_status: "low",
    isBestseller: false,
  },
  {
    id: "p4",
    name: "Telur Ayam Negeri",
    category: "Telur & Segar",
    unit: "1 kg (±16 butir)",
    unit_label: "1 kg (±16 butir)",
    price: 28000,
    wholesalePrice: 26500,
    stock: 18,
    stock_status: "in",
    isBestseller: true,
  },
  {
    id: "p5",
    name: "Indomie Goreng Dus",
    category: "Camilan",
    unit: "Karton (40 pcs)",
    unit_label: "Karton (40 pcs)",
    price: 116000,
    wholesalePrice: 111000,
    stock: 10,
    stock_status: "in",
    isBestseller: true,
  },
  {
    id: "p6",
    name: "Teh Pucuk Harum 350ml",
    category: "Minuman",
    unit: "Karton (24 botol)",
    unit_label: "Karton (24 botol)",
    price: 68000,
    wholesalePrice: 64000,
    stock: 0,
    stock_status: "out",
    isBestseller: false,
  },
];

const ORDERS_KEY = "terabulen_orders";

const DEFAULT_ORDERS = [
  {
    id: "1044",
    date: "5 Des 2026",
    status: "menunggu_verifikasi",
    deliveryMethod: "antar",
    address: "Jl. Manisi No. 45, Kel. Cipadung, Kota Bandung",
    distance: "± 1,8 km dari toko",
    items: [
      { id: "p1", name: "Minyak Goreng Bimoli 2L", qty: 2, price: 36500 },
    ],
    shippingCost: 10000,
    total: 83000,
    proofUploadedAt: "5 Des 2026, 14:10",
  },
  {
    id: "1043",
    date: "5 Des 2026",
    status: "ditolak",
    rejectReason:
      "Nominal transfer kurang Rp 5.000, silakan unggah ulang bukti bayar yang sesuai.",
    deliveryMethod: "antar",
    address: "Jl. Manisi No. 45, Kel. Cipadung, Kota Bandung",
    distance: "± 1,8 km dari toko",
    items: [{ id: "p2", name: "Beras Ramos Setra 5kg", qty: 1, price: 72000 }],
    shippingCost: 10000,
    total: 82000,
  },
  {
    id: "1042",
    date: "5 Des 2026",
    status: "disiapkan",
    deliveryMethod: "ambil",
    address: "Ruko Raoseun House Kav. VII, Jl. Manisi, Cipadung",
    items: [{ id: "p5", name: "Indomie Goreng Dus", qty: 1, price: 116000 }],
    shippingCost: 0,
    total: 116000,
    proofUploadedAt: "5 Des 2026, 11:20",
  },
  {
    id: "1038",
    date: "2 Des 2026",
    status: "selesai",
    deliveryMethod: "antar",
    address: "Jl. Manisi No. 45, Kel. Cipadung, Kota Bandung",
    distance: "± 1,8 km dari toko",
    items: [
      { id: "p2", name: "Beras Ramos Setra 5kg", qty: 1, price: 72000 },
      { id: "p3", name: "Gula Pasir Gulaku 1kg", qty: 2, price: 17500 },
    ],
    shippingCost: 0,
    total: 107000,
    proofUploadedAt: "2 Des 2026, 09:45",
  },
];

export function getOrders() {
  try {
    const saved = JSON.parse(localStorage.getItem(ORDERS_KEY));
    if (saved && saved.length > 0) return saved;
  } catch {}
  localStorage.setItem(ORDERS_KEY, JSON.stringify(DEFAULT_ORDERS));
  return DEFAULT_ORDERS;
}

export function saveOrder(newOrder) {
  const current = getOrders();
  const updated = [newOrder, ...current];
  localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
  return newOrder;
}

export function updateOrderStatus(orderId, patch) {
  const updated = getOrders().map((o) =>
    o.id === orderId ? { ...o, ...patch } : o,
  );
  localStorage.setItem(ORDERS_KEY, JSON.stringify(updated));
  return updated;
}
