import { expect, test } from "vitest";
import { ApiError } from "../../lib/api.js";
import { actionError, waLink } from "./shared.jsx";

test("waLink menormalkan 08…, 62… dan +62…", () => {
  expect(waLink("081234567890")).toBe("https://wa.me/6281234567890");
  expect(waLink("6281234567890")).toBe("https://wa.me/6281234567890");
  expect(waLink("+62 812-3456-7890")).toBe("https://wa.me/6281234567890");
});

test("actionError: pesan 4xx dari server dipakai, 5xx diganti pesan umum", () => {
  expect(
    actionError(
      new ApiError(409, {
        code: "CONFLICT",
        message: "Pesanan sudah diverifikasi.",
      }),
    ),
  ).toBe("Pesanan sudah diverifikasi.");
  expect(actionError(new ApiError(500, { code: "INTERNAL", message: "Internal error" }))).toBe(
    "Aksi gagal. Periksa koneksi, lalu coba lagi.",
  );
});
