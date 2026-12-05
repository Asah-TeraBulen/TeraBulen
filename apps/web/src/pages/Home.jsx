import { Link } from "react-router";
import { MapPin, Plus, ShoppingBag, Truck } from "lucide-react";
import { addToCart, FREE_SHIPPING_MIN } from "../lib/cart.js";
import { formatRupiah } from "../lib/format.js";
import { useToast } from "../components/ui.jsx";

const CATEGORIES = [
  "Sembako",
  "Minyak & Bumbu",
  "Minuman",
  "Camilan",
  "Kebutuhan Rumah",
  "Telur & Segar",
];

const SAMPLE_PRODUCTS = [
  { id: "p1", name: "Minyak Goreng Bimoli 2L", unit: "Pouch 2L", price: 36500 },
  { id: "p2", name: "Beras Ramos Setra 5kg", unit: "Karung 5kg", price: 72000 },
  {
    id: "p3",
    name: "Gula Pasir Gulaku 1kg",
    unit: "Bungkus 1kg",
    price: 17500,
  },
  {
    id: "p4",
    name: "Telur Ayam Negeri",
    unit: "1 kg (±16 butir)",
    price: 28000,
  },
];

export default function Home() {
  const toast = useToast();

  function handleAdd(product) {
    addToCart(product);
    toast?.(`${product.name} masuk keranjang`);
  }

  return (
    <div className="bg-gradient-to-b from-[#FBE4E8]/50 via-white to-white">
      <div className="page py-5 lg:py-8">
        <section className="relative overflow-hidden rounded-3xl bg-[#FBE4E8] px-6 py-8 sm:px-10 sm:py-12 lg:flex lg:items-center lg:justify-between lg:px-14">
          <div className="relative z-10 max-w-lg">
            <h1 className="text-3xl leading-tight font-extrabold tracking-tight text-navy sm:text-4xl lg:text-[42px]">
              Kebutuhan harian, tinggal klik.
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-meta sm:text-base">
              Sembako, camilan, minuman, dan kebutuhan rumah diantar sampai
              depan pintu.
            </p>
            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Link
                to="/katalog"
                className="btn-primary rounded-full px-6 py-2.5 text-sm font-semibold"
              >
                Belanja sekarang
              </Link>
              <a
                href="#kategori"
                className="rounded-full bg-white px-6 py-2.5 text-sm font-semibold text-navy shadow-2xs transition hover:bg-slate-50"
              >
                Lihat kategori
              </a>
            </div>
          </div>

          <div className="mt-8 flex items-center justify-center lg:mt-0">
            <div className="relative flex size-48 items-center justify-center rounded-full bg-rose-300/40 sm:size-60">
              <div className="flex size-36 flex-col items-center justify-center rounded-3xl border border-white/60 bg-white/80 p-4 text-center shadow-sm backdrop-blur-xs sm:size-44">
                <ShoppingBag size={44} className="text-[#C82D65]" />
                <span className="mt-2 text-xs font-bold text-navy">
                  Grosir & Eceran
                </span>
                <span className="text-[11px] text-meta">
                  Siap antar hari ini
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:mt-6 lg:gap-5">
          <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-white px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FBE4E8] text-navy">
              <MapPin size={18} aria-hidden />
            </span>
            <p className="text-xs font-bold text-navy sm:text-sm">
              Antar sampai 5 km dari toko
            </p>
          </div>

          <div className="flex items-center gap-3.5 rounded-2xl border border-line bg-white px-5 py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-[#FBE4E8] text-navy">
              <Truck size={18} aria-hidden />
            </span>
            <p className="text-xs font-bold text-navy sm:text-sm">
              Gratis ongkir mulai {formatRupiah(FREE_SHIPPING_MIN)}
            </p>
          </div>
        </section>

        <section id="kategori" className="mt-8 lg:mt-10">
          <h2 className="mb-4 text-lg font-bold text-navy sm:text-xl">
            Kategori
          </h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {CATEGORIES.map((cat, idx) => (
              <Link
                key={cat}
                to={`/katalog?kategori=${encodeURIComponent(cat)}`}
                className={`flex h-24 flex-col justify-end rounded-2xl p-4 text-sm font-bold text-navy transition hover:brightness-95 ${
                  idx % 2 === 0 ? "bg-[#FBE4E8]/70" : "bg-[#FDF2E9]"
                }`}
              >
                {cat}
              </Link>
            ))}
          </div>
        </section>

        <section className="mt-8 lg:mt-10">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-bold text-navy sm:text-xl">
              Kebutuhan Harian
            </h2>
            <Link
              to="/katalog"
              className="text-xs font-semibold text-navy underline sm:text-sm"
            >
              Lihat semua
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:gap-5">
            {SAMPLE_PRODUCTS.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-2xl border border-line bg-white p-4"
              >
                <div>
                  <div className="mb-3 flex aspect-square w-full items-center justify-center rounded-xl bg-[#FBE4E8]/50 text-meta">
                    <ShoppingBag size={28} />
                  </div>
                  <h3 className="line-clamp-2 text-sm font-bold text-navy">
                    {item.name}
                  </h3>
                  <p className="mt-0.5 text-xs text-meta">{item.unit}</p>
                </div>

                <div className="mt-4">
                  <p className="mb-2.5 text-sm font-extrabold text-navy">
                    Rp {item.price.toLocaleString("id-ID")}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleAdd(item)}
                    className="btn-primary flex h-9 w-full items-center justify-center gap-1 rounded-full text-xs font-semibold"
                  >
                    <Plus size={15} /> Keranjang
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
