import { useEffect, useState } from "react";
import { useSearchParams } from "react-router";

export const STATUS_LABELS = {
  awaiting_payment: "Menunggu bayar",
  awaiting_verification: "Perlu diverifikasi",
  payment_rejected: "Ditolak",
  processing: "Disiapkan",
  out_for_delivery: "Diantar",
  ready_for_pickup: "Siap diambil",
  completed: "Selesai",
  expired: "Kedaluwarsa",
  cancelled: "Dibatalkan",
};

export const UNIT_LABELS = { PCS: "pcs", BKS: "bungkus", RCG: "renceng" };

export const FULFILLMENT_LABELS = {
  delivery: "Antar ke alamat",
  pickup: "Ambil di toko",
};

export function useDebounced(value, ms = 300) {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), ms);
    return () => clearTimeout(t);
  }, [value, ms]);
  return debounced;
}

// Filter, pencarian, dan halaman daftar disimpan di URL, jadi muat ulang dan tombol kembali tidak mengosongkannya.
// Nilai yang sama dengan bawaan tidak ditulis; setiap perubahan filter kembali ke halaman 1.
export function useListParams(defaults) {
  const [params, setParams] = useSearchParams();
  const all = { hal: "1", ...defaults };
  const values = Object.fromEntries(Object.entries(all).map(([k, d]) => [k, params.get(k) ?? d]));
  function update(patch) {
    setParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        for (const [k, v] of Object.entries({ hal: "1", ...patch })) {
          if (v == null || v === "" || String(v) === String(all[k])) next.delete(k);
          else next.set(k, String(v));
        }
        return next;
      },
      { replace: true },
    );
  }
  return [values, update];
}

// Kolom cari: ketikan langsung tampil, URL dan permintaan ke server menunggu jeda mengetik.
export function useSearchParam(value, update) {
  const [search, setSearch] = useState(value);
  const debounced = useDebounced(search.trim());
  useEffect(() => {
    if (debounced !== value) update({ q: debounced });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return [search, setSearch];
}

// Di HP dialog tampil sebagai bottom sheet; di desktop di tengah layar.
export const SHEET =
  "mx-0 mt-auto mb-0 max-h-[92dvh] w-full max-w-none rounded-t-hero lg:m-auto lg:max-h-[calc(100dvh-2rem)] lg:w-[calc(100%-2rem)] lg:rounded-card";

export const FIELD =
  "h-11 w-full rounded-field border border-line bg-white px-3.5 text-base text-navy focus:outline-2 focus:outline-navy lg:h-9 lg:text-body-d";

// Pesan API (4xx) sudah berbahasa Indonesia dari server; selain itu pakai pesan umum dengan langkah berikutnya.
export function actionError(err) {
  if (err?.status >= 400 && err.status < 500 && err.message) return err.message;
  if (err?.status === 0) return err.message;
  return "Aksi gagal. Periksa koneksi, lalu coba lagi.";
}

// Nomor bisa tersimpan sebagai 08…, 62… atau +62…; wa.me butuh 62… tanpa simbol.
export function waLink(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  return `https://wa.me/${digits.startsWith("0") ? `62${digits.slice(1)}` : digits}`;
}
