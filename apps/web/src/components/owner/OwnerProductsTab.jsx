import { useState } from "react";
import { Box, Plus, Search, Upload, X } from "lucide-react";
import { useToast } from "../ui.jsx";

const INITIAL_PRODUCTS = [
  {
    id: "p1",
    name: "Minyak Goreng Bimoli 2L",
    category: "Sembako",
    unit: "Pouch 2L",
    price: 36500,
    wholesalePrice: 34500,
    stock: 24,
    minStock: 5,
  },
  {
    id: "p2",
    name: "Teh Pucuk Harum 350ml",
    category: "Minuman sachet",
    unit: "Botol",
    price: 3500,
    wholesalePrice: 3000,
    stock: 4,
    minStock: 5,
  },
  {
    id: "p3",
    name: "Chitato Sapi Panggang",
    category: "Makanan ringan",
    unit: "Bungkus",
    price: 11000,
    wholesalePrice: 9800,
    stock: 18,
    minStock: 5,
  },
  {
    id: "p4",
    name: "Sabun Lifebuoy Cair",
    category: "Perawatan diri",
    unit: "Pouch 450ml",
    price: 22000,
    wholesalePrice: 20500,
    stock: 0,
    minStock: 3,
  },
  {
    id: "p5",
    name: "Sunlight Jeruk Nipis",
    category: "Kebutuhan rumah tangga",
    unit: "Pouch 755ml",
    price: 14500,
    wholesalePrice: 13200,
    stock: 12,
    minStock: 4,
  },
  {
    id: "p6",
    name: "Beras Ramos Setra 5kg",
    category: "Sembako",
    unit: "Karung 5kg",
    price: 72000,
    wholesalePrice: 69000,
    stock: 15,
    minStock: 5,
  },
  {
    id: "p7",
    name: "Kopi Kapal Api Special",
    category: "Minuman sachet",
    unit: "Renteng",
    price: 15000,
    wholesalePrice: 13800,
    stock: 3,
    minStock: 5,
  },
];

const CATEGORIES = [
  "Semua kategori",
  "Sembako",
  "Minuman sachet",
  "Makanan ringan",
  "Perawatan diri",
  "Kebutuhan rumah tangga",
];
const PAGE_SIZE = 7;

