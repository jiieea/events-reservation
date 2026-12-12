/*
 * Checkout halaman publik.
 * Membaca cart dari Tickets, memvalidasi stok sekali lagi saat submit, lalu
 * menyimpan order, baris order, tiket elektronik, dan jumlah terjual ke DB.
 * Pembayaran hanya simulasi: tidak ada detail kartu atau transfer yang diminta.
 */
(() => {
  "use strict";

  const root = document.getElementById("checkout-root");
  if (!root) return;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const number = (value) => Number(value) || 0;
  const money = (value) => Util.rupiah(number(value));
  const format = (value) => new Intl.NumberFormat("id-ID").format(value);
  const state = { cart: null, event: null, items: [], user: null };
  const CODE_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

  function newCode(prefix, used) {
    let code;
    do {
      const bytes = new Uint8Array(8);
      if (globalThis.crypto && crypto.getRandomValues) crypto.getRandomValues(bytes);
      else bytes.forEach((_, index) => { bytes[index] = Math.floor(Math.random() * 256); });
      const suffix = Array.from(bytes, (byte) => CODE_CHARS[byte % CODE_CHARS.length]).join("");
      code = `${prefix}-${suffix.slice(0, 4)}-${suffix.slice(4)}`;
    } while (used.has(code));
    used.add(code);
    return code;
  }

  function emptyState(title, description, href = "index.html", linkText = "Kembali ke beranda") {
    root.innerHTML = `<section class="co-empty" role="status">
      <h2>${Util.esc(title)}</h2>
      <p>${Util.esc(description)}</p>
      <a class="btn" href="${Util.esc(href)}">${Util.esc(linkText)}</a>
    </section>`;
  }

  function summaryHTML() {
    const lines = state.items.map(({ ticket, qty }) => `
      <li class="co-item">
        <span class="co-item-name">${Util.esc(ticket.nama)}</span>
        <span class="co-item-detail">${qty} × ${Util.esc(money(ticket.harga))}</span>
        <strong class="co-item-total">${Util.esc(money(ticket.harga * qty))}</strong>
      </li>`).join("");
    const total = state.items.reduce((sum, item) => sum + item.ticket.harga * item.qty, 0);
    return `<aside class="co-panel" aria-labelledby="co-summary-title">
      <h2 id="co-summary-title">Ringkasan pesanan</h2>
      <p class="co-summary-event">${Util.esc(state.event.nama)}<br>${Util.esc(Util.tanggalLengkap(state.event.tanggal))}</p>
      <ul class="co-items">${lines}</ul>
      <div class="co-total"><span>Total</span><strong>${Util.esc(money(total))}</strong></div>
    </aside>`;
  }

  function renderForm() {
    const name = state.user && state.user.nama ? state.user.nama : "";
    const email = state.user && state.user.email ? state.user.email : "";
    root.innerHTML = `<div class="co-layout">
      <section class="co-panel" aria-labelledby="co-buyer-title">
        <h2 id="co-buyer-title">Data pemesan</h2>
        <form id="checkout-form" novalidate>
          <div class="co-field">
            <label for="buyer-name">Nama lengkap</label>
            <input id="buyer-name" name="nama" type="text" maxlength="80" autocomplete="name" value="${Util.esc(name)}" required aria-describedby="error-name">
            <span class="co-error" id="error-name"></span>
          </div>
          <div class="co-field">
            <label for="buyer-email">Email</label>
            <input id="buyer-email" name="email" type="email" maxlength="120" autocomplete="email" value="${Util.esc(email)}" required aria-describedby="error-email">
            <span class="co-error" id="error-email"></span>
          </div>
          <p class="co-note">Checkout ini adalah simulasi untuk aplikasi demo. Pesanan dan e-ticket disimpan di browser; tidak ada pembayaran sungguhan.</p>
          <div class="co-error" id="checkout-error" role="alert" hidden></div>
          <button class="btn co-submit" type="submit">Buat pesanan dan e-ticket</button>
        </form>
      </section>
      ${summaryHTML()}
    </div>`;
    $("#checkout-form").addEventListener("submit", submit);
  }

  function formError(form, field, message) {
    const input = form.elements.namedItem(field);
    const output = $(field === "nama" ? "#error-name" : "#error-email", form);
    input.setAttribute("aria-invalid", message ? "true" : "false");
    output.textContent = message;
  }

  function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const name = String(form.elements.namedItem("nama").value || "").trim();
    const email = String(form.elements.namedItem("email").value || "").trim().toLowerCase();
    const errors = {
      nama: name.length < 2 ? "Nama minimal 2 karakter." : name.length > 80 ? "Nama maksimal 80 karakter." : "",
      email: !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? "Masukkan alamat email yang valid." : "",
    };
    formError(form, "nama", errors.nama);
    formError(form, "email", errors.email);
    const invalid = form.querySelector('[aria-invalid="true"]');
    if (invalid) {
      invalid.focus();
      return;
    }

    // Recheck availability immediately before writing so an old cart cannot oversell stock.
    const validation = Tickets.validateCart(state.event.id, state.cart.items);
    if (!validation.ok) {
      const alert = $("#checkout-error", form);
      alert.textContent = `${validation.errors.join(" ")} `;
      const backLink = document.createElement("a");
      backLink.href = `event.html?id=${encodeURIComponent(state.event.id)}`;
      backLink.textContent = "Kembali ke event untuk memilih tiket yang tersedia.";
      alert.appendChild(backLink);
      alert.hidden = false;
      form.querySelector("button[type=submit]").disabled = true;
      return;
    }

    // Refresh item snapshots. If an admin changed a price after this page opened,
    // update the summary and require a second confirmation at the new total.
    const freshItems = state.cart.items.map((item) => ({
      ticket: DB.find("ticketTypes", item.ticketTypeId),
      qty: item.qty,
    }));
    const shownTotal = state.items.reduce((sum, item) => sum + item.ticket.harga * item.qty, 0);
    const sameItems = state.items.every((item, index) => {
      const latest = freshItems[index] && freshItems[index].ticket;
      return latest && item.ticket.id === latest.id && item.ticket.nama === latest.nama && item.ticket.harga === latest.harga;
    });
    if (!sameItems || shownTotal !== validation.total) {
      state.items = freshItems;
      const oldSummary = $("[aria-labelledby='co-summary-title']", root);
      if (oldSummary) oldSummary.outerHTML = summaryHTML();
      const alert = $("#checkout-error", form);
      alert.textContent = "Harga tiket berubah. Periksa ringkasan terbaru, lalu konfirmasi kembali.";
      alert.hidden = false;
      return;
    }
    state.items = freshItems;

    const button = form.querySelector("button[type=submit]");
    button.disabled = true;
    button.textContent = "Menyimpan pesanan…";
    const result = createOrder(name, email, validation.total);
    if (!result.ok) {
      button.disabled = false;
      button.textContent = "Buat pesanan dan e-ticket";
      const alert = $("#checkout-error", form);
      alert.textContent = result.error;
      alert.hidden = false;
      return;
    }
    renderConfirmation(result.order, result.tickets);
  }

  function createOrder(name, email, total) {
    const original = {
      ticketTypes: DB.get("ticketTypes"),
      orders: DB.get("orders"),
      orderItems: DB.get("orderItems"),
      eTickets: DB.get("eTickets"),
    };
    const updatedTypes = original.ticketTypes.map((type) => ({ ...type }));
    const usedOrderCodes = new Set(original.orders.map((order) => order.kode).filter(Boolean));
    const order = {
      id: DB.uid("ord"),
      kode: newCode("PGG", usedOrderCodes),
      userId: state.user.id,
      eventId: state.event.id,
      namaPemesan: name,
      emailPemesan: email,
      total,
      status: "confirmed",
      paymentMethod: "simulasi",
      dibuatPada: new Date().toISOString(),
    };
    const orderItems = [];
    const tickets = [];
    const usedTicketCodes = new Set(original.eTickets.map((ticket) => ticket.kode).filter(Boolean));

    state.items.forEach(({ ticket, qty }) => {
      const row = updatedTypes.find((type) => type.id === ticket.id);
      row.terjual = number(row.terjual) + qty;
      orderItems.push({
        id: DB.uid("itm"),
        orderId: order.id,
        eventId: state.event.id,
        ticketTypeId: ticket.id,
        namaKategori: ticket.nama,
        harga: ticket.harga,
        qty,
        subtotal: ticket.harga * qty,
      });
      for (let index = 0; index < qty; index += 1) {
        tickets.push({
          id: DB.uid("etk"),
          kode: newCode("PGG", usedTicketCodes),
          orderId: order.id,
          userId: state.user.id,
          eventId: state.event.id,
          ticketTypeId: ticket.id,
          namaEvent: state.event.nama,
          namaKategori: ticket.nama,
          namaPemegang: name,
          emailPemegang: email,
          checkedIn: false,
          dibuatPada: new Date().toISOString(),
        });
      }
    });

    const writes = [
      ["ticketTypes", updatedTypes],
      ["orders", [...original.orders, order]],
      ["orderItems", [...original.orderItems, ...orderItems]],
      ["eTickets", [...original.eTickets, ...tickets]],
    ];
    for (const [table, rows] of writes) {
      if (!DB.set(table, rows)) {
        Object.entries(original).forEach(([originalTable, originalRows]) => DB.set(originalTable, originalRows));
        return { ok: false, error: "Pesanan belum tersimpan. Ruang penyimpanan browser mungkin penuh; coba lagi setelah mengosongkan ruang." };
      }
    }

    localStorage.removeItem(Tickets.CART_KEY);
    return { ok: true, order, tickets };
  }

  function renderConfirmation(order, tickets) {
    const codes = tickets.map((ticket) => `<li><span>${Util.esc(ticket.namaKategori)} · ${Util.esc(ticket.namaPemegang)}</span><code>${Util.esc(ticket.kode)}</code></li>`).join("");
    root.innerHTML = `<section class="co-confirmation">
      <div class="co-confirmation__head" role="status">
        <h2>Pesanan berhasil dibuat</h2>
        <p>E-ticket demo sudah diterbitkan. Status pesanan: dikonfirmasi.</p>
        <p>Nomor pesanan: <strong>${Util.esc(order.kode)}</strong></p>
      </div>
      <section class="co-panel" aria-labelledby="co-ticket-title" style="margin-top:1rem">
        <h2 id="co-ticket-title">Kode e-ticket</h2>
        <p>Tunjukkan kode ini saat check-in. Simpan kode untuk digunakan nanti.</p>
        <ul class="co-code-list">${codes}</ul>
        <div class="co-actions">
          <a class="btn" href="index.html">Kembali ke beranda</a>
          <a class="btn btn--ghost" href="event.html?id=${encodeURIComponent(state.event.id)}">Lihat event</a>
        </div>
      </section>
    </section>`;
  }

  function init() {
    state.user = Auth.current();
    if (!state.user) {
      emptyState("Silakan masuk", "Masuk terlebih dahulu untuk melanjutkan checkout.", "login.html?next=checkout.html", "Masuk");
      return;
    }
    state.cart = Tickets.getCart();
    if (!state.cart || !Array.isArray(state.cart.items) || !state.cart.items.length) {
      emptyState("Keranjang kosong", "Pilih tiket dari halaman event sebelum checkout.");
      return;
    }
    state.event = DB.find("events", state.cart.eventId);
    if (!state.event) {
      emptyState("Event tidak ditemukan", "Event pada keranjang sudah tidak tersedia.");
      return;
    }
    const validation = Tickets.validateCart(state.event.id, state.cart.items);
    if (!validation.ok) {
      emptyState("Tiket tidak lagi tersedia", `${validation.errors.join(" ")} Silakan kembali ke halaman event untuk memilih ulang.`, `event.html?id=${encodeURIComponent(state.event.id)}`, "Kembali ke event");
      return;
    }
    state.items = state.cart.items.map((item) => ({
      ticket: DB.find("ticketTypes", item.ticketTypeId),
      qty: item.qty,
    }));
    renderForm();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
