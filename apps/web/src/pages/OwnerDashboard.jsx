import { useState } from "react";
import { Link, useNavigate } from "react-router";
import { useAuth } from "../lib/auth.jsx";
import { useToast } from "../components/ui.jsx";
import {
  Bell,
  LayoutGrid,
  LogOut,
  Package,
  ReceiptText,
  Store,
} from "lucide-react";
import OwnerOrdersTab from "../components/owner/OwnerOrdersTab.jsx";
import OwnerProductsTab from "../components/owner/OwnerProductsTab.jsx";
import OwnerShopsTab from "../components/owner/OwnerShopsTab.jsx";

const INITIAL_ORDERS = [
  {
    id: "1044",
    buyer: "Ibu Siti Aminah",
    shopName: "Warung Barokah",
    phone: "081234567890",
    itemCount: 3,
    total: 185000,
    shippingCost: 10000,
    method: "Antar",
    methodDetail: "Antar · ± 1,8 km",
    address: "Jl. Manisi No. 45, Kel. Cipadung, Kota Bandung",
    distance: "± 1,8 km dari toko",
    note: "Titip di pagar warna hijau kalau belum keluar",
    status: "perlu_verifikasi",
    statusLabel: "Perlu diverifikasi",
    time: "5 mnt lalu",
    createdAt: "6 Des 2026, 14:20",
    items: [
      { name: "Minyak Goreng Bimoli 2L · Pouch 2L", qty: 2, price: 36500 },
      { name: "Beras Ramos Setra 5kg · Karung 5kg", qty: 1, price: 72000 },
      { name: "Gula Pasir Gulaku 1kg · Bungkus 1kg", qty: 2, price: 15000 },
    ],
  },
  {
    id: "1043",
    buyer: "Warung Berkah",
    shopName: "Warung Berkah",
    phone: "085712345678",
    itemCount: 5,
    total: 640000,
    shippingCost: 0,
    method: "Ambil di toko",
    methodDetail: "Ambil di toko",
    address: "Ruko Raoseun House Kav. VII, Jl. Manisi",
    status: "perlu_verifikasi",
    statusLabel: "Perlu diverifikasi",
    time: "18 mnt lalu",
    createdAt: "6 Des 2026, 14:05",
    items: [{ name: "Indomie Goreng Dus · Karton", qty: 5, price: 128000 }],
  },
  {
    id: "1042",
    buyer: "Pak Dedi",
    phone: "082198765432",
    itemCount: 2,
    total: 92500,
    shippingCost: 10000,
    method: "Antar",
    methodDetail: "Antar · ± 2,4 km",
    address: "Komplek Bumi Panyileukan Blok C No. 12",
    distance: "± 2,4 km dari toko",
    status: "perlu_verifikasi",
    statusLabel: "Perlu diverifikasi",
    time: "32 mnt lalu",
    createdAt: "6 Des 2026, 13:50",
    items: [{ name: "Telur Ayam Negeri · 1 kg", qty: 3, price: 27500 }],
  },
  {
    id: "1041",
    buyer: "Teh Rina",
    phone: "081322334455",
    itemCount: 4,
    total: 145000,
    shippingCost: 0,
    method: "Antar",
    methodDetail: "Antar · ± 1,1 km",
    address: "Jl. Cipadung Wetan No. 8",
    distance: "± 1,1 km dari toko",
    status: "diantar",
    statusLabel: "Diantar",
    time: "1 jam lalu",
    createdAt: "6 Des 2026, 13:15",
    items: [
      { name: "Beras Ramos Setra 5kg · Karung 5kg", qty: 2, price: 72500 },
    ],
  },
  {
    id: "1039",
    buyer: "Kang Asep",
    phone: "089611223344",
    itemCount: 2,
    total: 73000,
    shippingCost: 0,
    method: "Ambil di toko",
    methodDetail: "Ambil di toko",
    address: "Ambil di toko",
    status: "selesai",
    statusLabel: "Selesai",
    time: "Kemarin",
    createdAt: "5 Des 2026, 16:40",
    items: [
      { name: "Minyak Goreng Bimoli 2L · Pouch 2L", qty: 2, price: 36500 },
    ],
  },
];

