/*
 * My Ticket page: hanya merender e-tickets yang dimiliki user yang sudah signin di sesi sekarang 
 * berisi event/tiket snapshot , status checkin , dan code tiket yang bisa dibaca , 
 * dan QR yang di generate di js/qr-code.js
 */
document.addEventListener("DOMContentLoaded", () => {
  const list = document.getElementById("my-ticket-list");
  if (!list) return;

  const user = Auth.current();
  if (!user) return;

  const orders = DB.get("orders").filter((order) => order.userId === user.id);
  const ownedOrderIds = new Set(orders.map((order) => order.id));
  const tickets = DB.get("eTickets")
    .filter(
      (ticket) =>
        ticket.userId === user.id || ownedOrderIds.has(ticket.orderId),
    )
    .sort(
      (a, b) => Date.parse(b.dibuatPada || 0) - Date.parse(a.dibuatPada || 0),
    );

  if (!tickets.length) {
    list.innerHTML = `<section class="my-tickets-empty">
      <h2>Belum ada e-ticket</h2>
      <p>Tiket yang sudah dibeli akan muncul di halaman ini.</p>
      <a class="btn" href="index.html">Cari event</a>
    </section>`;
    return;
  }

  list.className = "my-ticket-list";
  list.innerHTML = tickets
    .map((ticket) => {
      const event = DB.find("events", ticket.eventId);
      const type = DB.find("ticketTypes", ticket.ticketTypeId);
      const eventName = event ? event.nama : ticket.namaEvent || "Event";
      const eventDate =
        event && Number.isFinite(Date.parse(event.tanggal))
          ? Util.tanggal(event.tanggal)
          : "Tanggal belum tersedia";
      const venue =
        event && event.venue ? event.venue : "Lokasi belum tersedia";
      const category =
        event && event.kategori
          ? `<span class="badge badge--${Util.esc(event.kategori)}">${Util.esc(Util.kategoriLabel(event.kategori))}</span>`
          : "";
          // variable berisi nama dari pemilik tiket
      const holder = ticket.namaPemegang || user.nama || "Pemegang tiket";
      // ticketname berisi tipe tiket yang dibeli oleh user
      const ticketName = ticket.namaKategori || (type && type.nama) || "Tiket";
      const code = String(ticket.kode || ticket.id || "").toUpperCase();
      const checkedIn = Boolean(ticket.checkedIn);
      const status = checkedIn
        ? '<span class="ticket-pass__status ticket-pass__status--checked">Sudah check-in</span>'
        : '<span class="ticket-pass__status">Belum check-in</span>';

        // tiket card milik users
      return `<article class="ticket-pass">
      <div class="ticket-pass__main">
        <div class="ticket-pass__info">
          <p class="ticket-pass__category">${category}</p>
          <h2 class="ticket-pass__title">${Util.esc(eventName)}</h2>
          <p class="ticket-pass__meta">${Util.esc(eventDate)}</p>
          <p class="ticket-pass__meta">${Util.esc(venue)}</p>
          <div class="ticket-pass__owner">
            <strong>${Util.esc(holder)}</strong>
            <span>${Util.esc(ticketName)}</span>
          </div>
        </div>
        <div class="ticket-pass__qr-wrap">
          <canvas class="ticket-pass__qr" data-qr-code="${Util.esc(code)}"></canvas>
          <p class="ticket-pass__qr-label">Pindai QR saat check-in</p>
        </div>
      </div>
      <div class="ticket-pass__stub">
        <div><span class="ticket-pass__code-label">Kode tiket</span><strong class="ticket-pass__code">${Util.esc(code)}</strong></div>
        ${status}
      </div>
    </article>`;
    })
    .join("");

    // code dibawah itu untuk tempat qr code yang sudah tergenerate ditampilkan
  list.querySelectorAll("canvas[data-qr-code]").forEach((canvas) => {
    try {
      QRCode.render(canvas, canvas.dataset.qrCode);
    } catch (error) {
      canvas.hidden = true;
      console.error("QR e-ticket tidak dapat dibuat:", error);
    }
  });
});
