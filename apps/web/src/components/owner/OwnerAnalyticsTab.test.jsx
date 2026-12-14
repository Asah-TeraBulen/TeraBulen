// @vitest-environment jsdom
import { afterEach, expect, test } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import vercel from "../../../vercel.json";
import OwnerAnalyticsTab from "./OwnerAnalyticsTab.jsx";

afterEach(cleanup);

test("iframe memakai URL embed dan atribut aman", () => {
  render(<OwnerAnalyticsTab />);
  const frame = screen.getByTitle("Analitik penjualan dari tim data");
  expect(frame.getAttribute("src")).toBe("https://terabulen-dashboard.streamlit.app/?embed=true");
  expect(frame.getAttribute("sandbox")).toBe("allow-scripts allow-same-origin allow-forms allow-popups allow-downloads");
  expect(frame.getAttribute("referrerpolicy")).toBe("no-referrer");
  expect(frame.className).not.toMatch(/\bhidden\b/);
  expect(screen.getByRole("heading", { level: 1, name: "Analitik" })).toBeTruthy();
});

test("tautan layar penuh tampil di semua ukuran", () => {
  render(<OwnerAnalyticsTab />);
  const link = screen.getByRole("link", { name: /Buka layar penuh/ });
  expect(link.getAttribute("href")).toBe("https://terabulen-dashboard.streamlit.app");
  expect(link.getAttribute("target")).toBe("_blank");
  expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  expect(link.className).not.toMatch(/\bhidden\b/);
});

test("CSP Vercel mengizinkan iframe Streamlit saja", () => {
  const csp = vercel.headers[0].headers.find((h) => h.key === "Content-Security-Policy").value;
  expect(csp).toContain("frame-src https://terabulen-dashboard.streamlit.app;");
  expect(csp).not.toContain("*.streamlit.app");
  expect(csp).toContain("frame-ancestors 'none'");
});
