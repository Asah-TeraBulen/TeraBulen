import { ExternalLink } from "lucide-react";

// Dasbor analitik tim DS (Streamlit). Origin yang sama harus ada di frame-src CSP apps/web/vercel.json.
export const ANALYTICS_URL = "https://terabulen-dashboard.streamlit.app";

export default function OwnerAnalyticsTab() {
  return (
    <>
      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 tabIndex={-1} className="text-heading font-bold text-navy focus:outline-none lg:text-2xl">
            Analitik
          </h1>
          <p className="mt-0.5 text-meta lg:text-meta-d">
            Grafik penjualan dari tim data. Saat pertama dibuka, grafik dapat memerlukan 10–30 detik untuk tampil.
          </p>
        </div>
        <a
          href={ANALYTICS_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-secondary shrink-0 self-start"
        >
          Buka layar penuh
          <ExternalLink size={16} aria-hidden />
        </a>
      </div>
      <p className="mb-3 text-meta lg:hidden">Grafik dan tabel lebih mudah dibaca di layar penuh.</p>
      <iframe
        src={`${ANALYTICS_URL}/?embed=true`}
        title="Analitik penjualan dari tim data"
        sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
        referrerPolicy="no-referrer"
        loading="lazy"
        className="card h-[70vh] w-full lg:h-[80vh]"
      />
    </>
  );
}
