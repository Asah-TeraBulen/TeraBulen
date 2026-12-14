import { useCallback, useEffect, useRef, useState } from "react";
import { Box, ChevronRight, Plus, Upload } from "lucide-react";
import { api } from "../../lib/api.js";
import { formatRupiah } from "../../lib/format.js";
import { Badge, useToast } from "../ui.jsx";
import {
  actionError,
  CloseButton,
  Dialog,
  FIELD,
  FormRow,
  LoadError,
  Pager,
  SearchInput,
  Segmented,
  SHEET,
  UNIT_LABELS,
  useListParams,
  useSearchParam,
} from "./shared.jsx";

const PAGE_SIZE = 10;

const VISIBILITY = [
  { id: "active", label: "Di katalog" },
  { id: "hidden", label: "Disembunyikan" },
  { id: "all", label: "Semua" },
];

function StockState({ prod }) {
  if (prod.stock === 0) return <Badge tone="bad">Habis</Badge>;
  if (prod.stock <= prod.low_stock_threshold) return <Badge tone="warn">Menipis</Badge>;
  return null;
}

function Thumb({ url, size = "size-11" }) {
  return (
    <span className={`flex ${size} shrink-0 items-center justify-center overflow-hidden rounded-xl bg-cream text-meta`}>
      {url ? <img src={url} alt="" className="size-full object-contain" /> : <Box size={17} aria-hidden />}
    </span>
  );
}

function toForm(product) {
  return {
    id: product.id,
    code: product.code,
    name: product.name,
    ipos_name: product.ipos_name ?? "",
    category_id: String(product.category_id),
    unit: product.unit,
    retail_price: product.retail_price,
    wholesale_price: product.wholesale_price,
    stock: product.stock,
    loadedStock: product.stock,
    reserved_qty: product.reserved_qty,
    low_stock_threshold: product.low_stock_threshold,
    is_active: product.is_active ?? true,
    image_url: product.image_url,
    loadedRetail: product.retail_price,
    loadedWholesale: product.wholesale_price,
    isNew: false,
  };
}

// Field yang dibandingkan untuk tahu apakah ada perubahan yang belum disimpan.
const FORM_KEYS = [
  "code",
  "name",
  "ipos_name",
  "category_id",
  "unit",
  "retail_price",
  "wholesale_price",
  "stock",
  "low_stock_threshold",
  "is_active",
];
const snapshot = (form) => JSON.stringify(FORM_KEYS.map((k) => String(form[k])));

function StockText({ prod }) {
  return (
    <>
      <span className="font-bold tabular-nums">{prod.stock}</span>
      {prod.reserved_qty > 0 && <span className="text-meta"> (+{prod.reserved_qty} dipesan)</span>}
    </>
  );
}

