import { useState } from "react";
import { MessageCircle, Plus, Send, Sparkles, X } from "lucide-react";
import { PRODUCTS } from "../lib/mockData.js";
import { addToCart } from "../lib/cart.js";
import { formatRupiah } from "../lib/format.js";
import { useToast } from "./ui.jsx";

const QUICK_PROMPTS = [
  "Minyak goreng ready?",
  "Beras 5kg harga berapa?",
  "Jam buka toko kapan?",
  "Ongkir gratis minimal berapa?",
];

export default function ChatbotWidget() {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState([
    {
      id: 1,
      sender: "bot",
      text: "Halo! Ada yang bisa dibantu? Tanya stok barang, harga grosir warung, atau ketik daftar belanjaanmu di sini.",
    },
  ]);

  function handleAdd(product) {
    addToCart({
      id: product.id,
      name: product.name,
      unit: product.unit_label || product.unit,
      price: product.price,
    });
    toast?.(`${product.name} masuk keranjang`);
  }

  function buildReply(query) {
    const q = query.toLowerCase();

    if (q.includes("jam") || q.includes("buka") || q.includes("tutup")) {
      return {
        text: "Toko Tera’ Bulen buka setiap hari pukul 07.00–21.00 WIB di Ruko Raoseun House Kav. VII, Jl. Manisi.",
      };
    }

    if (q.includes("ongkir") || q.includes("antar") || q.includes("kirim")) {
      return {
        text: "Pengantaran maksimal 5 km dari toko dengan ongkir Rp 10.000, atau GRATIS ongkir untuk belanja minimal Rp 100.000.",
      };
    }

    const matched = PRODUCTS.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        q
          .split(/[\s,]+/)
          .some(
            (word) => word.length > 2 && p.name.toLowerCase().includes(word),
          ),
    );

    if (matched.length > 0) {
      return {
        text: `Ini produk yang cocok dengan pencarianmu (${matched.length} ditemukan):`,
        products: matched.slice(0, 3),
      };
    }

    return {
      text: 'Maaf, barang tersebut belum ketemu. Coba kata kunci seperti "minyak", "beras", "gula", "telur", atau "indomie".',
    };
  }

  function handleSend(textToSend) {
    const clean = textToSend.trim();
    if (!clean) return;

    const userMsg = { id: Date.now(), sender: "user", text: clean };
    const reply = buildReply(clean);
    const botMsg = {
      id: Date.now() + 1,
      sender: "bot",
      text: reply.text,
      products: reply.products || null,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInput("");
  }

  return (
    <>
      {/* Tombol Melayang Pojok Kanan Bawah */}
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Buka asisten tanya toko"
        className="fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-full bg-navy px-4 py-3 text-xs font-bold text-white shadow-soft transition hover:brightness-110 active:scale-95 lg:right-6 lg:bottom-6 lg:text-sm"
      >
        {open ? <X size={18} /> : <MessageCircle size={18} />}
        <span>{open ? "Tutup" : "Tanya toko"}</span>
      </button>

      {/* Panel Chat dengan Transisi Mulus */}
      <div
        className={`fixed right-4 bottom-34 z-40 flex w-[calc(100vw-2rem)] max-w-sm origin-bottom-right flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-2xl transition-all duration-200 lg:right-6 lg:bottom-20 ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-3 scale-95 opacity-0"
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between bg-navy px-4 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-pink" />
            <div>
              <p className="text-xs font-bold sm:text-sm">
                Asisten Tera’ Bulen
              </p>
              <p className="text-[11px] text-white/75">
                Tanya stok, harga & info toko
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="rounded-lg p-1 text-white/80 hover:bg-white/10 hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Daftar Pesan */}
        <div className="max-h-80 space-y-3 overflow-y-auto bg-cream/50 p-4 text-xs">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col ${msg.sender === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed ${
                  msg.sender === "user"
                    ? "bg-navy text-white"
                    : "border border-line bg-white text-navy"
                }`}
              >
                {msg.text}
              </div>

              {msg.products && (
                <div className="mt-2 w-full space-y-1.5">
                  {msg.products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-white p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-navy">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-meta">
                          {formatRupiah(prod.price)} · Stok {prod.stock}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={prod.stock === 0}
                        onClick={() => handleAdd(prod)}
                        className="flex size-8 shrink-0 items-center justify-center rounded-full bg-rose text-white hover:bg-rose-pressed disabled:opacity-40"
                        aria-label={`Tambah ${prod.name}`}
                      >
                        <Plus size={15} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Pertanyaan Cepat */}
        <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-white px-3 py-2">
          {QUICK_PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => handleSend(prompt)}
              className="shrink-0 rounded-full border border-line bg-rose-tint/50 px-2.5 py-1 text-[11px] font-medium text-navy hover:bg-rose-tint"
            >
              {prompt}
            </button>
          ))}
        </div>

        {/* Input Chat */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2 border-t border-line bg-white p-2.5"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ketik nama barang atau pertanyaan..."
            className="h-9 flex-1 rounded-full border border-line px-3.5 text-xs focus:outline-2 focus:outline-navy"
          />
          <button
            type="submit"
            aria-label="Kirim pesan"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose text-white hover:bg-rose-pressed"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </>
  );
}