export default function OwnerProductsTab() {
  const toast = useToast();
  const [products, setProducts] = useState(INITIAL_PRODUCTS);
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState("Semua kategori");
  const [onlyLow, setOnlyLow] = useState(false);
  const [page, setPage] = useState(1);

  // State Panel Slide-over Kanan
  const [panelOpen, setPanelOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);

  function openEditPanel(product = null) {
    if (product) {
      setEditingProduct({ ...product });
    } else {
      setEditingProduct({
        id: `p${Date.now()}`,
        name: "",
        category: "Sembako",
        unit: "",
        price: "",
        wholesalePrice: "",
        stock: "",
        minStock: 5,
        isNew: true,
      });
    }
    setPanelOpen(true);
  }

  function handleSaveProduct(e) {
    e.preventDefault();
    const cleanData = {
      ...editingProduct,
      price: Number(editingProduct.price) || 0,
      wholesalePrice: Number(editingProduct.wholesalePrice) || 0,
      stock: Number(editingProduct.stock) || 0,
      minStock: Number(editingProduct.minStock) || 5,
    };

    if (cleanData.isNew) {
      delete cleanData.isNew;
      setProducts((prev) => [cleanData, ...prev]);
      setPage(1);
    } else {
      setProducts((prev) =>
        prev.map((p) => (p.id === cleanData.id ? cleanData : p)),
      );
    }

    setPanelOpen(false);
    toast?.("Perubahan produk disimpan.");
  }

  function handleDeleteProduct() {
    setProducts((prev) => prev.filter((p) => p.id !== editingProduct.id));
    setPanelOpen(false);
    toast?.("Produk dihapus dari katalog.");
  }

  const filtered = products.filter((p) => {
    const matchName =
      !search || p.name.toLowerCase().includes(search.toLowerCase());
    const matchCat =
      selectedCat === "Semua kategori" || p.category === selectedCat;
    const matchLow = !onlyLow || p.stock <= p.minStock;
    return matchName && matchCat && matchLow;
  });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const startIdx = (safePage - 1) * PAGE_SIZE;
  const paginated = filtered.slice(startIdx, startIdx + PAGE_SIZE);

  return (
    <div>
      {/* Header + Tombol Tambah Produk */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Produk</h1>
          <p className="mt-0.5 text-xs text-meta sm:text-sm">
            {products.length} produk di katalog
          </p>
        </div>

        <button
          type="button"
          onClick={() => openEditPanel(null)}
          className="btn-primary h-10 px-5 text-xs font-bold sm:text-sm"
        >
          <Plus size={16} />
          Tambah produk
        </button>
      </div>

      {/* Bar Pencarian + Filter Kategori + Toggle Stok Menipis */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative w-full sm:w-64">
            <Search
              size={16}
              className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-meta"
            />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Cari nama produk"
              className="h-10 w-full rounded-full border border-line bg-white pr-4 pl-9 text-xs placeholder:text-meta focus:outline-2 focus:outline-navy"
            />
          </div>

          <select
            value={selectedCat}
            onChange={(e) => {
              setSelectedCat(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-full border border-line bg-white px-4 text-xs font-semibold text-navy focus:outline-2 focus:outline-navy"
          >
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <label className="flex cursor-pointer items-center gap-2.5 text-xs font-semibold text-navy">
          <span>Stok menipis saja</span>
          <input
            type="checkbox"
            checked={onlyLow}
            onChange={(e) => {
              setOnlyLow(e.target.checked);
              setPage(1);
            }}
            className="peer sr-only"
          />
          <span className="relative h-5 w-9 rounded-full bg-slate-300 transition-colors peer-checked:bg-navy after:absolute after:top-0.5 after:left-0.5 after:size-4 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-4" />
        </label>
      </div>

      {/* Tabel Produk */}
      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {paginated.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">
            Tidak ada produk yang cocok.
          </p>
        ) : (
          <table className="w-full min-w-[680px] text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-line text-xs font-medium text-meta">
                <th className="pb-3">Produk</th>
                <th className="pb-3">Kategori</th>
                <th className="pb-3">Satuan</th>
                <th className="pb-3">Harga eceran</th>
                <th className="pb-3">Stok</th>
                <th className="pb-3 text-right"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {paginated.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-50/60">
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-cream text-meta">
                        <Box size={17} />
                      </span>
                      <span className="font-bold text-navy">{prod.name}</span>
                    </div>
                  </td>
                  <td className="py-3 text-meta">{prod.category}</td>
                  <td className="py-3 text-meta">{prod.unit}</td>
                  <td className="py-3 font-bold text-navy">
                    Rp {prod.price.toLocaleString("id-ID")}
                  </td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-navy">
                        {prod.stock}
                      </span>
                      {prod.stock === 0 ? (
                        <span className="rounded-full bg-bad-tint px-2 py-0.5 text-[11px] font-bold text-bad">
                          Habis
                        </span>
                      ) : prod.stock <= prod.minStock ? (
                        <span className="rounded-full bg-warn-tint px-2 py-0.5 text-[11px] font-bold text-warn">
                          Menipis
                        </span>
                      ) : null}
                    </div>
                  </td>
                  <td className="py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openEditPanel(prod)}
                      className="font-bold text-navy underline"
                    >
                      Ubah
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Footer Info & Pagination (Muncul otomatis jika lebih dari 1 halaman) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {filtered.length === 0
            ? "Menampilkan 0 produk"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, filtered.length)} dari ${filtered.length} produk`}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>

      {/* OVERLAY SLIDE-OVER KANAN: Panel Ubah / Tambah Produk */}
      <aside
        aria-label="Panel ubah produk"
        className={`fixed inset-y-0 right-0 z-40 flex w-full max-w-md flex-col border-l border-line bg-white shadow-2xl transition-transform duration-300 ease-out ${
          panelOpen ? "translate-x-0" : "translate-x-full"
        }`}
      >
        {editingProduct && (
          <form onSubmit={handleSaveProduct} className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="text-base font-bold text-navy">
                {editingProduct.isNew ? "Tambah produk" : "Ubah produk"}
              </h2>
              <button
                type="button"
                onClick={() => setPanelOpen(false)}
                className="rounded-lg p-1.5 text-meta hover:bg-slate-100 hover:text-navy"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-6 py-5 text-xs sm:text-sm">
              <div className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center rounded-2xl bg-cream text-meta">
                  <Box size={24} />
                </div>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-navy hover:underline">
                    <Upload size={14} />
                    <span>Ganti foto</span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg"
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-meta">
                    JPG atau PNG, maks. 2 MB
                  </p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">
                  Nama produk
                </label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      name: e.target.value,
                    })
                  }
                  placeholder="Contoh: Minyak Goreng Bimoli 2L"
                  className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">
                  Kategori
                </label>
                <select
                  value={editingProduct.category}
                  onChange={(e) =>
                    setEditingProduct({
                      ...editingProduct,
                      category: e.target.value,
                    })
                  }
                  className="h-10 w-full rounded-field border border-line bg-white px-3.5 text-sm focus:outline-2 focus:outline-navy"
                >
                  {CATEGORIES.filter((c) => c !== "Semua kategori").map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">
                    Satuan
                  </label>
                  <input
                    type="text"
                    required
                    value={editingProduct.unit}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        unit: e.target.value,
                      })
                    }
                    placeholder="Pouch 2L"
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">
                    Harga eceran
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-xs font-semibold text-meta">
                      Rp
                    </span>
                    <input
                      type="number"
                      required
                      value={editingProduct.price}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          price: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-field border border-line pr-3 pl-9 text-sm focus:outline-2 focus:outline-navy"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div />
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">
                    Harga warung
                  </label>
                  <div className="relative flex items-center">
                    <span className="pointer-events-none absolute left-3 text-xs font-semibold text-meta">
                      Rp
                    </span>
                    <input
                      type="number"
                      required
                      value={editingProduct.wholesalePrice}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          wholesalePrice: e.target.value,
                        })
                      }
                      className="h-10 w-full rounded-field border border-line pr-3 pl-9 text-sm focus:outline-2 focus:outline-navy"
                    />
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">
                    Stok
                  </label>
                  <input
                    type="number"
                    required
                    value={editingProduct.stock}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        stock: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">
                    Batas stok menipis
                  </label>
                  <input
                    type="number"
                    required
                    value={editingProduct.minStock}
                    onChange={(e) =>
                      setEditingProduct({
                        ...editingProduct,
                        minStock: e.target.value,
                      })
                    }
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                  <p className="mt-1 text-[11px] leading-snug text-meta">
                    Peringatan muncul di dasbor saat stok sama atau di bawah
                    angka ini.
                  </p>
                </div>
              </div>

              <p className="pt-1 text-xs text-meta">
                Perubahan langsung tampil di katalog pembeli setelah disimpan.
              </p>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line px-6 py-4">
              {!editingProduct.isNew ? (
                <button
                  type="button"
                  onClick={handleDeleteProduct}
                  className="btn-danger h-10 px-4 text-xs font-bold"
                >
                  Hapus produk
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setPanelOpen(false)}
                  className="text-xs font-bold text-navy hover:underline"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-primary h-10 px-5 text-xs font-bold"
                >
                  Simpan perubahan
                </button>
              </div>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
