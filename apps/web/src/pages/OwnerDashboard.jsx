import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { Bell, ChartColumn, ChevronRight, CircleHelp, LayoutGrid, LogOut, User, Package, ReceiptText, Store } from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth } from "../lib/auth.js";
import { formatRupiah } from "../lib/format.js";
import OwnerOrdersTab from "../components/owner/OwnerOrdersTab.jsx";
import OwnerProductsTab from "../components/owner/OwnerProductsTab.jsx";
import OwnerShopsTab from "../components/owner/OwnerShopsTab.jsx";
import OwnerAnalyticsTab from "../components/owner/OwnerAnalyticsTab.jsx";
import { LoadError } from "../components/owner/shared.jsx";
import { actionError, FULFILLMENT_LABELS } from "../components/owner/helpers.js";
import { Badge } from "../components/ui.jsx";
import { useToast } from "../components/toast.js";
import { useBump } from "../lib/motion.js";

const BASE_TITLE = "Tera Bulen";
const TABS = ["dasbor", "pesanan", "produk", "warung", "analitik"];

function relativeTime(iso) {
  const diffMin = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
  if (diffMin < 1) return "Baru saja";
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return `${Math.floor(diffHr / 24)} hari lalu`;
}

function topSourceText(top) {
  if (!top || top.source === "ipos_history") return "";
  const period = top.period_days ? `${top.period_days} hari terakhir` : "seluruh riwayat";
  if (top.source === "web_orders") return `Sumber: pesanan website yang selesai, ${period}.`;
  return `Sumber: kasir IPOS dan pesanan website, ${period}.`;
}

// Menu kecil yang tertutup dengan Esc atau ketukan di luar; tidak dirender saat tertutup supaya tidak bisa difokus.
function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    const onDown = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onDown);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onDown);
    };
  }, [open]);
  return [open, setOpen, ref];
}

const SIDE_ITEM = "flex min-h-11 w-full items-center gap-3 rounded-md px-3.5";
const SIDE_LINK = `${SIDE_ITEM} text-meta hover:bg-rose-tint hover:text-navy`;
const LOGOUT = `${SIDE_ITEM} text-bad hover:bg-bad-tint`;