export default function OwnerProductsTab({ onChanged, initialProduct = null, onInitialProductOpened }) {
  const toast = useToast();
  const [data, setData] = useState({ items: [], total: 0 });
  const [categories, setCategories] = useState([]);
  const [params, update] = useListParams({
    q: "",
    tampil: "active",
    kategori: "",
    menipis: "",
  });
  const [search, setSearch] = useSearchParam(params.q, update);
  const query = params.q;
  const selectedCat = params.kategori;
  const visibility = VISIBILITY.some((v) => v.id === params.tampil) ? params.tampil : "active";
  const onlyLow = params.menipis === "1";
  const page = Math.max(1, Number(params.hal) || 1);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);

  const [editingProduct, setEditingProduct] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const startRef = useRef("");
  const [imageFile, setImageFile] = useState(null);

  useEffect(() => {
    api("/categories")
      .then(setCategories)
      .catch(() => {});
  }, []);

  // "Ubah stok" dari dasbor membuka panel produk itu langsung.
  useEffect(() => {
    if (!initialProduct) return;
    setImageFile(null);
    const form = toForm(initialProduct);
    startRef.current = snapshot(form);
    setEditingProduct({ ...form, focusStock: true });
    onInitialProductOpened?.();
  }, [initialProduct, onInitialProductOpened]);

  // "Ubah stok": langsung ke field stok, bukan ke field pertama di panel.
  const stockRef = useRef(null);
  const focusStock = editingProduct?.focusStock;
  useEffect(() => {
    if (!focusStock) return;
    const id = requestAnimationFrame(() => {
      const input = stockRef.current;
      const area = input?.closest("[data-scroll-area]");
      input?.focus({ preventScroll: true });
      // Gulir hanya isi panel; scrollIntoView ikut menggeser <dialog> dan menyembunyikan judul panel.
      if (area)
        area.scrollTop =
          input.getBoundingClientRect().top - area.getBoundingClientRect().top + area.scrollTop - area.clientHeight / 3;
    });
    return () => cancelAnimationFrame(id);
  }, [focusStock]);

  const load = useCallback(async () => {
    setLoading(true);
    setFailed(false);
    try {
      const qs = new URLSearchParams({
        active: visibility,
        page: String(page),
        limit: String(PAGE_SIZE),
      });
      if (query) qs.set("q", query);
      if (selectedCat) qs.set("category", selectedCat);
      if (onlyLow) qs.set("low_stock", "true");
      setData(await api(`/admin/products?${qs}`));
    } catch {
      setFailed(true);
    }
    setLoading(false);
  }, [page, query, selectedCat, onlyLow, visibility]);

  useEffect(() => {
    load();
  }, [load]);

  function openEditPanel(product = null) {
    setImageFile(null);
    const form = product
      ? toForm(product)
      : {
          code: "",
          name: "",
          ipos_name: "",
          category_id: String(categories[0]?.id ?? ""),
          unit: "PCS",
          retail_price: "",
          wholesale_price: "",
          stock: "",
          low_stock_threshold: 10,
          is_active: true,
          isNew: true,
        };
    startRef.current = snapshot(form);
    setEditingProduct(form);
  }

  // Esc, ketukan di luar panel, atau Batal tidak langsung membuang isian yang belum disimpan.
  function requestClose() {
    if (imageFile || snapshot(editingProduct) !== startRef.current) setConfirmDiscard(true);
    else setEditingProduct(null);
  }

  const set = (patch) => setEditingProduct((p) => ({ ...p, ...patch }));
  const priceError =
    editingProduct &&
    editingProduct.retail_price !== "" &&
    editingProduct.wholesale_price !== "" &&
    Number(editingProduct.wholesale_price) > Number(editingProduct.retail_price)
      ? "Harga warung tidak boleh lebih tinggi dari harga eceran."
      : null;

  // Salah ketik satu nol langsung tampil di katalog; beri peringatan (tidak memblokir) kalau harga berubah ≥ 5×.
  function priceNote(value, loaded) {
    if (value === "" || Number.isNaN(Number(value))) return null;
    const shown = `${formatRupiah(Number(value))} / ${UNIT_LABELS[editingProduct.unit]}`;
    const ratio = loaded ? Number(value) / loaded : 1;
    if (loaded && (ratio >= 5 || ratio <= 0.2)) {
      return {
        text: `${shown}. Sebelumnya ${formatRupiah(loaded)}; periksa jumlah nol.`,
        warn: true,
      };
    }
    return { text: shown, warn: false };
  }

  async function handleSaveProduct(e) {
    e.preventDefault();
    if (priceError) return;
    setSaving(true);
    try {
      const body = {
        code: editingProduct.code.trim(),
        name: editingProduct.name.trim(),
        ipos_name: editingProduct.ipos_name.trim() || null,
        category_id: Number(editingProduct.category_id),
        unit: editingProduct.unit,
        retail_price: Number(editingProduct.retail_price),
        wholesale_price: Number(editingProduct.wholesale_price),
        stock: Number(editingProduct.stock),
        low_stock_threshold: Number(editingProduct.low_stock_threshold),
        is_active: editingProduct.is_active,
      };
      // Checkout mengubah stok selama form terbuka; stok lama yang tidak diubah pemilik tidak boleh menimpanya.
      if (!editingProduct.isNew) {
        if (body.stock === editingProduct.loadedStock) delete body.stock;
        else body.expected_stock = editingProduct.loadedStock;
      }
      const saved = editingProduct.isNew
        ? await api("/admin/products", { method: "POST", body })
        : await api(`/admin/products/${editingProduct.id}`, {
            method: "PATCH",
            body,
          });

      if (imageFile) {
        const form = new FormData();
        form.append("image", imageFile);
        await api(`/admin/products/${saved.id}/image`, {
          method: "POST",
          body: form,
        });
      }
      setEditingProduct(null);
      toast?.("Perubahan produk disimpan.");
      load();
      onChanged?.();
    } catch (err) {
      toast?.(actionError(err), { error: true });
      if (err?.code === "STOCK_CHANGED") load();
    } finally {
      setSaving(false);
    }
  }

  async function handleDeleteProduct() {
    setSaving(true);
    try {
      await api(`/admin/products/${editingProduct.id}`, { method: "DELETE" });
      setConfirmDelete(false);
      setEditingProduct(null);
      toast?.("Produk disembunyikan dari katalog. Lihat di filter Disembunyikan.");
      load();
      onChanged?.();
    } catch (err) {
      toast?.(actionError(err), { error: true });
    } finally {
      setSaving(false);
    }
  }

  const filtered = query || selectedCat || onlyLow;
  let empty = "Belum ada produk. Tambahkan produk pertama dengan tombol Tambah produk.";
  if (filtered) empty = "Tidak ada produk yang cocok dengan pencarian atau filter ini.";
  else if (visibility === "hidden") empty = "Tidak ada produk yang disembunyikan.";

  const reserved = editingProduct?.reserved_qty ?? 0;
  const shelf = Number(editingProduct?.stock || 0) + reserved;

  return (
    <div>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
            Produk
          </h1>
          <p className="mt-0.5 text-meta lg:text-meta-d">
            {data.total} produk{" "}
            {visibility === "active" ? "tampil di katalog" : visibility === "hidden" ? "disembunyikan" : "terdaftar"}
          </p>
        </div>

        <button type="button" onClick={() => openEditPanel(null)} className="btn-primary">
          <Plus size={16} aria-hidden />
          <span className="lg:hidden">Tambah</span>
          <span className="hidden lg:inline">Tambah produk</span>
        </button>
      </div>

      <div className="mb-5 space-y-3">
        <Segmented label="Tampilan produk" options={VISIBILITY} value={visibility} onChange={(id) => update({ tampil: id })} />
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <SearchInput label="Cari nama atau kode produk" value={search} onChange={setSearch} className="w-full sm:w-64" />
          <div className="flex items-center justify-between gap-3 sm:flex-1">
            <select
              aria-label="Kategori"
              value={selectedCat}
              onChange={(e) => update({ kategori: e.target.value })}
              className="h-11 min-w-0 flex-1 rounded-full border border-line bg-white px-4 text-base font-bold text-navy focus:outline-2 focus:outline-navy sm:flex-none lg:h-9 lg:text-body-d"
            >
              <option value="">Semua kategori</option>
              {categories.map((c) => (
                <option key={c.id} value={String(c.id)}>
                  {c.name}
                </option>
              ))}
            </select>

            <label className="flex min-h-11 shrink-0 cursor-pointer items-center gap-2.5 font-bold whitespace-nowrap text-navy lg:min-h-6">
              <span>Stok menipis</span>
              <input
                type="checkbox"
                role="switch"
                checked={onlyLow}
                onChange={(e) => update({ menipis: e.target.checked ? "1" : "" })}
                className="peer sr-only"
              />
              <span
                aria-hidden
                className="relative h-6 w-11 shrink-0 rounded-full bg-muted transition-colors peer-checked:bg-navy peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
              />
            </label>
          </div>
        </div>
      </div>

      <div
        aria-busy={loading}
        className={`card p-4 transition-opacity lg:p-5 ${loading && data.items.length ? "opacity-60" : ""}`}
      >
        {failed ? (
          <LoadError text="Daftar produk gagal dimuat. Periksa koneksi, lalu coba lagi." onRetry={load} />
        ) : loading && data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">Memuat produk…</p>
        ) : data.items.length === 0 ? (
          <p className="py-8 text-center text-meta">{empty}</p>
        ) : (
          <>
            <ul className="divide-y divide-line lg:hidden">
              {data.items.map((prod) => (
                <li key={prod.id}>
                  <button
                    type="button"
                    onClick={() => openEditPanel(prod)}
                    aria-label={`Ubah ${prod.name}`}
                    className="flex w-full items-center gap-3 py-3 text-left"
                  >
                    <Thumb url={prod.image_url} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-navy">{prod.name}</p>
                      <p className="truncate text-meta">
                        {prod.code}
                        {prod.ipos_name && ` · ${prod.ipos_name}`}
                      </p>
                      <p className="text-navy tabular-nums">
                        {formatRupiah(prod.retail_price)} · warung {formatRupiah(prod.wholesale_price)} /{" "}
                        {prod.unit_label || UNIT_LABELS[prod.unit]}
                      </p>
                      <p className="flex flex-wrap items-center gap-2 text-navy">
                        <span>
                          Stok <StockText prod={prod} />
                        </span>
                        <StockState prod={prod} />
                        {!prod.is_active && <Badge tone="active">Disembunyikan</Badge>}
                      </p>
                    </div>
                    <ChevronRight size={18} aria-hidden className="shrink-0 text-meta" />
                  </button>
                </li>
              ))}
            </ul>

            <table className="hidden w-full text-left lg:table">
              <thead>
                <tr className="border-b border-line text-meta-d text-meta">
                  <th className="pb-3 font-medium">Produk</th>
                  <th className="pb-3 font-medium">Kategori</th>
                  <th className="pb-3 font-medium">Satuan</th>
                  <th className="pb-3 font-medium">Harga eceran</th>
                  <th className="pb-3 font-medium">Harga warung</th>
                  <th className="pb-3 font-medium">Stok</th>
                  <th className="pb-3 text-right font-medium">
                    <span className="sr-only">Aksi</span>
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {data.items.map((prod) => (
                  <tr key={prod.id} onClick={() => openEditPanel(prod)} className="cursor-pointer hover:bg-rose-tint/40">
                    <td className="py-3">
                      <div className="flex items-center gap-3">
                        <Thumb url={prod.image_url} size="size-9" />
                        <div>
                          <p className="font-bold text-navy">{prod.name}</p>
                          <p className="text-meta-d text-meta">
                            {prod.code}
                            {!prod.is_active && " · Disembunyikan"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 text-meta">{prod.category_name}</td>
                    <td className="py-3 text-meta">{prod.unit_label || UNIT_LABELS[prod.unit]}</td>
                    <td className="py-3 font-bold text-navy tabular-nums">{formatRupiah(prod.retail_price)}</td>
                    <td className="py-3 font-bold text-navy tabular-nums">{formatRupiah(prod.wholesale_price)}</td>
                    <td className="py-3">
                      <div className="flex items-center gap-2">
                        <span className="text-navy">
                          <StockText prod={prod} />
                        </span>
                        <StockState prod={prod} />
                      </div>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEditPanel(prod);
                        }}
                        aria-label={`Ubah ${prod.name}`}
                        className="min-h-6 font-bold text-navy underline underline-offset-4"
                      >
                        Ubah
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
      </div>

      <Pager page={page} total={data.total} pageSize={PAGE_SIZE} noun="produk" onPage={(n) => update({ hal: n })} />

      <Dialog
        open={!!editingProduct && !confirmDelete && !confirmDiscard}
        onClose={requestClose}
        label={editingProduct?.isNew ? "Tambah produk" : "Ubah produk"}
        className="mx-0 mt-auto mb-0 h-[92dvh] max-h-none w-full max-w-none overflow-hidden rounded-t-hero lg:mt-0 lg:mr-0 lg:ml-auto lg:h-dvh lg:max-w-[480px] lg:rounded-none lg:backdrop:bg-transparent"
      >
        {editingProduct && (
          <form onSubmit={handleSaveProduct} className="flex h-full flex-col">
            <div className="flex items-center justify-between border-b border-line px-6 py-3">
              <h2 className="text-title font-bold text-navy">{editingProduct.isNew ? "Tambah produk" : "Ubah produk"}</h2>
              <CloseButton onClick={requestClose} />
            </div>

            <div data-scroll-area className="flex-1 space-y-4 overflow-y-auto px-6 py-5">
              <div className="flex items-center gap-4">
                <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-photo bg-cream text-meta">
                  {editingProduct.image_url ? (
                    <img src={editingProduct.image_url} alt="" className="size-full object-contain" />
                  ) : (
                    <Box size={24} aria-hidden />
                  )}
                </div>
                <div>
                  <label className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 font-bold text-navy hover:underline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-navy lg:min-h-6">
                    <Upload size={14} aria-hidden />
                    <span>{imageFile ? imageFile.name : "Ganti foto"}</span>
                    <input
                      type="file"
                      accept="image/png, image/jpeg, image/webp"
                      onChange={(e) => setImageFile(e.target.files?.[0] || null)}
                      className="sr-only"
                    />
                  </label>
                  <p className="text-meta lg:text-meta-d">JPG, PNG, atau WebP, maks. 2 MB</p>
                </div>
              </div>

              <FormRow label="Kode IPOS">
                <input
                  type="text"
                  required
                  value={editingProduct.code}
                  onChange={(e) => set({ code: e.target.value })}
                  placeholder="Contoh: SEMB027"
                  className={FIELD}
                />
              </FormRow>

              <FormRow label="Nama tampil" hint="Nama yang dilihat pembeli di katalog.">
                <input
                  type="text"
                  required
                  value={editingProduct.name}
                  onChange={(e) => set({ name: e.target.value })}
                  placeholder="Contoh: Indomie Ayam Bawang"
                  className={FIELD}
                />
              </FormRow>

              <FormRow label="Nama di kasir" hint="Nama di IPOS, untuk mencocokkan dengan kasir. Kosongkan bila sama.">
                <input
                  type="text"
                  value={editingProduct.ipos_name}
                  onChange={(e) => set({ ipos_name: e.target.value })}
                  placeholder="Contoh: INDOMIE AB"
                  className={FIELD}
                />
              </FormRow>

              <div className="grid grid-cols-2 gap-3">
                <FormRow label="Kategori">
                  <select
                    required
                    value={editingProduct.category_id}
                    onChange={(e) => set({ category_id: e.target.value })}
                    className={FIELD}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </FormRow>
                <FormRow label="Satuan">
                  <select value={editingProduct.unit} onChange={(e) => set({ unit: e.target.value })} className={FIELD}>
                    {Object.entries(UNIT_LABELS).map(([code, label]) => (
                      <option key={code} value={code}>
                        {label}
                      </option>
                    ))}
                  </select>
                </FormRow>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {[
                  ["Harga eceran", "retail_price", editingProduct.loadedRetail],
                  ["Harga warung", "wholesale_price", editingProduct.loadedWholesale],
                ].map(([label, key, loaded]) => {
                  const note = priceNote(editingProduct[key], loaded);
                  const invalid = key === "wholesale_price" && priceError;
                  return (
                    <FormRow key={key} label={label} hint={note?.text} error={note?.warn ? note.text : null}>
                      <span className="relative block">
                        <span aria-hidden className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-meta">
                          Rp
                        </span>
                        <input
                          type="number"
                          inputMode="numeric"
                          min={0}
                          required
                          aria-invalid={invalid ? "true" : undefined}
                          value={editingProduct[key]}
                          onChange={(e) => set({ [key]: e.target.value })}
                          className={`${FIELD} pl-10 ${invalid ? "border-bad" : ""}`}
                        />
                      </span>
                    </FormRow>
                  );
                })}
              </div>
              {priceError && (
                <p role="alert" className="-mt-2 text-bad">
                  {priceError}
                </p>
              )}

              <div className="grid grid-cols-2 gap-3">
                <FormRow label="Stok tersedia">
                  <input
                    ref={stockRef}
                    type="number"
                    inputMode="numeric"
                    min={0}
                    required
                    value={editingProduct.stock}
                    onChange={(e) => set({ stock: e.target.value })}
                    className={FIELD}
                  />
                </FormRow>
                <FormRow label="Batas stok menipis">
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    required
                    value={editingProduct.low_stock_threshold}
                    onChange={(e) => set({ low_stock_threshold: e.target.value })}
                    className={FIELD}
                  />
                </FormRow>
              </div>
              {reserved > 0 && (
                <p className="-mt-2 text-meta lg:text-meta-d">
                  {reserved} sudah dipesan dan belum dikirim. Jumlah di rak seharusnya {shelf}.
                </p>
              )}

              <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-field border border-line px-4 py-2">
                <span>
                  <span className="block font-bold text-navy">Tampilkan di katalog</span>
                  <span className="block text-meta lg:text-meta-d">
                    Kalau dimatikan, pembeli dan chatbot tidak melihat produk ini.
                  </span>
                </span>
                <input
                  type="checkbox"
                  role="switch"
                  checked={editingProduct.is_active}
                  onChange={(e) => set({ is_active: e.target.checked })}
                  className="peer sr-only"
                />
                <span
                  aria-hidden
                  className="relative h-6 w-11 shrink-0 rounded-full bg-muted transition-colors peer-checked:bg-navy peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-navy after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-transform peer-checked:after:translate-x-5"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2 border-t border-line px-6 py-4 sm:flex sm:items-center">
              <button type="submit" disabled={saving || !!priceError} className="btn-primary col-span-2 sm:order-last">
                {saving ? "Menyimpan…" : "Simpan perubahan"}
              </button>
              {!editingProduct.isNew && editingProduct.is_active && (
                <button type="button" disabled={saving} onClick={() => setConfirmDelete(true)} className="btn-danger font-bold">
                  Sembunyikan produk
                </button>
              )}
              <button
                type="button"
                onClick={requestClose}
                className={`btn-secondary sm:ml-auto ${!editingProduct.isNew && editingProduct.is_active ? "" : "col-span-2"}`}
              >
                Batal
              </button>
            </div>
          </form>
        )}
      </Dialog>

      <Dialog
        open={confirmDiscard}
        onClose={() => setConfirmDiscard(false)}
        label="Buang perubahan"
        className={`${SHEET} lg:max-w-[460px]`}
      >
        <div className="p-6">
          <h2 className="text-heading font-bold text-navy">Buang perubahan?</h2>
          <p className="mt-1 text-meta lg:text-meta-d">
            Isian di form {editingProduct?.isNew ? "produk baru" : editingProduct?.name} belum disimpan.
          </p>
          <div className="mt-6 grid gap-2 sm:flex sm:items-center sm:justify-end">
            <button type="button" onClick={() => setConfirmDiscard(false)} className="btn-primary sm:order-last">
              Lanjutkan mengisi
            </button>
            <button
              type="button"
              onClick={() => {
                setConfirmDiscard(false);
                setEditingProduct(null);
              }}
              className="btn-danger font-bold"
            >
              Buang perubahan
            </button>
          </div>
        </div>
      </Dialog>

      <Dialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        label="Sembunyikan produk"
        className={`${SHEET} lg:max-w-[460px]`}
      >
        <div className="p-6">
          <h2 className="text-heading font-bold text-navy">Sembunyikan {editingProduct?.name}?</h2>
          <p className="mt-1 text-meta lg:text-meta-d">
            Produk hilang dari katalog pembeli dan chatbot. Anda bisa menampilkannya lagi dari filter Disembunyikan.
          </p>
          <div className="mt-6 flex items-center justify-end gap-2">
            <button type="button" onClick={() => setConfirmDelete(false)} className="btn-secondary">
              Batal
            </button>
            <button type="button" disabled={saving} onClick={handleDeleteProduct} className="btn-danger font-bold">
              Sembunyikan produk
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
