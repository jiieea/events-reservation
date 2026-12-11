/* tickets.js - status kategori tiket, validasi pilihan, dan keranjang (dipakai halaman detail & checkout) */
const Tickets = {
  MAX_PER_ORDER: 5 /* batas pembelian per kategori dalam satu pesanan */,
  CART_KEY: DB.PREFIX + "cart",

  forEvent(eventId) {
    return DB.where("ticketTypes", (t) => t.eventId === eventId).sort(
      (a, b) => a.harga - b.harga,
    );
  },

  sisa(t) {
    return Math.max(0, (Number(t.kuota) || 0) - (Number(t.terjual) || 0));
  },
  maxQty(t) {
    return Math.min(this.MAX_PER_ORDER, this.sisa(t));
  },

  /* 'ended' | 'closed' | 'soldout' | 'upcoming' | 'open' */
  status(t, event, now = Date.now()) {
    if (event && Date.parse(event.tanggal) <= now) return "ended";
    const start = Date.parse(t.saleStart),
      end = Date.parse(t.saleEnd);
    if (isNaN(start) || isNaN(end) || now > end) return "closed";
    if (this.sisa(t) <= 0) return "soldout";
    if (now < start) return "upcoming";
    return "open";
  },

  /* items: [{ticketTypeId, qty}]. Dipakai sebelum menyimpan keranjang (dan nanti saat checkout, Hari 9). */
  // function validateCart untuk fitur checkout
  validateCart(eventId, items, now = Date.now()) {
    const event = DB.find("events", eventId);
    if (!event || event.status !== "published")
      return { ok: false, errors: ["Event tidak tersedia."] };
    if (!Array.isArray(items) || !items.length)
      return { ok: false, errors: ["Pilih minimal 1 tiket."] };
    const errors = [],
      seen = new Set();
    let total = 0,
      count = 0;
    items.forEach((it) => {
      const t = DB.find("ticketTypes", it && it.ticketTypeId);
      if (!t || t.eventId !== eventId) {
        errors.push("Kategori tiket tidak valid.");
        return;
      }
      if (seen.has(t.id)) {
        errors.push(`${t.nama}: kategori dipilih dua kali.`);
        return;
      }
      seen.add(t.id);
      if (!Number.isInteger(it.qty) || it.qty < 1) {
        errors.push(`${t.nama}: jumlah tidak valid.`);
        return;
      }
      const st = this.status(t, event, now);
      if (st !== "open") {
        errors.push(
          `${t.nama}: ${{ ended: "event telah berlalu", closed: "penjualan sudah ditutup", soldout: "tiket habis", upcoming: "penjualan belum dibuka" }[st]}.`,
        );
        return;
      }
      if (it.qty > this.maxQty(t)) {
        errors.push(`${t.nama}: maksimal ${this.maxQty(t)} tiket.`);
        return;
      }
      total += t.harga * it.qty;
      count += it.qty;
    });
    return errors.length ? { ok: false, errors } : { ok: true, total, count };
  },

  // function saveCart untuk menyimpan cart user ke table Cart
  saveCart(eventId, items) {
    try {
      localStorage.setItem(
        this.CART_KEY,
        JSON.stringify({
          eventId,
          items: items.map((i) => ({
            ticketTypeId: i.ticketTypeId,
            qty: i.qty,
          })),
          savedAt: Date.now(),
        }),
      );
      return true;
    } catch (e) {
      return false;
    }
  },

  // get data cart
  getCart() {
    try {
      return JSON.parse(localStorage.getItem(this.CART_KEY));
    } catch (e) {
      return null;
    }
  },
};