export default function OwnerDashboard() {
  const navigate = useNavigate();
  const { logout } = useAuth();

  const toast = useToast();
  // Tab dan pesanan yang dibuka ada di URL (?tab=&order=&from=): tombol kembali HP, muat ulang, dan tautan tetap bekerja.
  const [params, setParams] = useSearchParams();
  const activeMenu = TABS.includes(params.get("tab")) ? params.get("tab") : "dasbor";
  const orderParam = params.get("order");
  const fromDashboard = params.get("from") === "dasbor";
  const [editProduct, setEditProduct] = useState(null);
  const [notifOpen, setNotifOpen, notifRef] = usePopover();
  const [accountOpen, setAccountOpen, accountRef] = usePopover();

  const [dashboard, setDashboard] = useState(null);
  const [dashFailed, setDashFailed] = useState(false);
  const [updatedAt, setUpdatedAt] = useState(null);
  const [notifCount, setNotifCount] = useState({
    unread_count: 0,
    pending_verification: 0,
    pending_wholesale: 0,
  });
  const [notifications, setNotifications] = useState([]);

  const loadDashboard = useCallback(
    () =>
      Promise.all([api("/admin/dashboard"), api("/admin/notifications/count")]).then(
        ([dash, counts]) => {
          setDashboard(dash);
          setNotifCount(counts);
          setDashFailed(false);
          setUpdatedAt(new Date());
        },
        () => setDashFailed(true),
      ),
    [],
  );

  // Gagal: daftar lama tetap tampil; lonceng tetap memakai hitungan terakhir.
  const loadNotifications = useCallback(
    () =>
      api("/admin/notifications?limit=10").then(setNotifications, () => {}),
    [],
  );

  useEffect(() => {
    loadDashboard();
    loadNotifications();
    let last = null;
    const poll = () => {
      if (document.hidden) return;
      api("/admin/notifications/count")
        .then((c) => {
          setNotifCount(c);
          // Antrean dasbor dimuat ulang setiap kali hitungan berubah, supaya angka di lonceng, nav, dan daftar sama.
          const key = `${c.unread_count}|${c.latest_at}|${c.pending_verification}|${c.pending_wholesale}`;
          if (last !== null && key !== last) {
            loadNotifications();
            loadDashboard();
          }
          last = key;
        })
        .catch(() => {});
    };
    poll();
    const id = setInterval(poll, 30_000);
    // Kembali ke tab browser: periksa saat itu juga, tidak menunggu 30 detik.
    const onVisible = () => !document.hidden && poll();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(id);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [loadDashboard, loadNotifications]);

  // F-PEM-2: jumlah yang perlu ditindak tampil di judul tab.
  const pendingTotal = (notifCount.pending_verification ?? 0) + (notifCount.pending_wholesale ?? 0);
  useEffect(() => {
    document.title = pendingTotal > 0 ? `(${pendingTotal}) ${BASE_TITLE}` : BASE_TITLE;
  }, [pendingTotal]);
  useEffect(() => () => void (document.title = BASE_TITLE), []);

  async function handleLogout() {
    await logout();
    navigate("/masuk");
  }

  function goTo(id) {
    setEditProduct(null);
    toast(null);
    setParams(id === "dasbor" ? {} : { tab: id });
  }

  function handleInspectOrder(orderId, from = activeMenu) {
    toast(null);
    // Dari daftar Pesanan, filter dan halaman tetap di URL supaya kembali ke daftar yang sama.
    setParams((prev) => {
      const next = new URLSearchParams(activeMenu === "pesanan" ? prev : undefined);
      next.set("tab", "pesanan");
      next.set("order", String(orderId));
      if (from === "dasbor") next.set("from", "dasbor");
      return next;
    });
  }

  function closeOrder() {
    toast(null);
    if (fromDashboard) return goTo("dasbor");
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      next.delete("order");
      return next;
    });
  }

  // Setelah pindah tab, fokus ke judul halaman supaya pembaca layar tahu isinya berganti.
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!orderParam) document.querySelector("main h1")?.focus();
  }, [activeMenu, orderParam]);

  async function markRead(body) {
    try {
      await api("/admin/notifications/read", { method: "POST", body });
      return true;
    } catch (err) {
      toast(actionError(err), { error: true });
      return false;
    }
  }

  async function handleMarkAllRead() {
    if (!(await markRead({}))) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setNotifCount((c) => ({ ...c, unread_count: 0 }));
    setNotifOpen(false);
  }

  async function handleClickNotification(n) {
    if (!n.read && (await markRead({ ids: [n.id] }))) {
      setNotifications((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setNotifCount((c) => ({
        ...c,
        unread_count: Math.max(0, c.unread_count - 1),
      }));
    }
    setNotifOpen(false);
    if (n.type === "new_order" && n.order_id) handleInspectOrder(n.order_id);
    else if (n.type === "wholesale_application") goTo("warung");
  }

  const pendingOrders = dashboard?.pending_verification ?? [];
  const lowStocks = dashboard?.low_stock ?? [];
  const topItems = dashboard?.top_products?.items ?? [];
  const maxTopSold = Math.max(1, ...topItems.map((p) => p.sold_qty || 0));

  const navItems = [
    { id: "dasbor", label: "Dashboard", Icon: LayoutGrid },
    {
      id: "pesanan",
      label: "Pesanan",
      Icon: ReceiptText,
      badge: notifCount.pending_verification,
    },
    { id: "produk", label: "Produk", Icon: Package },
    {
      id: "warung",
      label: "Akun warung",
      Icon: Store,
      badge: notifCount.pending_wholesale,
    },
    // Navigasi bawah HP tetap 4 item (F-PEM-7); di HP tab ini dibuka dari kartu di Dashboard.
    { id: "analitik", label: "Analitik", Icon: ChartColumn, desktopOnly: true },
  ];

  const todayText = new Intl.DateTimeFormat("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date());

  const unread = notifCount.unread_count;

  return (
    <div className={`flex min-h-dvh flex-col bg-cream text-navy lg:flex-row lg:pb-0 ${orderParam ? "" : "pb-24"}`}>
      <a
        href="#isi"
        className="sr-only z-50 rounded-full bg-navy px-4 py-2 font-bold text-white focus:not-sr-only focus:fixed focus:top-3 focus:left-3"
      >
        Lewati ke isi
      </a>
      <aside className="hidden w-55 shrink-0 flex-col border-r border-line bg-white px-4 py-6 lg:flex">
        <div className="mb-8 px-2">
          <img src="/logo.png" alt="Tera' Bulen" className="h-11 w-auto" />
          <p className="mt-1 text-meta-d text-meta">Pemilik</p>
        </div>

        <nav aria-label="Menu pemilik" className="flex-1 space-y-1.5">
          {navItems.map(({ id, label, Icon, badge }) => {
            const active = activeMenu === id;
            return (
              <button
                key={id}
                type="button"
                aria-current={active ? "page" : undefined}
                aria-label={badge > 0 ? `${label}, ${badge} perlu ditindak` : label}
                onClick={() => goTo(id)}
                className={`flex min-h-11 w-full items-center justify-between rounded-md px-3.5 transition-colors ${
                  active ? "bg-rose-tint font-bold text-navy" : "text-meta hover:bg-rose-tint/50 hover:text-navy"
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon size={18} aria-hidden />
                  {label}
                </span>
                <NavBadge
                  value={badge}
                  className="flex min-w-6 items-center justify-center rounded-full bg-navy px-1.5 text-meta-d font-bold text-white"
                />
              </button>
            );
          })}
        </nav>

        <div className="mt-auto space-y-1 border-t border-line pt-4">
          <Link to="/akun" className={SIDE_LINK}>
            <User size={18} aria-hidden />
            Akun saya
          </Link>
          <Link to="/" className={SIDE_LINK}>
            <Store size={18} aria-hidden />
            Lihat toko
          </Link>
          <Link to="/panduan#pemilik" className={SIDE_LINK}>
            <CircleHelp size={18} aria-hidden />
            Panduan
          </Link>
          <button type="button" onClick={handleLogout} className={LOGOUT}>
            <LogOut size={18} aria-hidden />
            Keluar
          </button>
        </div>
      </aside>

      <main id="isi" tabIndex={-1} className="flex-1 px-4 py-4 focus:outline-none lg:px-10 lg:py-6">
        <div className="mx-auto max-w-5xl">
          {/* Lonceng dan menu akun ada di semua tab, supaya notifikasi tidak terlewat saat di Produk/Akun warung. */}
          <div className="mb-4 flex items-center justify-between gap-2 lg:justify-end">
            <div className="flex items-center gap-2 lg:hidden">
              <img src="/logo.png" alt="Tera' Bulen" className="h-9 w-auto" />
              <span className="text-meta">Pemilik</span>
            </div>
            <div className="flex items-center gap-2">
              <div ref={notifRef} className="relative">
                <button
                  type="button"
                  aria-expanded={notifOpen}
                  aria-controls="panel-notifikasi"
                  aria-label={unread === 0 ? "Notifikasi, tidak ada yang baru" : `Notifikasi, ${unread} belum dibaca`}
                  onClick={() => {
                    if (!notifOpen) loadNotifications();
                    setNotifOpen(!notifOpen);
                  }}
                  className={`flex min-h-11 items-center gap-2 rounded-full px-4 transition lg:min-h-9 ${
                    unread === 0 ? "border border-line bg-white text-meta hover:text-navy" : "bg-rose-tint font-bold text-navy"
                  }`}
                >
                  <Bell size={16} aria-hidden />
                  <span aria-hidden className="tabular-nums lg:hidden">{unread === 0 ? "Notifikasi" : unread}</span>
                  <span aria-hidden className="hidden lg:inline">
                    {unread === 0 ? "Tidak ada notifikasi baru" : `${unread} notifikasi belum dibaca`}
                  </span>
                </button>

                {notifOpen && (
                  <div
                    id="panel-notifikasi"
                    role="dialog"
                    aria-label="Notifikasi"
                    className="fixed inset-x-4 top-18 z-30 rounded-card bg-white p-4 shadow-soft lg:absolute lg:inset-x-auto lg:top-full lg:right-0 lg:mt-2 lg:w-96"
                  >
                    <div className="mb-2 flex items-center justify-between gap-3">
                      <h2 className="font-bold text-navy">Notifikasi</h2>
                      {unread > 0 ? (
                        <button
                          type="button"
                          onClick={handleMarkAllRead}
                          className="min-h-11 text-meta underline underline-offset-4 hover:text-navy lg:min-h-6"
                        >
                          Tandai sudah dibaca
                        </button>
                      ) : (
                        <span className="text-meta lg:text-meta-d">Sudah dibaca semua</span>
                      )}
                    </div>
                    {notifications.length === 0 ? (
                      <p className="py-3 text-center text-meta">Belum ada notifikasi.</p>
                    ) : (
                      <ul className="max-h-[60dvh] space-y-1.5 overflow-y-auto">
                        {notifications.map((n) => (
                          <li key={n.id}>
                            <button
                              type="button"
                              onClick={() => handleClickNotification(n)}
                              className={`w-full rounded-xl p-3 text-left transition ${!n.read ? "bg-rose-tint/70" : "hover:bg-rose-tint/40"}`}
                            >
                              <span className={`block text-navy ${!n.read ? "font-bold" : ""}`}>
                                {n.type === "new_order"
                                  ? `Pesanan baru ${n.order_code} dari ${n.customer_name}`
                                  : `Pengajuan akun warung dari ${n.customer_name}`}
                              </span>
                              <span className="mt-0.5 block text-meta lg:text-meta-d">
                                {n.total != null ? `${formatRupiah(n.total)} · ` : ""}
                                {relativeTime(n.created_at)}
                              </span>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <div ref={accountRef} className="relative lg:hidden">
                <button
                  type="button"
                  aria-label="Menu akun"
                  aria-expanded={accountOpen}
                  aria-controls="menu-akun"
                  onClick={() => setAccountOpen(!accountOpen)}
                  className="flex size-11 items-center justify-center rounded-full border border-line bg-white text-navy"
                >
                  <User size={18} aria-hidden />
                </button>
                {accountOpen && (
                  <ul
                    id="menu-akun"
                    aria-label="Menu akun"
                    className="absolute top-full right-0 z-30 mt-2 w-56 rounded-card bg-white p-2 shadow-soft"
                  >
                    <li>
                      <Link to="/akun" className={SIDE_LINK}>
                        <User size={18} aria-hidden /> Akun saya
                      </Link>
                    </li>
                    <li>
                      <Link to="/" className={SIDE_LINK}>
                        <Store size={18} aria-hidden /> Lihat toko
                      </Link>
                    </li>
                    <li>
                      <Link to="/panduan#pemilik" className={SIDE_LINK}>
                        <CircleHelp size={18} aria-hidden /> Panduan
                      </Link>
                    </li>
                    <li className="mt-1 border-t border-line pt-1">
                      <button type="button" onClick={handleLogout} className={LOGOUT}>
                        <LogOut size={18} aria-hidden /> Keluar
                      </button>
                    </li>
                  </ul>
                )}
              </div>
            </div>
          </div>

          {activeMenu === "pesanan" && (
            <OwnerOrdersTab
              orderId={orderParam}
              backLabel={fromDashboard ? "Dashboard" : "Pesanan"}
              onOpenOrder={(id) => handleInspectOrder(id, fromDashboard ? "dasbor" : "pesanan")}
              onCloseOrder={closeOrder}
              onChanged={loadDashboard}
            />
          )}

          {activeMenu === "produk" && (
            <OwnerProductsTab
              initialProduct={editProduct}
              onInitialProductOpened={() => setEditProduct(null)}
              onChanged={loadDashboard}
            />
          )}

          {activeMenu === "warung" && <OwnerShopsTab onChanged={loadDashboard} />}

          {activeMenu === "analitik" && <OwnerAnalyticsTab />}

          {activeMenu === "dasbor" && (
            <>
              <div className="mb-6">
                <h1 tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
                  Dashboard
                </h1>
                <p className="mt-0.5 text-meta lg:text-meta-d">{todayText}</p>
              </div>

              {dashFailed && !dashboard ? (
                <div className="card p-4">
                  <LoadError
                    text="Data dashboard gagal dimuat, jadi pesanan yang perlu diverifikasi belum bisa ditampilkan."
                    onRetry={loadDashboard}
                  />
                </div>
              ) : !dashboard ? (
                <div aria-busy="true" aria-label="Memuat dashboard" className="space-y-6">
                  <div className="h-40 rounded-card shadow-soft skeleton" />
                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <div className="h-56 rounded-card shadow-soft skeleton" />
                    <div className="h-56 rounded-card shadow-soft skeleton" />
                  </div>
                </div>
              ) : (
                <>
                  {dashFailed && (
                    <p role="alert" className="mb-4 rounded-field border border-bad bg-bad-tint p-3 text-bad">
                      Data terbaru gagal dimuat; yang tampil mungkin sudah lama.{" "}
                      <button type="button" onClick={loadDashboard} className="font-bold underline underline-offset-4">
                        Coba lagi
                      </button>
                    </p>
                  )}

                  <section className="mb-8">
                    <div className="mb-3 flex items-end justify-between gap-3">
                      <div>
                        <h2 className="text-title font-bold text-navy">
                          Perlu diverifikasi
                          {pendingOrders.length > 0 && ` · ${pendingOrders.length}`}
                        </h2>
                        {updatedAt && (
                          <p className="text-meta lg:text-meta-d">
                            Diperbarui{" "}
                            {updatedAt.toLocaleTimeString("id-ID", {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </p>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => goTo("pesanan")}
                        className="min-h-11 shrink-0 font-bold text-navy underline underline-offset-4 lg:min-h-6"
                      >
                        Lihat semua pesanan
                      </button>
                    </div>

                    <div className="card p-4 lg:p-5">
                      {pendingOrders.length === 0 ? (
                        <p className="py-6 text-center text-meta">Semua pembayaran sudah diverifikasi.</p>
                      ) : (
                        <>
                          <ul className="divide-y divide-line lg:hidden">
                            {pendingOrders.map((order) => (
                              <li key={order.id}>
                                <button
                                  type="button"
                                  onClick={() => handleInspectOrder(order.id)}
                                  aria-label={`Periksa pesanan ${order.code}, ${order.customer_name}, ${formatRupiah(order.total)}`}
                                  className="flex w-full items-center gap-3 py-3.5 text-left"
                                >
                                  <div className="min-w-0 flex-1">
                                    <p className="font-bold text-navy">{order.code}</p>
                                    <p className="truncate text-navy">{order.customer_name}</p>
                                    <p className="text-meta">
                                      {FULFILLMENT_LABELS[order.fulfillment]} · {relativeTime(order.created_at)}
                                    </p>
                                  </div>
                                  <span className="font-bold text-navy tabular-nums">{formatRupiah(order.total)}</span>
                                  <ChevronRight size={20} aria-hidden className="shrink-0 text-navy" />
                                </button>
                              </li>
                            ))}
                          </ul>

                          <table className="hidden w-full text-left lg:table">
                            <thead>
                              <tr className="border-b border-line text-meta-d text-meta">
                                <th className="pb-3 font-medium">No. pesanan</th>
                                <th className="pb-3 font-medium">Pembeli</th>
                                <th className="pb-3 font-medium">Total</th>
                                <th className="pb-3 font-medium">Cara terima</th>
                                <th className="pb-3 font-medium">Masuk</th>
                                <th className="pb-3 text-right font-medium">
                                  <span className="sr-only">Aksi</span>
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-line">
                              {pendingOrders.map((order) => (
                                <tr key={order.id}>
                                  <td className="py-3.5 font-bold text-navy">{order.code}</td>
                                  <td className="py-3.5 text-navy">{order.customer_name}</td>
                                  <td className="py-3.5 font-bold text-navy tabular-nums">{formatRupiah(order.total)}</td>
                                  <td className="py-3.5 text-meta">{FULFILLMENT_LABELS[order.fulfillment]}</td>
                                  <td className="py-3.5 text-meta">{relativeTime(order.created_at)}</td>
                                  <td className="py-3.5 text-right">
                                    <button
                                      type="button"
                                      onClick={() => handleInspectOrder(order.id)}
                                      aria-label={`Periksa pesanan ${order.code}`}
                                      className="btn-secondary font-bold"
                                    >
                                      Periksa
                                    </button>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </>
                      )}
                    </div>
                  </section>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    <section>
                      <div className="mb-3 flex items-end justify-between gap-3">
                        <div>
                          <h2 className="text-title font-bold text-navy">Stok menipis</h2>
                          <p className="text-meta lg:text-meta-d">Produk yang stoknya sama atau di bawah batas.</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => goTo("produk")}
                          className="min-h-11 shrink-0 font-bold text-navy underline underline-offset-4 lg:min-h-6"
                        >
                          Lihat semua
                        </button>
                      </div>

                      <ul className="card divide-y divide-line px-5 py-2">
                        {lowStocks.length === 0 ? (
                          <li className="py-6 text-center text-meta">Semua stok aman.</li>
                        ) : (
                          lowStocks.map((item) => (
                            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                              <div className="min-w-0">
                                <p className="truncate font-bold text-navy">{item.name}</p>
                                <p className="text-meta lg:text-meta-d">{item.unit_label || item.unit}</p>
                              </div>
                              <div className="flex shrink-0 items-center gap-2">
                                {item.stock === 0 ? (
                                  <Badge tone="bad">Habis</Badge>
                                ) : (
                                  <Badge tone="warn">Sisa {item.stock}</Badge>
                                )}
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditProduct(item);
                                    setParams({ tab: "produk" });
                                  }}
                                  aria-label={`Ubah stok ${item.name}`}
                                  className="min-h-11 px-1 font-bold text-navy underline underline-offset-4 lg:min-h-6"
                                >
                                  Ubah stok
                                </button>
                              </div>
                            </li>
                          ))
                        )}
                      </ul>
                    </section>

                    <section>
                      <div className="mb-3">
                        <h2 className="text-title font-bold text-navy">Paling sering dibeli</h2>
                        <p className="text-meta lg:text-meta-d">{topSourceText(dashboard.top_products)}</p>
                      </div>

                      <ol className="card space-y-4 p-5">
                        {topItems.length === 0 ? (
                          <li className="py-4 text-center text-meta">Belum ada data penjualan.</li>
                        ) : (
                          topItems.map((prod, idx) => (
                            <li key={prod.id}>
                              <div className="mb-1.5 flex items-center justify-between gap-3">
                                <span className="font-bold text-navy">
                                  <span className="mr-2 text-meta tabular-nums">{idx + 1}</span>
                                  {prod.name}
                                </span>
                                <span className="shrink-0 text-meta tabular-nums lg:text-meta-d">{prod.sold_qty} terjual</span>
                              </div>
                              <div aria-hidden className="h-2 w-full overflow-hidden rounded-full bg-rose-tint">
                                <div
                                  className="h-full rounded-full bg-navy"
                                  style={{
                                    width: `${Math.round((prod.sold_qty / maxTopSold) * 100)}%`,
                                  }}
                                />
                              </div>
                            </li>
                          ))
                        )}
                      </ol>
                    </section>
                  </div>
                </>
              )}

              <button
                type="button"
                onClick={() => goTo("analitik")}
                className="card mt-6 flex min-h-11 w-full items-center gap-3 p-4 text-left lg:hidden"
              >
                <ChartColumn size={20} className="shrink-0 text-navy" aria-hidden />
                <span className="flex-1">
                  <span className="block font-bold text-navy">Analitik penjualan</span>
                  <span className="block text-meta">Grafik penjualan dari tim data.</span>
                </span>
                <ChevronRight size={20} className="shrink-0 text-meta" aria-hidden />
              </button>
            </>
          )}
        </div>
      </main>

      {/* Saat pesanan terbuka di HP, bilah Terima/Tolak memakai tempat nav bawah supaya bukti bayar tidak tertutup; kembali lewat tombol di atas. */}
      <nav
        aria-label="Navigasi pemilik"
        hidden={!!orderParam}
        className="fixed inset-x-0 bottom-0 z-20 grid h-[calc(4.5rem+env(safe-area-inset-bottom))] grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {navItems.filter((item) => !item.desktopOnly).map(({ id, label, Icon, badge }) => {
          const active = activeMenu === id;
          return (
            <button
              key={id}
              type="button"
              aria-current={active ? "page" : undefined}
              aria-label={badge > 0 ? `${label}, ${badge} perlu ditindak` : label}
              onClick={() => goTo(id)}
              className="flex flex-col items-center justify-center gap-1 text-[13px] leading-4"
            >
              <span
                className={`relative flex h-8 w-14 items-center justify-center rounded-full transition-colors ${
                  active ? "bg-rose-tint text-navy" : "text-meta"
                }`}
              >
                <Icon size={20} strokeWidth={active ? 2.25 : 1.75} aria-hidden />
                <NavBadge
                  value={badge}
                  className="absolute -top-1 right-1 flex min-w-5 items-center justify-center rounded-full bg-navy px-1.5 text-[12px] leading-4 font-bold text-white"
                />
              </span>
              <span className={active ? "font-bold text-navy" : "font-medium text-meta"}>{label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}

// Badge "perlu ditindak": melompat saat polling menemukan item baru.
function NavBadge({ value, className }) {
  const ref = useBump(value);
  if (value <= 0) return null;
  return (
    <span ref={ref} className={className}>
      {value}
    </span>
  );
}
