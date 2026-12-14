// @vitest-environment jsdom
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { api } from "../../lib/api.js";
import { MemoryRouter } from "react-router";
import { ToastProvider } from "../ui.jsx";
import OwnerProductsTab from "./OwnerProductsTab.jsx";

vi.mock("../../lib/api.js", async (orig) => ({
  ...(await orig()),
  api: vi.fn(),
}));

const GULA = {
  id: 7,
  code: "G1",
  name: "Gula",
  category_id: 1,
  category_name: "Sembako",
  unit: "PCS",
  retail_price: 15000,
  wholesale_price: 14000,
  stock: 10,
  low_stock_threshold: 3,
  image_url: null,
};

beforeEach(() => {
  api.mockReset().mockImplementation(async (path) => {
    if (path === "/categories") return [{ id: 1, name: "Sembako" }];
    if (path.startsWith("/admin/products?")) return { items: [GULA], total: 1 };
    return GULA;
  });
});
afterEach(cleanup);

const show = () =>
  render(
    <MemoryRouter>
      <ToastProvider>
        <OwnerProductsTab />
      </ToastProvider>
    </MemoryRouter>,
  );
const patchBody = () => api.mock.calls.find(([path, opts]) => path === "/admin/products/7" && opts?.method === "PATCH")?.[1].body;

// Stok bisa berubah karena checkout selama form terbuka, jadi stok lama tidak boleh ikut terkirim.
test("ubah harga saja → stok tidak dikirim", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.change(screen.getByDisplayValue("15000"), {
    target: { value: "16000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Simpan perubahan" }));
  await waitFor(() => expect(patchBody()).toBeTruthy());
  expect(patchBody()).toMatchObject({ retail_price: 16000 });
  expect(patchBody()).not.toHaveProperty("stock");
});

test("stok diubah pemilik → stok dan expected_stock dikirim; konflik STOCK_CHANGED memicu toast dan reload", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.change(screen.getByDisplayValue("10"), { target: { value: "25" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan perubahan" }));
  await waitFor(() => expect(patchBody()).toMatchObject({ stock: 25, expected_stock: 10 }));
  await waitFor(() => expect(screen.queryByRole("button", { name: "Simpan perubahan" })).toBeNull());

  const { ApiError } = await import("../../lib/api.js");
  api.mockImplementation(async (path, opts) => {
    if (path === "/categories") return [{ id: 1, name: "Sembako" }];
    if (path.startsWith("/admin/products?")) return { items: [{ ...GULA, stock: 6 }], total: 1 };
    if (opts?.method === "PATCH") throw new ApiError(409, { code: "STOCK_CHANGED", message: "Stok berubah karena ada pesanan baru." });
    return GULA;
  });
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.change(screen.getByDisplayValue("10"), { target: { value: "30" } });
  fireEvent.click(screen.getByRole("button", { name: "Simpan perubahan" }));
  expect(await screen.findByText("Stok berubah karena ada pesanan baru.")).toBeTruthy();
  await waitFor(() => expect(api.mock.calls.some(([p]) => p.startsWith("/admin/products?"))).toBe(true));
});

test("harga warung di atas harga eceran → tidak bisa disimpan", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.change(screen.getByDisplayValue("14000"), {
    target: { value: "20000" },
  });
  expect(screen.getByRole("alert").textContent).toMatch(/tidak boleh lebih tinggi/);
  expect(screen.getByRole("button", { name: "Simpan perubahan" }).disabled).toBe(true);
});

test("sembunyikan produk minta konfirmasi dulu", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.click(screen.getByRole("button", { name: "Sembunyikan produk" }));
  expect(api.mock.calls.some(([, o]) => o?.method === "DELETE")).toBe(false);
  fireEvent.click(screen.getByRole("button", { name: "Sembunyikan produk" }));
  await waitFor(() => expect(api.mock.calls.some(([p, o]) => p === "/admin/products/7" && o?.method === "DELETE")).toBe(true));
});

test('ada barang ditahan pesanan → label "Stok tersedia" dan keterangan jumlah ditahan', async () => {
  api.mockImplementation(async (path) => {
    if (path === "/categories") return [{ id: 1, name: "Sembako" }];
    if (path.startsWith("/admin/products?")) return { items: [{ ...GULA, reserved_qty: 3 }], total: 1 };
    return GULA;
  });
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  expect(screen.getByText("Stok tersedia")).toBeTruthy();
  expect(screen.getByText("3 sudah dipesan dan belum dikirim. Jumlah di rak seharusnya 13.")).toBeTruthy();
});

test("isian berubah lalu Batal → minta konfirmasi buang perubahan", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  fireEvent.change(screen.getByDisplayValue("15000"), {
    target: { value: "16000" },
  });
  fireEvent.click(screen.getByRole("button", { name: "Batal" }));
  expect(screen.getByText("Buang perubahan?")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "Lanjutkan mengisi" }));
  expect(screen.getByDisplayValue("16000")).toBeTruthy();
});

test("tidak ada barang ditahan → tanpa keterangan", async () => {
  show();
  fireEvent.click((await screen.findAllByRole("button", { name: /Ubah Gula/ }))[0]);
  expect(screen.queryByText(/sudah dipesan/)).toBeNull();
});
