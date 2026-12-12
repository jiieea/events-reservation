/*
 * Admin order panel.
 * Reads orders created by checkout.js, joins their orderItems/eTickets to the
 * event and ticket tables, and provides text, event, and status filters.
 */
(() => {
  "use strict";

  const root = document.getElementById("order-panel");
  if (!root) return;

  const $ = (selector, scope = document) => scope.querySelector(selector);
  const format = (value) => new Intl.NumberFormat("id-ID").format(Number(value) || 0);
  const money = (value) => Util.rupiah(Number(value) || 0);
  const state = { search: "", eventId: "all", status: "all" };
  const statusNames = {
    confirmed: "Dikonfirmasi",
    paid: "Dibayar",
    pending: "Menunggu pembayaran",
    cancelled: "Dibatalkan",
    failed: "Gagal",
  };

  function statusKey(order) {
    return String(order.status || "unknown").trim().toLowerCase();
  }

  function statusLabel(order) {
    const key = statusKey(order);
    return statusNames[key] || (key === "unknown" ? "Status tidak tersedia" : order.status);
  }

  function dateLabel(value) {
    return value && Number.isFinite(Date.parse(value))
      ? Util.tanggalJam(value)
      : "Waktu tidak tersedia";
  }

  function shell() {
    root.innerHTML = `<div class="order-metrics" aria-label="Ringkasan pesanan">
      <div class="order-metric"><span>Total pesanan</span><strong id="orders-total">0</strong></div>
      <div class="order-metric"><span>E-ticket diterbitkan</span><strong id="tickets-total">0</strong></div>
      <div class="order-metric"><span>Nilai terkonfirmasi</span><strong id="orders-value">${Util.esc(money(0))}</strong></div>
    </div>
    <div class="order-filter-panel" role="search" aria-label="Filter pesanan">
      <div class="order-filter-field"><label for="orders-search">Cari pesanan</label><input id="orders-search" type="search" placeholder="Kode, nama, atau email"></div>
      <div class="order-filter-field"><label for="orders-status">Status</label><select id="orders-status"><option value="all">Semua status</option></select></div>
      <div class="order-filter-field"><label for="orders-event">Event</label><select id="orders-event"><option value="all">Semua event</option></select></div>
    </div>
    <p class="order-count" id="orders-count"></p>
    <div class="order-table-wrap">
      <table class="order-table">
        <thead><tr><th scope="col">Kode pesanan</th><th scope="col">Pemesan</th><th scope="col">Event</th><th scope="col">Waktu</th><th scope="col">Tiket</th><th scope="col">Nilai</th><th scope="col">Status</th><th scope="col">Detail</th></tr></thead>
        <tbody id="orders-body"></tbody>
      </table>
    </div>
    <p class="order-demo-note">Status dan nilai berasal dari pesanan simulasi yang tersimpan di browser.</p>`;

    $("#orders-search", root).addEventListener("input", (event) => {
      state.search = event.target.value;
      render();
    });
    $("#orders-status", root).addEventListener("change", (event) => {
      state.status = event.target.value;
      render();
    });
    $("#orders-event", root).addEventListener("change", (event) => {
      state.eventId = event.target.value;
      render();
    });
  }

  function setOptions(select, signature, html, value) {
    if (select.dataset.signature !== signature) {
      select.innerHTML = html;
      select.dataset.signature = signature;
    }
    const exists = Array.from(select.options).some((option) => option.value === value);
    select.value = exists ? value : "all";
  }

  function detailHTML(order, items, tickets) {
    const orderLines = items.map((item) => {
      const ticketType = DB.find("ticketTypes", item.ticketTypeId);
      const name = item.namaKategori || (ticketType && ticketType.nama) || "Tiket";
      const qty = Number(item.qty) || 0;
      const subtotal = item.subtotal ?? (Number(item.harga) || 0) * qty;
      return `<li><span>${Util.esc(name)} × ${format(qty)}</span><strong>${Util.esc(money(subtotal))}</strong></li>`;
    }).join("");
    const ticketLines = tickets.map((ticket) => `<li><span><code>${Util.esc(ticket.kode || ticket.id)}</code></span><span>${ticket.checkedIn ? "Sudah check-in" : "Belum check-in"}</span></li>`).join("");
    const payment = order.paymentMethod === "simulasi"
      ? "Simulasi"
      : order.paymentMethod || "Tidak tersedia";
    return `<details class="order-details">
      <summary>Lihat</summary>
      <div class="order-details__body">
        <p class="order-details__label">Item pesanan</p>
        ${orderLines ? `<ul class="order-detail-list">${orderLines}</ul>` : "<p>Rincian item tidak tersedia.</p>"}
        <p class="order-details__label">E-ticket</p>
        ${ticketLines ? `<ul class="order-ticket-list">${ticketLines}</ul>` : "<p>E-ticket belum diterbitkan.</p>"}
        <p class="order-details__label">Pembayaran</p><p>${Util.esc(payment)}</p>
      </div>
    </details>`;
  }

  function render() {
    const orders = DB.get("orders").slice().sort((a, b) => {
      const aTime = Date.parse(a.dibuatPada || a.createdAt || "") || 0;
      const bTime = Date.parse(b.dibuatPada || b.createdAt || "") || 0;
      return bTime - aTime;
    });
    const events = DB.get("events");
    const eventById = new Map(events.map((event) => [event.id, event]));
    const allItems = DB.get("orderItems");
    const allTickets = DB.get("eTickets");
    const statuses = Array.from(new Set(orders.map(statusKey))).sort();

    $("#orders-total", root).textContent = format(orders.length);
    $("#tickets-total", root).textContent = format(allTickets.length);
    const confirmedValue = orders
      .filter((order) => ["confirmed", "paid"].includes(statusKey(order)))
      .reduce((sum, order) => sum + (Number(order.total) || 0), 0);
    $("#orders-value", root).textContent = money(confirmedValue);

    const statusSelect = $("#orders-status", root);
    setOptions(
      statusSelect,
      statuses.join("|"),
      '<option value="all">Semua status</option>' + statuses.map((status) => `<option value="${Util.esc(status)}">${Util.esc(statusNames[status] || status)}</option>`).join(""),
      state.status,
    );
    state.status = statusSelect.value;

    const eventOptions = events.slice().sort((a, b) => String(a.nama).localeCompare(String(b.nama), "id"));
    setOptions(
      $("#orders-event", root),
      eventOptions.map((event) => `${event.id}:${event.nama}`).join("|"),
      '<option value="all">Semua event</option>' + eventOptions.map((event) => `<option value="${Util.esc(event.id)}">${Util.esc(event.nama)}</option>`).join(""),
      state.eventId,
    );
    state.eventId = $("#orders-event", root).value;
    const search = $("#orders-search", root);
    if (search.value !== state.search) search.value = state.search;

    const query = state.search.trim().toLocaleLowerCase("id-ID");
    const visible = orders.filter((order) => {
      const event = eventById.get(order.eventId);
      if (state.status !== "all" && statusKey(order) !== state.status) return false;
      if (state.eventId !== "all" && order.eventId !== state.eventId) return false;
      if (!query) return true;
      return [order.kode, order.namaPemesan, order.emailPemesan, order.eventId, event && event.nama]
        .filter(Boolean)
        .some((value) => String(value).toLocaleLowerCase("id-ID").includes(query));
    });

    $("#orders-count", root).textContent = `Menampilkan ${format(visible.length)} dari ${format(orders.length)} pesanan.`;
    if (!visible.length) {
      const message = orders.length ? "Tidak ada pesanan yang cocok dengan filter." : "Belum ada pesanan. Pesanan dari checkout akan muncul di sini.";
      $("#orders-body", root).innerHTML = `<tr><td colspan="8"><div class="order-empty"><p>${Util.esc(message)}</p></div></td></tr>`;
      return;
    }

    $("#orders-body", root).innerHTML = visible.map((order) => {
      const event = eventById.get(order.eventId);
      const items = allItems.filter((item) => item.orderId === order.id);
      const tickets = allTickets.filter((ticket) => ticket.orderId === order.id);
      const quantity = items.length
        ? items.reduce((sum, item) => sum + (Number(item.qty) || 0), 0)
        : tickets.length;
      const total = Number(order.total) || items.reduce((sum, item) => sum + (Number(item.subtotal) || 0), 0);
      const status = statusKey(order);
      const statusClass = Object.hasOwn(statusNames, status) ? status : "unknown";
      return `<tr>
        <td><span class="order-code">${Util.esc(order.kode || order.id)}</span></td>
        <td><div class="order-buyer"><strong>${Util.esc(order.namaPemesan || "Nama tidak tersedia")}</strong><span>${Util.esc(order.emailPemesan || "Email tidak tersedia")}</span></div></td>
        <td>${Util.esc((event && event.nama) || order.namaEvent || "Event tidak tersedia")}</td>
        <td>${Util.esc(dateLabel(order.dibuatPada || order.createdAt))}</td>
        <td>${format(quantity)}</td>
        <td>${Util.esc(money(total))}</td>
        <td><span class="order-status order-status--${statusClass}">${Util.esc(statusLabel(order))}</span></td>
        <td>${detailHTML(order, items, tickets)}</td>
      </tr>`;
    }).join("");
  }

  function init() {
    if (Auth.guardRedirect("admin")) return;
    shell();
    render();
    window.addEventListener("storage", (event) => {
      if (event.key && event.key.startsWith(DB.PREFIX)) render();
    });
  }

  document.addEventListener("DOMContentLoaded", init);
})();
