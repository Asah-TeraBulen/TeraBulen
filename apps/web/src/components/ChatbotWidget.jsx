import { useEffect, useState } from "react";
import { Link } from "react-router";
import { MessageCircle, Plus, Send, Sparkles, X } from "lucide-react";
import { api } from "../lib/api.js";
import { useAuth, useRequireBuyer } from "../lib/auth.js";
import { addToCart } from "../lib/cart.js";
import { formatRupiah } from "../lib/format.js";
import { useToast } from "./toast.js";

const QUICK_PROMPTS = [
  "Minyak goreng ready?",
  "Indomie harga berapa?",
  "Jam buka toko kapan?",
  "Ongkir gratis minimal berapa?",
];

const WELCOME = {
  id: "welcome",
  role: "bot",
  text: "Halo! Ada yang bisa dibantu? Tanya stok barang, harga grosir warung, atau ketik daftar belanjaanmu di sini.",
};

function renderMessageText(text) {
  return String(text ?? "")
    .split(/(https:\/\/wa\.me\/\d+)/g)
    .map((part, index) =>
      part.startsWith("https://wa.me/") ? (
        <a
          key={index}
          href={part}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold underline text-blue-600 hover:text-blue-800"
        >
          {part}
        </a>
      ) : (
        part
      )
    );
}

export default function ChatbotWidget() {
  const toast = useToast();
  const { user } = useAuth();
  const requireBuyer = useRequireBuyer();
  const [open, setOpen] = useState(false);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);
  const [messages, setMessages] = useState([WELCOME]);

  useEffect(() => {
    if (!open || !user) return;
    api("/chat/history?limit=30")
      .then((rows) => {
        if (Array.isArray(rows) && rows.length > 0) setMessages(rows);
      })
      .catch(() => {});
  }, [open, user]);

  function handleAdd(product, qty = 1) {
    requireBuyer(() => add(product, qty));
  }

  function add(product, qty) {
    addToCart(
      {
        id: product.id,
        name: product.name,
        unit: product.unit_label || product.unit,
        price: product.price,
        image_url: product.image_url,
        stock: product.stock,
      },
      qty,
    );
    toast?.(`${product.name} masuk keranjang`);
  }

  async function handleSend(textToSend) {
    const clean = textToSend.trim();
    if (!clean || sending) return;

    const userMsg = { id: `u-${Date.now()}`, role: "user", text: clean };
    setMessages((prev) => [...prev, userMsg]);
    setInput("");

    if (!user) {
      setMessages((prev) => [
        ...prev,
        {
          id: `b-${Date.now()}`,
          role: "bot",
          text: "Silakan masuk terlebih dahulu untuk bertanya ke asisten AI toko.",
          needLogin: true,
        },
      ]);
      return;
    }

    setSending(true);
    try {
      const reply = await api("/chat/messages", {
        method: "POST",
        body: { text: clean },
      });
      setMessages((prev) => [...prev, reply]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e-${Date.now()}`,
          role: "bot",
          text: err.message || "Asisten sedang tidak tersedia. Coba cari langsung di katalog.",
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-label="Buka asisten tanya toko"
        className="fixed right-4 bottom-20 z-40 flex items-center gap-2 rounded-full bg-navy px-4 py-3 text-xs font-bold text-white shadow-soft transition hover:brightness-110 active:scale-95 lg:right-6 lg:bottom-6 lg:text-sm"
      >
        {open ? <X size={18} /> : <MessageCircle size={18} />}
        <span>{open ? "Tutup" : "Tanya toko"}</span>
      </button>

      <div
        className={`fixed right-4 bottom-34 z-40 flex w-[calc(100vw-2rem)] max-w-sm origin-bottom-right flex-col overflow-hidden rounded-3xl border border-line bg-white shadow-2xl transition-all duration-200 lg:right-6 lg:bottom-20 ${
          open
            ? "pointer-events-auto translate-y-0 scale-100 opacity-100"
            : "pointer-events-none translate-y-3 scale-95 opacity-0"
        }`}
      >
        <div className="flex items-center justify-between bg-navy px-4 py-3.5 text-white">
          <div className="flex items-center gap-2">
            <Sparkles size={16} className="text-pink" />
            <div>
              <p className="text-xs font-bold sm:text-sm">Asisten Tera’ Bulen</p>
              <p className="text-[11px] text-white/75">
                Tanya stok, harga & daftar belanja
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

        <div className="max-h-80 space-y-3 overflow-y-auto bg-cream/50 p-4 text-xs">
          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`flex flex-col transition-[opacity,translate] duration-200 ease-out starting:opacity-0 starting:translate-y-1 ${msg.role === "user" ? "items-end" : "items-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 leading-relaxed whitespace-pre-line ${
                  msg.role === "user"
                    ? "bg-navy text-white"
                    : "border border-line bg-white text-navy"
                }`}
              >
                {renderMessageText(msg.text)}
                {msg.needLogin && (
                  <Link to="/masuk" onClick={() => setOpen(false)} className="mt-1.5 block font-bold underline">
                    Masuk sekarang
                  </Link>
                )}
              </div>

              {msg.products?.length > 0 && (
                <div className="mt-2 w-full space-y-1.5">
                  {msg.products.map((prod) => (
                    <div
                      key={prod.id}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-white p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-navy">{prod.name}</p>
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

              {msg.parsed_order?.length > 0 && (
                <div className="mt-2 w-full space-y-1.5">
                  {msg.parsed_order.map((line, i) => (
                    <div
                      key={i}
                      className="flex items-center justify-between gap-2 rounded-2xl border border-line bg-white p-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate font-bold text-navy">
                          {line.product?.name ?? line.query}
                        </p>
                        <p className="text-[11px] text-meta">
                          {line.product
                            ? `${line.qty}x · ${formatRupiah(line.subtotal ?? line.product.price * line.qty)}`
                            : "Barang tidak ditemukan"}
                        </p>
                      </div>
                      {line.product && line.qty > 0 && (
                        <button
                          type="button"
                          onClick={() => handleAdd(line.product, line.qty)}
                          className="flex size-8 shrink-0 items-center justify-center rounded-full bg-rose text-white hover:bg-rose-pressed"
                          aria-label={`Tambah ${line.product.name}`}
                        >
                          <Plus size={15} />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>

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

        <form
          onSubmit={(e) => {
            e.preventDefault();
            handleSend(input);
          }}
          className="flex items-center gap-2 border-t border-line bg-white p-2.5"
        >
          <input
            type="text"
            maxLength={500}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Ketik nama barang atau pertanyaan..."
            className="h-9 flex-1 rounded-full border border-line px-3.5 text-xs focus:outline-2 focus:outline-navy"
          />
          <button
            type="submit"
            disabled={sending}
            aria-label="Kirim pesan"
            className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rose text-white hover:bg-rose-pressed disabled:opacity-50"
          >
            <Send size={14} />
          </button>
        </form>
      </div>
    </>
  );
}
