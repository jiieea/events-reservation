/* events.js - logika data event (validasi + CRUD). Dipisah dari tampilan agar mudah diuji. */
const Events = {
    CATEGORIES: ["konser", "market", "workshop"],
    STATUSES: ["draft", "published"],
    POSTER_MAX_CHARS: 700000 /* ~500 KB file setelah di-encode base64 */,
  
    isAdmin() {
      const u = Auth.current();
      return !!u && u.role === "admin";
    },
    DENIED: { ok: false, error: "Hanya admin yang boleh mengelola event." },
    FULL: {
      ok: false,
      error:
        "Penyimpanan browser penuh. Gunakan poster yang lebih kecil atau hapus data lama.",
    },
  
    clean(d) {
      return {
        nama: String(d.nama || "").trim(),
        kategori: String(d.kategori || ""),
        tanggal: String(d.tanggal || ""),
        venue: String(d.venue || "").trim(),
        deskripsi: String(d.deskripsi || "").trim(),
        status: String(d.status || ""),
        poster: String(d.poster || ""),
      };
    },
  
    validate(d, existing) {
      const e = {};
      if (d.nama.length < 3) e.nama = "Nama event minimal 3 karakter.";
      else if (d.nama.length > 100) e.nama = "Nama event maksimal 100 karakter.";
      if (!this.CATEGORIES.includes(d.kategori))
        e.kategori = "Pilih kategori yang valid.";
      const ms = Date.parse(d.tanggal);
      if (!d.tanggal || isNaN(ms)) e.tanggal = "Tanggal dan jam wajib diisi.";
      else if ((!existing || existing.tanggal !== d.tanggal) && ms <= Date.now())
        e.tanggal = "Tanggal event harus di masa depan.";
      if (d.venue.length < 3) e.venue = "Lokasi minimal 3 karakter.";
      else if (d.venue.length > 120) e.venue = "Lokasi maksimal 120 karakter.";
      if (d.deskripsi.length > 500)
        e.deskripsi = "Deskripsi maksimal 500 karakter.";
      if (!this.STATUSES.includes(d.status))
        e.status = "Pilih status yang valid.";
      if (
        d.poster &&
        (!/^data:image\/(png|jpe?g|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(
          d.poster,
        ) ||
          d.poster.length > this.POSTER_MAX_CHARS)
      ) {
        e.poster = "Poster harus berupa gambar (maksimal 500 KB).";
      }
      return e;
    },
  
    /* Cari event berdasarkan id dari URL. Id divalidasi dulu; event draft hanya terlihat oleh admin. */
    findVisible(id) {
      if (typeof id !== "string" || !/^[A-Za-z0-9_-]{1,64}$/.test(id))
        return null;
      const e = DB.find("events", id);
      if (!e) return null;
      return e.status === "published" || this.isAdmin() ? e : null;
    },
  
    list() {
      return DB.get("events")
        .slice()
        .sort((a, b) => Date.parse(a.tanggal) - Date.parse(b.tanggal));
    },
  
    ticketCount(id) {
      return DB.where("ticketTypes", (t) => t.eventId === id).length;
    },
  
    create(data) {
      if (!this.isAdmin()) return this.DENIED;
      const d = this.clean(data);
      const errors = this.validate(d, null);
      if (Object.keys(errors).length) return { ok: false, errors };
      const rows = DB.get("events");
      const event = { id: DB.uid("evt"), ...d };
      rows.push(event);
      return DB.set("events", rows) ? { ok: true, event } : this.FULL;
    },
  
    update(id, data) {
      if (!this.isAdmin()) return this.DENIED;
      const rows = DB.get("events");
      const i = rows.findIndex((r) => r.id === id);
      if (i === -1) return { ok: false, error: "Event tidak ditemukan." };
      const d = this.clean(data);
      const errors = this.validate(d, rows[i]);
      if (Object.keys(errors).length) return { ok: false, errors };
      rows[i] = { ...rows[i], ...d, id };
      return DB.set("events", rows) ? { ok: true, event: rows[i] } : this.FULL;
    },
  
    /* Event yang sudah punya pesanan tidak boleh dihapus (menjaga riwayat penjualan). */
    remove(id) {
      if (!this.isAdmin()) return this.DENIED;
      const event = DB.find("events", id);
      if (!event) return { ok: false, error: "Event tidak ditemukan." };
      if (DB.where("orders", (o) => o.eventId === id).length) {
        return {
          ok: false,
          error: `Event "${event.nama}" sudah punya pesanan dan tidak bisa dihapus. Ubah statusnya menjadi Draft.`,
        };
      }
      const tickets = DB.where("ticketTypes", (t) => t.eventId === id);
      DB.set(
        "ticketTypes",
        DB.get("ticketTypes").filter((t) => t.eventId !== id),
      );
      DB.set(
        "events",
        DB.get("events").filter((e) => e.id !== id),
      );
      return { ok: true, event, removedTickets: tickets.length };
    },
  };
  