const INITIAL_SHOPS = [
  {
    id: "w1",
    ownerName: "Ibu Siti Aminah",
    phone: "081234567890",
    shopName: "Warung Barokah",
    shopAddress: "Jl. Manisi No. 45, Cipadung",
    note: "Sudah langganan belanja sembako mingguan",
    completedOrders: 6,
    submittedAt: "5 Des 2026",
    status: "menunggu",
  },
  {
    id: "w2",
    ownerName: "Pak Hendra",
    phone: "085611223344",
    shopName: "Toko Kelontong Maju",
    shopAddress: "-",
    note: "-",
    completedOrders: 0,
    submittedAt: "6 Des 2026",
    status: "menunggu",
  },
  {
    id: "w3",
    ownerName: "Bu Nining",
    phone: "081399887766",
    shopName: "Warung Nining",
    shopAddress: "Jl. Cibiru Hilir No. 12",
    note: "Warung depan SD",
    completedOrders: 14,
    submittedAt: "28 Nov 2026",
    status: "disetujui",
  },
];

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const toast = useToast();
  const { logout } = useAuth();

  const [activeMenu, setActiveMenu] = useState("dasbor");
  const [showNotif, setShowNotif] = useState(false);
  const [notifRead, setNotifRead] = useState(false);
  const [inspectOrderId, setInspectOrderId] = useState(null);

  const [orders, setOrders] = useState(INITIAL_ORDERS);
  const [shops, setShops] = useState(INITIAL_SHOPS);

  async function handleLogout() {
    await logout();
    navigate("/masuk");
  }

  function handleInspectOrder(orderId) {
    setInspectOrderId(orderId);
    setActiveMenu("pesanan");
  }

  function handleUpdateOrderStatus(orderId, newStatus, rejectReason = null) {
    const labelMap = {
      perlu_verifikasi: "Perlu diverifikasi",
      disiapkan: "Disiapkan",
      diantar: "Diantar",
      selesai: "Selesai",
      ditolak: "Ditolak",
    };
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              status: newStatus,
              statusLabel: labelMap[newStatus],
              rejectReason,
            }
          : o,
      ),
    );
  }

  function handleShopDecision(shopId, decision) {
    setShops((prev) =>
      prev.map((s) => (s.id === shopId ? { ...s, status: decision } : s)),
    );
    toast?.(
      decision === "disetujui"
        ? "Pengajuan akun warung disetujui."
        : "Pengajuan akun warung ditolak.",
    );
  }

  // Hitungan badge dinamis otomatis berkurang saat ditindaklanjuti
  const pendingOrders = orders.filter((o) => o.status === "perlu_verifikasi");
  const pendingShopsCount = shops.filter((s) => s.status === "menunggu").length;

  const navItems = [
    { id: "dasbor", label: "Dasbor", Icon: LayoutGrid },
    {
      id: "pesanan",
      label: "Pesanan",
      Icon: ReceiptText,
      badge: pendingOrders.length,
    },
    { id: "produk", label: "Produk", Icon: Package },
    {
      id: "warung",
      label: "Akun warung",
      Icon: Store,
      badge: pendingShopsCount,
    },
  ];

  const lowStocks = [
    { name: "Minyak Goreng Bimoli 2L", unit: "Pouch", stock: 0 },
    { name: "Beras Ramos Setra 5kg", unit: "Karung", stock: 3 },
    { name: "Gula Pasir Gulaku 1kg", unit: "Bungkus", stock: 4 },
    { name: "Telur Ayam Negeri", unit: "Tray (30 butir)", stock: 2 },
    { name: "Indomie Goreng Dus", unit: "Karton", stock: 5 },
  ];

  const topProducts = [
    { name: "Minyak Goreng 1L", sold: 142, percent: 90 },
    { name: "Beras Premium 5kg", sold: 118, percent: 75 },
    { name: "Gula Pasir 1kg", sold: 94, percent: 60 },
    { name: "Telur Ayam 1kg", sold: 76, percent: 48 },
    { name: "Kopi Kapal Api Renteng", sold: 52, percent: 33 },
  ];

  const todayText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  return (
    <div className="flex min-h-dvh flex-col bg-cream pb-24 text-navy lg:flex-row lg:pb-0">
      {/* Sidebar Desktop */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="mb-8 px-2">
          <img src="/logo.png" alt="Tera' Bulen" className="h-11 w-auto" />
          <p className="mt-1 text-xs font-medium text-meta">Pemilik</p>
        </div>

        <nav className="flex-1 space-y-1.5">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeMenu === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => {
                  setInspectOrderId(null);
                  setActiveMenu(id);
                }}
                className={`flex w-full items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                  active
                    ? "bg-rose-tint font-bold text-navy"
                    : "text-meta hover:bg-slate-50 hover:text-navy"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} aria-hidden />
                  {label}
                </span>
                {badge > 0 && (
                  <span className="flex size-5 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white transition-all">
                    {badge}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <Link
            to="/"
            className="flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-slate-50 hover:text-navy"
          >
            <Store size={18} aria-hidden />
            Lihat toko
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-meta hover:bg-rose-50 hover:text-rose-600"
          >
            <LogOut size={18} aria-hidden />
            Keluar
          </button>
        </div>
      </aside>

      {/* Area Konten Utama */}
      <main className="flex-1 px-4 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-5xl">
          {activeMenu === "pesanan" && (
            <OwnerOrdersTab
              orders={orders}
              onUpdateStatus={handleUpdateOrderStatus}
              initialSelectedOrderId={inspectOrderId}
              onClearInitialOrder={() => setInspectOrderId(null)}
            />
          )}

          {activeMenu === "produk" && <OwnerProductsTab />}

          {activeMenu === "warung" && (
            <OwnerShopsTab shops={shops} onDecision={handleShopDecision} />
          )}

          {activeMenu === "dasbor" && (
            <>
              <div className="relative mb-8 flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h1 className="text-2xl font-bold text-navy">Dasbor</h1>
                  <p className="mt-0.5 text-xs text-meta sm:text-sm">
                    {todayText}
                  </p>
                </div>

                <div className="relative flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNotif(!showNotif)}
                    className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold transition sm:text-sm ${
                      notifRead || pendingOrders.length === 0
                        ? "border border-line bg-white text-meta hover:text-navy"
                        : "bg-rose-tint text-navy hover:brightness-95"
                    }`}
                  >
                    <Bell size={16} aria-hidden />
                    <span>
                      {notifRead || pendingOrders.length === 0
                        ? "Tidak ada pesanan baru"
                        : `${pendingOrders.length} pesanan baru`}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={handleLogout}
                    className="rounded-xl border border-line bg-white p-2.5 text-meta lg:hidden"
                    aria-label="Keluar"
                  >
                    <LogOut size={16} />
                  </button>

                  {/* Dropdown Notifikasi */}
                  <div
                    className={`absolute top-12 right-0 z-30 w-80 origin-top-right rounded-2xl border border-line bg-white p-4 shadow-soft transition-all duration-200 sm:w-96 ${
                      showNotif
                        ? "pointer-events-auto scale-100 opacity-100"
                        : "pointer-events-none scale-95 opacity-0"
                    }`}
                  >
                    <div className="mb-3 flex items-center justify-between">
                      <span className="text-sm font-bold text-navy">
                        Notifikasi
                      </span>
                      {!notifRead && pendingOrders.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setNotifRead(true);
                            setShowNotif(false);
                          }}
                          className="text-xs font-medium text-meta underline hover:text-navy"
                        >
                          Tandai sudah dibaca
                        </button>
                      ) : (
                        <span className="text-xs text-meta">
                          Sudah dibaca semua
                        </span>
                      )}
                    </div>
                    <div className="space-y-2">
                      {pendingOrders.length === 0 ? (
                        <p className="py-3 text-center text-xs text-meta">
                          Semua pesanan baru sudah diverifikasi.
                        </p>
                      ) : (
                        pendingOrders.map((o, idx) => (
                          <div
                            key={o.id}
                            onClick={() => {
                              setNotifRead(true);
                              setShowNotif(false);
                              handleInspectOrder(o.id);
                            }}
                            className={`cursor-pointer rounded-xl p-3 text-xs transition ${
                              !notifRead && idx === 0
                                ? "bg-rose-tint/70"
                                : "hover:bg-slate-50"
                            }`}
                          >
                            <p className="font-semibold text-navy">
                              Pesanan baru #{o.id} dari {o.buyer}
                            </p>
                            <p className="mt-0.5 text-meta">
                              Rp {o.total.toLocaleString("id-ID")} · {o.time}
                            </p>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <section className="mb-8">
                <h2 className="text-base font-bold text-navy">
                  Perlu diverifikasi
                </h2>
                <p className="mb-3 text-xs text-meta">
                  Bukti bayar yang belum kamu cek. Pesanan baru muncul di sini.
                </p>

                <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
                  {pendingOrders.length === 0 ? (
                    <p className="py-6 text-center text-xs text-meta sm:text-sm">
                      Semua pembayaran sudah diverifikasi.
                    </p>
                  ) : (
                    <table className="w-full min-w-[540px] text-left text-sm">
                      <thead>
                        <tr className="border-b border-line text-xs font-medium text-meta">
                          <th className="pb-3">No. pesanan</th>
                          <th className="pb-3">Pembeli</th>
                          <th className="pb-3">Total</th>
                          <th className="pb-3">Cara terima</th>
                          <th className="pb-3 text-right">Aksi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line">
                        {pendingOrders.map((order) => (
                          <tr key={order.id} className="text-xs sm:text-sm">
                            <td className="py-3.5 font-semibold text-navy">
                              #{order.id}
                            </td>
                            <td className="py-3.5 text-navy">{order.buyer}</td>
                            <td className="py-3.5 font-bold text-navy">
                              Rp {order.total.toLocaleString("id-ID")}
                            </td>
                            <td className="py-3.5 text-meta">
                              {order.methodDetail}
                            </td>
                            <td className="py-3.5 text-right">
                              <span className="mr-4 text-xs text-meta">
                                {order.time}
                              </span>
                              <button
                                type="button"
                                onClick={() => handleInspectOrder(order.id)}
                                className="font-semibold text-navy underline"
                              >
                                Periksa
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </section>

              <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                <section>
                  <div className="mb-3 flex items-baseline justify-between">
                    <div>
                      <h2 className="text-base font-bold text-navy">
                        Stok menipis
                      </h2>
                      <p className="text-xs text-meta">
                        Produk yang stoknya sama atau di bawah batas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveMenu("produk")}
                      className="text-xs font-semibold text-navy underline"
                    >
                      Lihat semua
                    </button>
                  </div>

                  <div className="divide-y divide-line rounded-3xl bg-white px-5 py-2 shadow-soft">
                    {lowStocks.map((item) => (
                      <div
                        key={item.name}
                        className="flex items-center justify-between py-3.5"
                      >
                        <div>
                          <p className="text-sm font-semibold text-navy">
                            {item.name}
                          </p>
                          <p className="text-xs text-meta">{item.unit}</p>
                        </div>
                        <div className="flex items-center gap-3">
                          {item.stock === 0 ? (
                            <span className="rounded-full bg-bad-tint px-2.5 py-0.5 text-xs font-semibold text-bad">
                              Habis
                            </span>
                          ) : (
                            <span className="rounded-full bg-warn-tint px-2.5 py-0.5 text-xs font-semibold text-warn">
                              Sisa {item.stock}
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setActiveMenu("produk")}
                            className="text-xs font-semibold text-navy underline"
                          >
                            Ubah stok
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                <section>
                  <div className="mb-3">
                    <h2 className="text-base font-bold text-navy">
                      Paling sering dibeli
                    </h2>
                    <p className="text-xs text-meta">
                      30 hari terakhir, dari skrip analitik.
                    </p>
                  </div>

                  <div className="space-y-4 rounded-3xl bg-white p-5 shadow-soft">
                    {topProducts.map((prod, idx) => (
                      <div key={prod.name}>
                        <div className="mb-1.5 flex items-center justify-between text-xs sm:text-sm">
                          <span className="font-semibold text-navy">
                            <span className="mr-2 text-meta">{idx + 1}</span>
                            {prod.name}
                          </span>
                          <span className="text-xs text-meta">
                            {prod.sold} terjual
                          </span>
                        </div>
                        <div className="h-2 w-full overflow-hidden rounded-full bg-rose-tint">
                          <div
                            className="h-full rounded-full bg-navy transition-all"
                            style={{ width: `${prod.percent}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </>
          )}
        </div>
      </main>

      {/* Navigasi Bawah Khusus HP */}
      <nav
        aria-label="Navigasi pemilik"
        className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-4 border-t border-line bg-white py-1.5 pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.map(({ id, label, Icon, badge }) => {
          const active = activeMenu === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => {
                setInspectOrderId(null);
                setActiveMenu(id);
              }}
              className="flex flex-col items-center justify-center gap-1 py-1 text-[11px]"
            >
              <span
                className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-slate-200/80 text-navy" : "text-meta"
                }`}
              >
                <Icon
                  size={20}
                  strokeWidth={active ? 2.25 : 1.75}
                  aria-hidden
                />
                {badge > 0 && (
                  <span className="absolute -top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 py-0.5 text-[10px] font-bold text-white">
                    {badge}
                  </span>
                )}
              </span>
              <span
                className={
                  active ? "font-bold text-navy" : "font-medium text-meta"
                }
              >
                {label}
              </span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
