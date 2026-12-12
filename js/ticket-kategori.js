/* tiket-kategori.js
   Logika halaman admin "Kategori tiket": tampil daftar, filter event, ringkasan kuota,
   tambah / edit / hapus kategori. Menempel ke markup yang sudah ada (tidak mengubah tampilan).

   Skrip yang harus dimuat SEBELUM file ini:
     js/storage.js, js/seed.js, js/utils.js, js/auth.js, js/events.js, js/tickets.js  (versi Hari 5)

   Jika struktur HTML berubah, cukup sesuaikan objek SEL di bawah. */
(() => {
  "use strict";

  const SEL = {
    list: "ul.categories",
    count: "section.card .card-head .muted",
    filter: 'select[aria-label="Filter event"]',
    summary: "aside.summary",
    addButtons: ".page-head .btn-primary, .summary .btn-block",
  };
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));

  /* ---------- cek skrip pendukung ---------- */
  const deps = {
    DB: typeof DB,
    Util: typeof Util,
    Auth: typeof Auth,
    Events: typeof Events,
    Tickets: typeof Tickets,
  };
  const missing = Object.keys(deps).filter((k) => deps[k] === "undefined");
  if (!missing.length && typeof Tickets.createType !== "function")
    missing.push("Tickets.createType (pakai tickets.js versi Hari 5)");
  if (missing.length) {
    console.error(
      "[tiket-kategori] Skrip pendukung belum dimuat: " + missing.join(", "),
    );
    document.addEventListener("DOMContentLoaded", () => {
      const ul = $(SEL.list);
      if (ul)
        ul.innerHTML =
          '<li class="tk-empty">Skrip pendukung belum dimuat: ' +
          missing.join(", ") +
          ". Lihat console.</li>";
    });
    return;
  }

  const esc = (s) => Util.esc(s);
  const fmt = (n) => new Intl.NumberFormat("id-ID").format(n);
  const nowWib = () => Util.toWibInput(new Date().toISOString());
  const STATUS = {
    open: ["Dibuka", "open"],
    upcoming: ["Belum dibuka", "muted"],
    closed: ["Ditutup", "muted"],
    soldout: ["Habis", "warn"],
    ended: ["Event berlalu", "muted"],
  };
  const state = {
    filter: "all",
    opener: null,
    openerKey: null,
    endTouched: false,
    modal: null,
    toastTimer: null,
  };

  /* ====================== RENDER ====================== */
  function catHTML(t, ev, gold) {
    const [label, cls] = STATUS[Tickets.status(t, ev)];
    const sold = Number(t.terjual) || 0,
      quota = Number(t.kuota) || 0;
    const pct = quota ? Math.min(100, Math.round((sold / quota) * 100)) : 0;
    const n = esc(t.nama);
    return `<li class="cat" data-id="${esc(t.id)}">
      <div class="row"><span class="name"><i class="dot ${gold ? "gold" : "blue"}"></i>${n}<small class="tk-status tk-status--${cls}">${label}</small></span><span class="price">${esc(Util.rupiah(t.harga))}</span></div>
      <div class="row muted"><span>${esc(ev.nama)}</span><span>${fmt(sold)} / ${fmt(quota)} tiket</span></div>
      <div class="bar" role="progressbar" aria-label="Terjual ${n}" aria-valuemin="0" aria-valuemax="${quota}" aria-valuenow="${sold}"><span style="width: ${pct}%"></span></div>
      <div class="cat-actions">
        <button type="button" class="tk-link" data-act="edit" data-id="${esc(t.id)}" aria-label="Edit ${n}">Edit</button>
        <button type="button" class="tk-link tk-link--danger" data-act="delete" data-id="${esc(t.id)}" aria-label="Hapus ${n}">Hapus</button>
      </div></li>`;
  }

  function renderFilter() {
    const sel = $(SEL.filter);
    if (!sel) return;
    const events = Events.list();
    if (state.filter !== "all" && !events.some((e) => e.id === state.filter))
      state.filter = "all";
    sel.innerHTML =
      '<option value="all">Semua event</option>' +
      events
        .map(
          (e) =>
            `<option value="${esc(e.id)}">${esc(e.nama)}${e.status === "draft" ? " (draft)" : ""}</option>`,
        )
        .join("");
    sel.value = state.filter;
  }

  function renderNotice() {
    const ul = $(SEL.list);
    let box = $(".tk-notice");
    if (state.filter === "all") {
      if (box) box.remove();
      return;
    }
    const ev = DB.find("events", state.filter);
    if (!ev) return;
    if (!box) {
      box = document.createElement("div");
      ul.parentNode.insertBefore(box, ul);
    }
    const r = Tickets.readiness(ev);
    box.setAttribute("role", "status");
    box.className =
      "tk-notice " + (r.ready ? "tk-notice--ok" : "tk-notice--warn");
    box.innerHTML = r.ready
      ? `Event ini sudah tersedia untuk dibeli. <a href="event.html?id=${encodeURIComponent(ev.id)}">Lihat halaman detail</a>`
      : `<strong>Event ini belum bisa dibeli pengunjung:</strong><ul>${r.reasons.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
  }

  function renderList() {
    const ul = $(SEL.list),
      events = Events.list();
    let html = "",
      total = 0,
      evCount = 0;
    events.forEach((ev) => {
      if (state.filter !== "all" && ev.id !== state.filter) return;
      const types = Tickets.forEvent(ev.id); /* urut harga naik */
      if (!types.length) return;
      evCount++;
      const max = Math.max(...types.map((t) => t.harga));
      const goldOK =
        types.filter((t) => t.harga === max).length === 1 &&
        types.length > 1; /* termahal = emas */
      types.forEach((t) => {
        total++;
        html += catHTML(t, ev, goldOK && t.harga === max);
      });
    });
    if (!total) {
      html = `<li class="tk-empty">${
        state.filter === "all"
          ? 'Belum ada kategori tiket. Klik "+ Tambah kategori" untuk membuat yang pertama.'
          : 'Event ini belum punya kategori tiket. Klik "+ Tambah kategori" agar event bisa dibeli.'
      }</li>`;
    }
    ul.innerHTML = html;
    const c = $(SEL.count);
    if (c) c.textContent = `${total} kategori di ${evCount} event`;
    renderNotice();
  }

  function renderSummary() {
    const s = $(SEL.summary);
    if (!s) return;
    const types = DB.get("ticketTypes").filter((t) =>
      DB.find("events", t.eventId),
    ); /* semua event, tidak ikut filter */
    const cap = types.reduce((a, t) => a + (Number(t.kuota) || 0), 0);
    const sold = types.reduce((a, t) => a + (Number(t.terjual) || 0), 0);
    const pct = cap ? Math.min(100, Math.round((sold / cap) * 100)) : 0;
    const big = $$(".stat .big", s);
    if (big[0]) big[0].innerHTML = `${fmt(cap)} <small>tiket</small>`;
    if (big[1]) big[1].innerHTML = `${fmt(sold)} <small>/ ${fmt(cap)}</small>`;
    const bar = $(".bar", s);
    if (bar) {
      bar.setAttribute("role", "progressbar");
      bar.setAttribute("aria-label", "Tiket terjual");
      bar.setAttribute("aria-valuemin", "0");
      bar.setAttribute("aria-valuemax", String(cap));
      bar.setAttribute("aria-valuenow", String(sold));
      const sp = $("span", bar);
      if (sp) sp.style.width = pct + "%";
    }
    const note = $(".note", s);
    if (note)
      note.textContent = cap
        ? `${pct}% kapasitas telah terjual.`
        : "Belum ada kapasitas tiket.";
  }

  function render() {
    renderFilter();
    renderList();
    renderSummary();
  }

  function setFilter(id) {
    state.filter = id || "all";
    try {
      history.replaceState(
        null,
        "",
        state.filter === "all"
          ? location.pathname
          : "?event=" + encodeURIComponent(state.filter),
      );
    } catch (e) {
      /* abaikan */
    }
  }

  /* ====================== NOTIFIKASI ====================== */
  function toast(msg, type = "success") {
    let el = $("#tk-toast");
    if (!el) {
      el = document.createElement("div");
      el.id = "tk-toast";
      el.setAttribute("role", "status");
      el.setAttribute("aria-live", "polite");
      document.body.appendChild(el);
    }
    el.className = "tk-toast tk-toast--" + type;
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(() => {
      el.hidden = true;
    }, 6000);
  }

  /* ====================== MODAL ====================== */
  function ensureModal() {
    if (state.modal) return state.modal;
    const o = document.createElement("div");
    o.className = "tk-overlay";
    o.hidden = true;
    o.innerHTML =
      '<div class="tk-modal" role="dialog" aria-modal="true" aria-labelledby="tk-title" tabindex="-1"></div>';
    document.body.appendChild(o);
    o.addEventListener("mousedown", (e) => {
      if (e.target === o) closeModal();
    });
    o.addEventListener("keydown", onModalKey);
    o.addEventListener("click", onModalClick);
    o.addEventListener("submit", (e) => {
      if (e.target.id === "tk-form") {
        e.preventDefault();
        submitForm(e.target);
      }
    });
    o.addEventListener("change", (e) => {
      if (e.target.id === "tk-f-eventId") onEventChange();
    });
    o.addEventListener("input", (e) => {
      if (e.target.id === "tk-f-saleEnd") state.endTouched = true;
    });
    state.modal = o;
    return o;
  }

  function openModal(html, opener, focusId) {
    const o = ensureModal();
    state.opener = opener || document.activeElement;
    const op =
      state.opener; /* tombol di dalam daftar akan hilang saat dirender ulang: catat "alamat"-nya */
    state.openerKey =
      op && op.dataset && op.dataset.act && op.dataset.id
        ? `[data-act="${op.dataset.act}"][data-id="${op.dataset.id.replace(/"/g, "")}"]`
        : null;
    $(".tk-modal", o).innerHTML = html;
    o.hidden = false;
    document.body.classList.add("tk-lock");
    const f =
      (focusId && document.getElementById(focusId)) || $(".tk-modal", o);
    f.focus();
  }

  function closeModal() {
    if (!state.modal || state.modal.hidden) return;
    state.modal.hidden = true;
    document.body.classList.remove("tk-lock");
    const back =
      (state.opener && document.body.contains(state.opener) && state.opener) ||
      (state.openerKey &&
        $(
          SEL.list + " " + state.openerKey,
        )) /* baris yang sama setelah render ulang */ ||
      $(SEL.addButtons);
    if (back && back.focus) back.focus();
    state.opener = null;
    state.openerKey = null;
  }

  function onModalKey(e) {
    if (e.key === "Escape") {
      e.preventDefault();
      closeModal();
      return;
    }
    if (e.key !== "Tab") return;
    const items = $$(
      "a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled])",
      state.modal,
    );
    if (!items.length) return;
    const first = items[0],
      last = items[items.length - 1];
    if (
      !state.modal.contains(document.activeElement) ||
      document.activeElement === $(".tk-modal", state.modal)
    ) {
      e.preventDefault();
      first.focus();
    } else if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }

  function onModalClick(e) {
    const b = e.target.closest("[data-act]");
    if (!b) return;
    if (b.dataset.act === "close") closeModal();
    else if (b.dataset.act === "start-now") {
      document.getElementById("tk-f-saleStart").value = nowWib();
      setErr("saleStart", "");
    } else if (b.dataset.act === "confirm-yes") doDelete(b.dataset.id);
  }

  /* ====================== FORM TAMBAH / EDIT ====================== */
  const FIELDS = ["eventId", "nama", "harga", "kuota", "saleStart", "saleEnd"];
  const err = (f) => `<span class="tk-error" id="tk-err-${f}"></span>`;

  function formHTML(existing, eventId) {
    const events = Events.list(),
      ev = DB.find("events", eventId);
    const v = existing
      ? {
          nama: existing.nama,
          harga: existing.harga,
          kuota: existing.kuota,
          start: Util.toWibInput(existing.saleStart),
          end: Util.toWibInput(existing.saleEnd),
        }
      : {
          nama: "",
          harga: "",
          kuota: "",
          start: nowWib(),
          end: Util.toWibInput(ev.tanggal),
        };
    const opts = events
      .map(
        (e) =>
          `<option value="${esc(e.id)}"${e.id === eventId ? " selected" : ""}>${esc(e.nama)}${e.status === "draft" ? " (draft)" : ""}</option>`,
      )
      .join("");
    return `<form id="tk-form" novalidate data-edit="${existing ? esc(existing.id) : ""}">
      <h2 id="tk-title">${existing ? "Edit kategori tiket" : "Tambah kategori tiket"}</h2>
      <div class="tk-alert" id="tk-err-general" role="alert" hidden></div>
      <div class="tk-field"><label for="tk-f-eventId">Event</label>
        <select id="tk-f-eventId" name="eventId"${existing ? " disabled" : ""}>${opts}</select>${err("eventId")}</div>
      <div class="tk-field"><label for="tk-f-nama">Nama kategori</label>
        <input id="tk-f-nama" name="nama" type="text" maxlength="50" placeholder="Contoh: Regular" value="${esc(v.nama)}">${err("nama")}</div>
      <div class="tk-row">
        <div class="tk-field"><label for="tk-f-harga">Harga (Rp)</label>
          <input id="tk-f-harga" name="harga" type="number" inputmode="numeric" min="0" step="1" value="${esc(v.harga)}">${err("harga")}</div>
        <div class="tk-field"><label for="tk-f-kuota">Kuota</label>
          <input id="tk-f-kuota" name="kuota" type="number" inputmode="numeric" min="1" step="1" value="${esc(v.kuota)}">${err("kuota")}</div>
      </div>
      <div class="tk-field"><label for="tk-f-saleStart">Penjualan dibuka (WIB)</label>
        <input id="tk-f-saleStart" name="saleStart" type="datetime-local" value="${esc(v.start)}">
        <div><button type="button" class="tk-btn tk-btn--sm tk-btn--ghost" data-act="start-now">Buka sekarang</button></div>${err("saleStart")}</div>
      <div class="tk-field"><label for="tk-f-saleEnd">Penjualan ditutup (WIB)</label>
        <input id="tk-f-saleEnd" name="saleEnd" type="datetime-local" value="${esc(v.end)}">
        <span class="tk-hint">Paling lambat saat event dimulai.</span>${err("saleEnd")}</div>
      <div class="tk-actions"><button type="button" class="tk-btn tk-btn--ghost" data-act="close">Batal</button><button type="submit" class="tk-btn tk-btn--primary">Simpan</button></div>
    </form>`;
  }

  function openForm(opener, id) {
    const events = Events.list();
    if (!events.length) {
      toast(
        "Buat event dulu di menu Event sebelum menambah kategori tiket.",
        "error",
      );
      return;
    }
    const existing = id ? DB.find("ticketTypes", id) : null;
    if (id && !existing) {
      toast("Kategori tidak ditemukan. Muat ulang halaman.", "error");
      render();
      return;
    }
    const eventId = existing
      ? existing.eventId
      : state.filter !== "all"
        ? state.filter
        : (events.find((e) => e.status === "published") || events[0]).id;
    state.endTouched = false;
    openModal(formHTML(existing, eventId), opener, "tk-f-nama");
  }

  function onEventChange() {
    /* ganti event pada form tambah: waktu tutup ikut waktu event (jika belum diubah manual) */
    if (state.endTouched) return;
    const ev = DB.find("events", document.getElementById("tk-f-eventId").value);
    if (ev)
      document.getElementById("tk-f-saleEnd").value = Util.toWibInput(
        ev.tanggal,
      );
  }

  function setErr(f, msg) {
    const s = document.getElementById("tk-err-" + f),
      c = document.getElementById("tk-f-" + f);
    if (s) s.textContent = msg || "";
    if (c) {
      if (msg) {
        c.setAttribute("aria-invalid", "true");
        c.setAttribute("aria-describedby", "tk-err-" + f);
      } else {
        c.removeAttribute("aria-invalid");
        c.removeAttribute("aria-describedby");
      }
    }
  }

  function showErrors(errors, general) {
    FIELDS.forEach((f) => setErr(f, errors[f]));
    const g = document.getElementById("tk-err-general");
    g.textContent = general || "";
    g.hidden = !general;
    const first = FIELDS.find((f) => errors[f]);
    if (first) document.getElementById("tk-f-" + first).focus();
  }

  function submitForm(form) {
    const g = (n) => form.elements[n].value;
    const existing = form.dataset.edit
      ? DB.find("ticketTypes", form.dataset.edit)
      : null;
    const eventId = existing ? existing.eventId : g("eventId");
    if (!eventId)
      return showErrors({ eventId: "Pilih event terlebih dahulu." });
    let saleStart = Util.fromWibInput(g("saleStart")),
      saleEnd = Util.fromWibInput(g("saleEnd"));
    if (existing && g("saleStart") === Util.toWibInput(existing.saleStart))
      saleStart = existing.saleStart; /* tidak diubah: pertahankan nilai asli */
    if (existing && g("saleEnd") === Util.toWibInput(existing.saleEnd))
      saleEnd = existing.saleEnd;
    const data = {
      nama: g("nama"),
      harga: g("harga"),
      kuota: g("kuota"),
      saleStart,
      saleEnd,
    };
    const res = existing
      ? Tickets.updateType(existing.id, data)
      : Tickets.createType(eventId, data);
    if (!res.ok) return showErrors(res.errors || {}, res.error);
    if (state.filter !== "all" && state.filter !== eventId)
      setFilter(eventId); /* tampilkan event tempat kategori disimpan */
    render();
    closeModal();
    toast(
      `Kategori "${res.type.nama}" berhasil ${existing ? "diperbarui" : "ditambahkan"}.`,
    );
  }

  /* ====================== HAPUS ====================== */
  function confirmDelete(opener, id) {
    const t = DB.find("ticketTypes", id);
    if (!t) {
      render();
      return;
    }
    const ev = DB.find("events", t.eventId);
    openModal(
      `<div id="tk-confirm"><h2 id="tk-title">Hapus kategori tiket?</h2>
      <p>Kategori <strong>${esc(t.nama)}</strong>${ev ? " di <strong>" + esc(ev.nama) + "</strong>" : ""} akan dihapus. Tindakan ini tidak bisa dibatalkan.</p>
      <div class="tk-actions"><button type="button" class="tk-btn tk-btn--ghost" data-act="close">Batal</button>
      <button type="button" class="tk-btn tk-btn--danger" data-act="confirm-yes" data-id="${esc(id)}">Ya, hapus</button></div></div>`,
      opener,
    );
  }

  function doDelete(id) {
    const res = Tickets.removeType(id);
    render();
    closeModal();
    toast(
      res.ok ? `Kategori "${res.type.nama}" dihapus.` : res.error,
      res.ok ? "success" : "error",
    );
  }

  /* ====================== INIT ====================== */
  function init() {
    if (typeof Auth.migrate === "function") Auth.migrate();
    if (typeof seedData === "function") seedData();
    if (Auth.guardRedirect("admin")) {
      Auth.guard("admin");
      return;
    } /* hanya admin */

    const ul = $(SEL.list);
    if (!ul) {
      console.error(
        "[tiket-kategori] Elemen daftar tidak ditemukan: " + SEL.list,
      );
      return;
    }
    const want = new URLSearchParams(location.search).get("event");
    if (want && Events.findVisible(want)) state.filter = want;

    $$(SEL.addButtons).forEach((b) =>
      b.addEventListener("click", () => openForm(b)),
    );
    ul.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      if (b.dataset.act === "edit") openForm(b, b.dataset.id);
      else if (b.dataset.act === "delete") confirmDelete(b, b.dataset.id);
    });
    const sel = $(SEL.filter);
    if (sel)
      sel.addEventListener("change", () => {
        setFilter(sel.value);
        render();
      });
    window.addEventListener("storage", (e) => {
      if (e.key && e.key.indexOf(DB.PREFIX) === 0) render();
    }); /* data berubah di tab lain */
    render();
  }
  document.addEventListener("DOMContentLoaded", init);
})();
