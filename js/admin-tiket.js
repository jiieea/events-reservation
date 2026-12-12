/*
 * Pengendali halaman admin kategori tiket.
 *
 * Data mengikuti bentuk yang dipakai js/tickets.js:
 * { id, eventId, nama, harga, kuota, terjual, saleStart, saleEnd }.
 * DB menyimpan tabel ticketTypes di localStorage; fitur ini tidak memakai API server.
 *
 * Tanggung jawab utama:
 * - Isi filter event, kartu kategori, dan ringkasan kuota dari data tersimpan.
 * - Buka/tutup modal tambah kategori dan mengembalikan fokus ke tombol pemanggil.
 * - Validasi data form, simpan kategori, lalu render ulang daftar.
 *
 * Dependensi dimuat oleh admin-tiket.html sebelum file ini: DB, Util, Events,
 * Tickets, serta markup dengan #ticket-category-list dan #event-filter.
 */
(() => {
  "use strict";

  const $ = (selector, root = document) => root.querySelector(selector);
  const list = $("#ticket-category-list");
  const filter = $("#event-filter");
  const number = (value) => Number(value) || 0;
  const format = (value) => new Intl.NumberFormat("id-ID").format(value);
  const money = (value) => Util.rupiah(number(value));
  const state = { filter: "all", overlay: null, opener: null };
  const statusLabels = {
    open: ["Dibuka", "open"],
    upcoming: ["Belum dibuka", "muted"],
    closed: ["Ditutup", "muted"],
    soldout: ["Habis", "warn"],
    ended: ["Event berlalu", "muted"],
  };

  /* Isi dropdown dari semua event, termasuk draft. Parameter ?event=... memilih event awal. */
  function renderFilter() {
    const events = Events.list();
    const queryEvent = new URLSearchParams(location.search).get("event");
    if (state.filter === "all" && queryEvent && events.some((event) => event.id === queryEvent)) {
      state.filter = queryEvent;
    }
    if (state.filter !== "all" && !events.some((event) => event.id === state.filter)) {
      state.filter = "all";
    }
    filter.innerHTML = '<option value="all">Semua event</option>' + events
      .map((event) => `<option value="${Util.esc(event.id)}">${Util.esc(event.nama)}${event.status === "draft" ? " (draft)" : ""}</option>`)
      .join("");
    filter.value = state.filter;
  }

  /* Render kartu berdasarkan filter aktif. Ringkasan kuota selalu menghitung semua event. */
  function render() {
    const events = Events.list();
    const eventById = new Map(events.map((event) => [event.id, event]));
    const types = DB.get("ticketTypes").filter((type) => eventById.has(type.eventId));
    const visible = types
      .filter((type) => state.filter === "all" || type.eventId === state.filter)
      .sort((a, b) => number(a.harga) - number(b.harga));
    const eventCount = new Set(visible.map((type) => type.eventId)).size;
    $("#category-count").textContent = `${visible.length} kategori di ${eventCount} event`;

    if (!visible.length) {
      list.innerHTML = `<li class="tk-empty">${types.length
        ? "Event ini belum punya kategori tiket. Klik ‘Tambah kategori’ untuk membuatnya."
        : "Belum ada kategori tiket. Klik ‘Tambah kategori’ untuk membuat yang pertama."}</li>`;
    } else {
      const maxByEvent = new Map();
      visible.forEach((type) => {
        maxByEvent.set(type.eventId, Math.max(maxByEvent.get(type.eventId) || -Infinity, number(type.harga)));
      });
      list.innerHTML = visible.map((type) => {
        const event = eventById.get(type.eventId);
        const sold = number(type.terjual);
        const quota = number(type.kuota);
        const pct = quota ? Math.min(100, Math.round((sold / quota) * 100)) : 0;
        const status = statusLabels[Tickets.status(type, event)] || statusLabels.closed;
        const soldOut = quota > 0 && sold >= quota;
        const gold = visible.filter((item) => item.eventId === type.eventId).length > 1 && number(type.harga) === maxByEvent.get(type.eventId);
        const name = Util.esc(type.nama);
        return `<li class="tk-ticket${gold ? " tk-ticket--gold" : ""}${soldOut ? " tk-ticket--full" : ""}">
          <div class="tk-ticket__main">
            <p class="tk-ticket__name"><i class="tk-dot"></i>${name}<span class="tk-status tk-status--${status[1]}">${status[0]}</span></p>
            <p class="tk-ticket__event">${Util.esc(event.nama)}</p>
            <div class="tk-meter__label"><span>Terjual</span><strong>${format(sold)} / ${format(quota)}</strong></div>
            <div class="tk-meter" role="meter" aria-label="Kuota ${name} terjual" aria-valuemin="0" aria-valuemax="${quota}" aria-valuenow="${sold}"><span style="width: ${pct}%"></span></div>
          </div>
          <div class="tk-ticket__stub"><span class="tk-price">${money(type.harga)}</span><span class="tk-status tk-status--${status[1]}">${status[0]}</span></div>
        </li>`;
      }).join("");
    }

    const capacity = types.reduce((sum, type) => sum + number(type.kuota), 0);
    const soldTotal = types.reduce((sum, type) => sum + number(type.terjual), 0);
    const pct = capacity ? Math.min(100, Math.round((soldTotal / capacity) * 100)) : 0;
    $("#total-capacity").textContent = format(capacity);
    $("#total-sold").textContent = format(soldTotal);
    const meter = $("#summary-meter");
    meter.setAttribute("aria-valuemax", String(capacity));
    meter.setAttribute("aria-valuenow", String(soldTotal));
    $("span", meter).style.width = `${pct}%`;
    $("#summary-note").textContent = capacity ? `${pct}% kapasitas telah terjual.` : "Belum ada kapasitas tiket.";
  }

  /* Hapus modal, pulihkan gulir halaman, dan kembalikan fokus keyboard ke tombol pembuka. */
  function closeModal() {
    if (!state.overlay) return;
    state.overlay.remove();
    document.body.classList.remove("tk-lock");
    if (state.opener && state.opener.isConnected) state.opener.focus();
    state.overlay = null;
    state.opener = null;
  }

  /* Tampilkan kesalahan validasi pada field terkait dan tandai field untuk aksesibilitas. */
  function showError(form, field, message) {
    const input = form.elements.namedItem(field);
    const output = $(`#error-${field}`, form);
    input.setAttribute("aria-invalid", message ? "true" : "false");
    output.textContent = message;
  }

  /* Buat modal secara dinamis. Jadwal tutup awal mengikuti waktu mulai event terpilih. */
  function openModal(opener) {
    const events = Events.list();
    if (!events.length) {
      alert("Buat event terlebih dahulu sebelum menambah kategori tiket.");
      return;
    }
    state.opener = opener;
    const selectedEvent = state.filter !== "all" ? state.filter : events[0].id;
    const event = DB.find("events", selectedEvent) || events[0];
    const startDefault = Util.toWibInput(new Date().toISOString());
    const endDefault = Util.toWibInput(event.tanggal);
    const overlay = document.createElement("div");
    overlay.className = "tk-overlay";
    overlay.innerHTML = `<section class="tk-modal" role="dialog" aria-modal="true" aria-labelledby="tk-modal-title" tabindex="-1">
      <h2 id="tk-modal-title">Tambah kategori tiket</h2>
      <p class="tk-muted">Isi detail tiket untuk event yang dipilih.</p>
      <form id="ticket-category-form" novalidate>
        <div class="tk-field"><label for="category-event">Event</label><select id="category-event" name="eventId">${events.map((item) => `<option value="${Util.esc(item.id)}"${item.id === event.id ? " selected" : ""}>${Util.esc(item.nama)}${item.status === "draft" ? " (draft)" : ""}</option>`).join("")}</select></div>
        <div class="tk-field"><label for="category-name">Nama kategori tiket</label><input id="category-name" name="nama" maxlength="40" required autocomplete="off"><span class="tk-error" id="error-nama"></span></div>
        <div class="tk-row">
          <div class="tk-field"><label for="category-price">Harga (Rp)</label><input id="category-price" name="harga" type="number" min="1" step="1" required inputmode="numeric"><span class="tk-error" id="error-harga"></span></div>
          <div class="tk-field"><label for="category-quota">Kuota</label><input id="category-quota" name="kuota" type="number" min="1" step="1" required inputmode="numeric"><span class="tk-error" id="error-kuota"></span></div>
        </div>
        <div class="tk-field"><label for="category-start">Penjualan dibuka (WIB)</label><input id="category-start" name="saleStart" type="datetime-local" value="${startDefault}" required><span class="tk-error" id="error-saleStart"></span></div>
        <div class="tk-field"><label for="category-end">Penjualan ditutup (WIB)</label><input id="category-end" name="saleEnd" type="datetime-local" value="${endDefault}" required><span class="tk-error" id="error-saleEnd"></span></div>
        <div class="tk-actions"><button class="tk-btn tk-btn--ghost" type="button" data-close>Batalkan</button><button class="tk-btn" type="submit">Simpan kategori</button></div>
      </form>
    </section>`;
    document.body.appendChild(overlay);
    document.body.classList.add("tk-lock");
    state.overlay = overlay;
    $("#category-name", overlay).focus();

    overlay.addEventListener("click", (event) => {
      if (event.target === overlay || event.target.closest("[data-close]")) closeModal();
    });
    overlay.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeModal();
      }
    });
    $("#category-event", overlay).addEventListener("change", (event) => {
      const selected = DB.find("events", event.target.value);
      if (selected) $("#category-end", overlay).value = Util.toWibInput(selected.tanggal);
    });
    $("#ticket-category-form", overlay).addEventListener("submit", submitForm);
  }

  /* Validasi form, ubah datetime-local WIB menjadi ISO, lalu simpan kategori baru. */
  function submitForm(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const eventId = String(data.get("eventId") || "");
    const selectedEvent = DB.find("events", eventId);
    const nama = String(data.get("nama") || "").trim();
    const harga = Number(data.get("harga"));
    const kuota = Number(data.get("kuota"));
    const saleStart = Util.fromWibInput(String(data.get("saleStart") || ""));
    const saleEnd = Util.fromWibInput(String(data.get("saleEnd") || ""));
    const errors = {
      nama: !nama ? "Nama kategori wajib diisi." : nama.length > 40 ? "Nama maksimal 40 karakter." : "",
      harga: !Number.isSafeInteger(harga) || harga < 1 ? "Harga harus berupa angka bulat lebih dari 0." : "",
      kuota: !Number.isSafeInteger(kuota) || kuota < 1 ? "Kuota harus berupa angka bulat lebih dari 0." : "",
      saleStart: !saleStart ? "Waktu mulai penjualan wajib diisi." : "",
      saleEnd: !saleEnd ? "Waktu tutup penjualan wajib diisi." : "",
    };
    if (!selectedEvent) errors.eventId = "Pilih event yang valid.";
    if (saleStart && saleEnd && Date.parse(saleStart) >= Date.parse(saleEnd)) errors.saleEnd = "Waktu tutup harus setelah waktu mulai.";
    if (selectedEvent && saleEnd && Date.parse(saleEnd) > Date.parse(selectedEvent.tanggal)) errors.saleEnd = "Penjualan harus ditutup sebelum event dimulai.";
    ["nama", "harga", "kuota", "saleStart", "saleEnd"].forEach((field) => showError(form, field, errors[field] || ""));
    if (errors.eventId) {
      alert(errors.eventId);
      return;
    }
    const firstInvalid = form.querySelector('[aria-invalid="true"]');
    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const rows = DB.get("ticketTypes");
    rows.push({ id: DB.uid("tkt"), eventId, nama, harga, kuota, terjual: 0, saleStart, saleEnd });
    if (!DB.set("ticketTypes", rows)) {
      alert("Kategori tidak tersimpan. Penyimpanan browser mungkin penuh.");
      return;
    }
    state.filter = eventId;
    history.replaceState(null, "", `?event=${encodeURIComponent(eventId)}`);
    renderFilter();
    render();
    closeModal();
  }

  /* Pasang event handler sekali setelah DOM siap; render pertama dilakukan di akhir. */
  function init() {
    if (!list || !filter) return;
    document.querySelectorAll("[data-add-category]").forEach((button) => {
      button.addEventListener("click", () => openModal(button));
    });
    filter.addEventListener("change", () => {
      state.filter = filter.value;
      history.replaceState(null, "", state.filter === "all" ? location.pathname : `?event=${encodeURIComponent(state.filter)}`);
      render();
    });
    window.addEventListener("storage", (event) => {
      // Perubahan localStorage dari tab lain memerlukan tampilan ulang.
      if (event.key && event.key.startsWith(DB.PREFIX)) {
        renderFilter();
        render();
      }
    });
    renderFilter();
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
})();
