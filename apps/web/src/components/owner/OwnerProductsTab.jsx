import { useCallback, useEffect, useState } from "react";
import { Box, Plus, Search, Upload, X } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import { useToast } from "../ui.jsx";

const PAGE_SIZE = 10;
const UNITS = ["PCS", "BKS", "RCG"];

export default function OwnerProductsTab({ onChanged }) {
  const toast = useToast();
  const [data, setData] = useState({ items: [], total: 0 });
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [selectedCat, setSelectedCat] = useState("");
  const [onlyLow, setOnlyLow] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const [panelOpen, setPanelOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [imageFile, setImageFile] = useState(null);

  useEffect(() => {
    api("/categories").then(setCategories).catch(() => {});
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams({ active: "active", page: String(page), limit: String(PAGE_SIZE) });
      if (search.trim()) qs.set("q", search.trim());
      if (selectedCat) qs.set("category", selectedCat);
      if (onlyLow) qs.set("low_stock", "true");
      setData(await api(`/admin/products?${qs}`));
    } catch {}
    setLoading(false);
  }, [page, search, selectedCat, onlyLow]);

  useEffect(() => {
    load();
  }, [load]);

  function openEditPanel(product = null) {
    setImageFile(null);
    if (product) {
      setEditingProduct({
        id: product.id,
        code: product.code,
        name: product.name,
        category_id: String(product.category_id),
        unit: product.unit,
        retail_price: product.retail_price,
        wholesale_price: product.wholesale_price,
        stock: product.stock,
        loadedStock: product.stock,
        reserved_qty: product.reserved_qty,
        low_stock_threshold: product.low_stock_threshold,
        image_url: product.image_url,
        isNew: false,
      });
    } else {
      setEditingProduct({
        code: "",
        name: "",
        category_id: String(categories[0]?.id ?? ""),
        unit: "PCS",
        retail_price: "",
        wholesale_price: "",
        stock: "",
        low_stock_threshold: 10,
        isNew: true,
      });
    }
    setPanelOpen(true);
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    setSaving(true);
    try {
      const body = {
        code: editingProduct.code.trim(),
        name: editingProduct.name.trim(),
        category_id: Number(editingProduct.category_id),
        unit: editingProduct.unit,
        retail_price: Number(editingProduct.retail_price),
        wholesale_price: Number(editingProduct.wholesale_price),
        stock: Number(editingProduct.stock),
        low_stock_threshold: Number(editingProduct.low_stock_threshold),
      };
      // Checkout mengubah stok selama form terbuka; stok lama yang tidak diubah pemilik tidak boleh menimpanya.
      if (!editingProduct.isNew && body.stock === editingProduct.loadedStock) delete body.stock;
      const saved = editingProduct.isNew
        ? await api("/admin/products", { method: "POST", body })
        : await api(`/admin/products/${editingProduct.id}`, { method: "PATCH", body });

      if (imageFile) {
        const form = new FormData();
        form.append("image", imageFile);
        await api(`/admin/products/${saved.id}/image`, { method: "POST", body: form });
      }
      setPanelOpen(false);
      toast?.("Perubahan produk disimpan.");
      load();
      onChanged?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct() {
    setSaving(true);
    try {
      await api(`/admin/products/${editingProduct.id}`, { method: "DELETE" });
      setPanelOpen(false);
      toast?.("Produk dihapus dari katalog.");
      load();
      onChanged?.();
    } catch (err) {
      toast?.(err.message);
    } finally {
      setSaving(false);
    }
  }

  const totalPages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const startIdx = (page - 1) * PAGE_SIZE;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-navy">Produk</h1>
          <p className="mt-0.5 text-xs text-meta sm:text-sm">
            {data.total} produk aktif di katalog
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
              placeholder="Cari nama atau kode produk"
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
            <option value="">Semua kategori</option>
            {categories.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.name}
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

      <div className="overflow-x-auto rounded-3xl bg-white p-4 shadow-soft sm:p-5">
        {loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-xs text-meta sm:text-sm">Memuat produk…</p>
        ) : data.items.length === 0 ? (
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
              {data.items.map((prod) => (
                <tr key={prod.id} className="hover:bg-slate-50/60">
                  <td className="py-3">
                    <div className="flex items-center gap-3">
                      <span className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream text-meta">
                        {prod.image_url ? (
                          <img src={prod.image_url} alt="" className="size-full object-contain" />
                        ) : (
                          <Box size={17} />
                        )}
                      </span>
                      <div>
                        <p className="font-bold text-navy">{prod.name}</p>
                        <p className="text-[11px] text-meta">{prod.code}</p>
                      </div>
                    </div>
                  </td>
                  <td className="py-3 text-meta">{prod.category_name}</td>
                  <td className="py-3 text-meta">{prod.unit_label || prod.unit}</td>
                  <td className="py-3 font-bold text-navy">{formatRupiah(prod.retail_price)}</td>
                  <td className="py-3">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-navy">{prod.stock}</span>
                      {prod.stock === 0 ? (
                        <span className="rounded-full bg-bad-tint px-2 py-0.5 text-[11px] font-bold text-bad">
                          Habis
                        </span>
                      ) : prod.stock <= prod.low_stock_threshold ? (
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

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-xs text-meta">
        <span>
          {data.total === 0
            ? "Menampilkan 0 produk"
            : `Menampilkan ${startIdx + 1}–${Math.min(startIdx + PAGE_SIZE, data.total)} dari ${data.total} produk`}
        </span>

        {totalPages > 1 && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Sebelumnya
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="btn-secondary h-9 px-4 text-xs font-bold text-navy"
            >
              Berikutnya
            </button>
          </div>
        )}
      </div>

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
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-cream text-meta">
                  {editingProduct.image_url ? (
                    <img src={editingProduct.image_url} alt="" className="size-full object-contain" />
                  ) : (
                    <Box size={24} />
                  )}
                </div>
                <div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 font-bold text-navy hover:underline">
                    <Upload size={14} />
                    <span>{imageFile ? imageFile.name : "Ganti foto"}</span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                  <p className="mt-1 text-[11px] text-meta">JPG, PNG, atau WebP, maks. 2 MB</p>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">Kode produk</label>
                <input
                  type="text"
                  required
                  value={editingProduct.code}
                  onChange={(e) => setEditingProduct({ ...editingProduct, code: e.target.value })}
                  placeholder="Contoh: SEMB027"
                  className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">Nama produk</label>
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) => setEditingProduct({ ...editingProduct, name: e.target.value })}
                  placeholder="Contoh: Indomie Ayam Bawang"
                  className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">Kategori</label>
                <select
                  required
                  value={editingProduct.category_id}
                  onChange={(e) => setEditingProduct({ ...editingProduct, category_id: e.target.value })}
                  className="h-10 w-full rounded-field border border-line bg-white px-3.5 text-sm focus:outline-2 focus:outline-navy"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={String(c.id)}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">Satuan</label>
                  <select
                    value={editingProduct.unit}
                    onChange={(e) => setEditingProduct({ ...editingProduct, unit: e.target.value })}
                    className="h-10 w-full rounded-field border border-line bg-white px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">Harga eceran</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.retail_price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, retail_price: e.target.value })}
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">Stok tersedia</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.stock}
                    onChange={(e) => setEditingProduct({ ...editingProduct, stock: e.target.value })}
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                  {editingProduct.reserved_qty > 0 && (
                    <p className="mt-1 text-xs text-meta">
                      {editingProduct.reserved_qty} lagi ditahan pesanan yang belum dikirim. Isi di rak = stok tersedia +{" "}
                      {editingProduct.reserved_qty}.
                    </p>
                  )}
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-bold text-navy">Harga warung</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={editingProduct.wholesale_price}
                    onChange={(e) => setEditingProduct({ ...editingProduct, wholesale_price: e.target.value })}
                    className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-bold text-navy">Batas stok menipis</label>
                <input
                  type="number"
                  min={0}
                  required
                  value={editingProduct.low_stock_threshold}
                  onChange={(e) =>
                    setEditingProduct({ ...editingProduct, low_stock_threshold: e.target.value })
                  }
                  className="h-10 w-full rounded-field border border-line px-3.5 text-sm focus:outline-2 focus:outline-navy"
                />
              </div>
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-line px-6 py-4">
              {!editingProduct.isNew ? (
                <button
                  type="button"
                  disabled={saving}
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
                  disabled={saving}
                  className="btn-primary h-10 px-5 text-xs font-bold"
                >
                  {saving ? "Menyimpan…" : "Simpan perubahan"}
                </button>
              </div>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
