/* seed.js - data dummy awal. Hanya berjalan sekali (dicek lewat flag 'seeded'). */
function seedData(force = false) {
  const flag = DB.PREFIX + "seeded";
  if (localStorage.getItem(flag) && !force) return false;
  if (force) DB.clearAll();

  const H = 3600 * 1000,
    D = 24 * H,
    now = Date.now();
  const iso = (ms) => new Date(ms).toISOString();

  DB.set("users", [
    Auth.makeUser(
      {
        id: "usr_admin",
        nama: "Admin Event",
        email: "admin@event.id",
        role: "admin",
      },
      "admin123",
    ),
    Auth.makeUser(
      {
        id: "usr_budi",
        nama: "Budi Santoso",
        email: "budi@mail.com",
        role: "visitor",
      },
      "budi123",
    ),
  ]);

  if (!localStorage.getItem(DB.PREFIX + "seeded")) {
    DB.seedIfEmpty("events", defaultEvents);
    DB.seedIfEmpty("ticketTypes", defaultTicketTypes);
    localStorage.setItem(DB.PREFIX + "seeded", "1");
  }

  DB.set("events", [
    {
      id: "evt_1",
      nama: "Senja di Kota - Indie Fest",
      kategori: "konser",
      tanggal: iso(now + 30 * D),
      venue: "GOR Soemantri, Jakarta",
      deskripsi: "Festival musik indie dengan 8 band lokal.",
      poster: "",
      status: "published",
    },
    {
      id: "evt_2",
      nama: "Thrift & Chill Pop-Up Market",
      kategori: "market",
      tanggal: iso(now + 14 * D),
      venue: "Blok M Square, Jakarta",
      deskripsi: "Pasar thrift, vinyl, dan zine dari 40 lapak.",
      poster: "",
      status: "published",
    },
    {
      id: "evt_3",
      nama: "Workshop Sablon & Zine",
      kategori: "workshop",
      tanggal: iso(now + 21 * D),
      venue: "Ruang Kreatif Kemang",
      deskripsi: "Belajar sablon manual dan membuat zine sendiri.",
      poster: "",
      status: "published",
    },
    {
      id: "evt_4",
      nama: "Pasar Kreatif Akhir Pekan",
      kategori: "market",
      tanggal: iso(now + 25 * D),
      venue: "Gudang Sarinah, Jakarta",
      deskripsi: "Belajar sablon manual dan membuat zine sendiri.",
      poster: "",
      status: "published",
    },
    {
      id: "evt_5",
      nama: "Thrift & Vintage Fair",
      kategori: "market",
      tanggal: "2027-02-06",
      venue: "Pos Bloc, Jakarta",
      status: "published",
      poster: "",
    },
  ]);

  /* saleStart sengaja dibuat bervariasi supaya countdown (Hari 8) mudah diuji */
  DB.set("ticketTypes", [
    {
      id: "tkt_1a",
      eventId: "evt_1",
      nama: "Early Bird",
      harga: 75000,
      kuota: 100,
      terjual: 0,
      saleStart: iso(now - 2 * D),
      saleEnd: iso(now + 7 * D),
    },
    {
      id: "tkt_1b",
      eventId: "evt_1",
      nama: "Regular",
      harga: 120000,
      kuota: 300,
      terjual: 0,
      saleStart: iso(now + 10 * 60 * 1000),
      saleEnd: iso(now + 28 * D),
    },
    {
      id: "tkt_1c",
      eventId: "evt_1",
      nama: "VIP",
      harga: 250000,
      kuota: 50,
      terjual: 0,
      saleStart: iso(now + 1 * D),
      saleEnd: iso(now + 28 * D),
    },
    {
      id: "tkt_2a",
      eventId: "evt_2",
      nama: "Regular",
      harga: 15000,
      kuota: 500,
      terjual: 0,
      saleStart: iso(now - 1 * D),
      saleEnd: iso(now + 13 * D),
    },
    {
      id: "tkt_2b",
      eventId: "evt_2",
      nama: "Fast Pass",
      harga: 35000,
      kuota: 100,
      terjual: 0,
      saleStart: iso(now + 2 * H),
      saleEnd: iso(now + 13 * D),
    },
    {
      id: "tkt_3a",
      eventId: "evt_3",
      nama: "Peserta",
      harga: 150000,
      kuota: 25,
      terjual: 0,
      saleStart: iso(now + 3 * D),
      saleEnd: iso(now + 20 * D),
    },
    {
      id: "tkt_3b",
      eventId: "evt_3",
      nama: "Paket Bundle",
      harga: 200000,
      kuota: 15,
      terjual: 0,
      saleStart: iso(now + 3 * D),
      saleEnd: iso(now + 20 * D),
    },
  ]);

  DB.set("orders", []);
  DB.set("orderItems", []);
  DB.set("eTickets", []);

  localStorage.setItem(flag, "1");
  return true;
}
