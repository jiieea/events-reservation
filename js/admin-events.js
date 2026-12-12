/* admin-events.js - tampilan CRUD event di admin.html */
const AdminEvents = (() => {
    const state = {
      view: "list",
      editId: null,
      confirmId: null,
      poster: "",
      flash: null,
    };
    const FIELDS = [
      "nama",
      "kategori",
      "tanggal",
      "venue",
      "deskripsi",
      "status",
      "poster",
    ];
    const root = () => document.getElementById("admin-root");
  
    function flash(type, msg) {
      state.flash = { type, msg };
    }
  
    function listHTML() {
      const events = Events.list();
      const f = state.flash
        ? `<div class="alert alert--${state.flash.type}" role="status">${Util.esc(state.flash.msg)}</div>`
        : "";
      state.flash = null;
      const head = `<div class="page-head"><h2>Daftar event</h2><button class="btn" type="button" data-action="add">Tambah event</button></div>`;
      if (!events.length) {
        return (
          f +
          head +
          `<div class="empty"><h3>Belum ada event</h3><p>Klik "Tambah event" untuk membuat event pertama.</p></div>`
        );
      }
      const rows = events
        .map((e) => {
          const n = Events.ticketCount(e.id);
          const thumb =
            e.poster && e.poster.startsWith("data:image/")
              ? `<img class="thumb" src="${Util.esc(e.poster)}" alt="">`
              : `<span class="thumb" aria-hidden="true"></span>`;
          const actions =
            state.confirmId === e.id
              ? `<span class="confirm" role="alertdialog" aria-label="Konfirmasi hapus">Hapus event ini?${n ? ` ${n} kategori tiket ikut terhapus.` : ""}
               <button class="btn btn--sm btn--danger" type="button" data-action="confirm-delete" data-id="${Util.esc(e.id)}">Ya, hapus</button>
               <button class="btn btn--sm btn--ghost" type="button" data-action="cancel-delete">Batal</button></span>`
              : `<span class="row-actions">
               <button class="btn btn--sm btn--ghost" type="button" data-action="edit" data-id="${Util.esc(e.id)}" aria-label="Edit ${Util.esc(e.nama)}">Edit</button>
               <button class="btn btn--sm btn--danger-ghost" type="button" data-action="delete" data-id="${Util.esc(e.id)}" aria-label="Hapus ${Util.esc(e.nama)}">Hapus</button></span>`;
          return `<tr role="row" data-id="${Util.esc(e.id)}">
          <td role="cell">${thumb}</td>
          <td role="cell"><strong>${Util.esc(e.nama)}</strong><div class="mut small">${Util.esc(e.venue)}</div></td>
          <td role="cell" data-label="Kategori"><span class="badge badge--${Util.esc(e.kategori)}">${Util.esc(Util.kategoriLabel(e.kategori))}</span></td>
          <td role="cell" data-label="Waktu">${Util.esc(Util.tanggalJam(e.tanggal))}</td>
          <td role="cell" data-label="Status"><span class="badge badge--${Util.esc(e.status)}">${e.status === "published" ? "Terbit" : "Draft"}</span></td>
          <td role="cell" data-label="Kategori tiket">${n}</td>
          <td role="cell" data-label="Aksi">${actions}</td></tr>`;
        })
        .join("");
      return (
        f +
        head +
        `<div class="table-wrap"><table class="stack" role="table">
        <thead><tr role="row"><th role="columnheader">Poster</th><th role="columnheader">Event</th><th role="columnheader">Kategori</th><th role="columnheader">Waktu</th><th role="columnheader">Status</th><th role="columnheader">Tiket</th><th role="columnheader">Aksi</th></tr></thead>
        <tbody role="rowgroup">${rows}</tbody></table></div>`
      );
    }
  
    function previewHTML() {
      return state.poster
        ? `<img class="poster-preview" src="${Util.esc(state.poster)}" alt="Pratinjau poster"><button class="btn btn--sm btn--ghost" type="button" data-action="remove-poster">Hapus poster</button>`
        : "";
    }
  
    function formHTML() {
      const ex = state.editId ? DB.find("events", state.editId) : null;
      const v = ex || {
        nama: "",
        kategori: "konser",
        tanggal: "",
        venue: "",
        deskripsi: "",
        status: "published",
      };
      const opts = (list, cur, label) =>
        list
          .map(
            (x) =>
              `<option value="${x}"${x === cur ? " selected" : ""}>${label(x)}</option>`,
          )
          .join("");
      const err = (f) => `<span class="field__error" id="${f}-error"></span>`;
      return `<form id="event-form" class="panel panel--wide" novalidate>
        <h2>${ex ? "Edit event" : "Tambah event"}</h2>
        <div id="form-error" class="alert alert--error" role="alert" hidden></div>
        <div class="field"><label for="nama">Nama event</label><input id="nama" name="nama" type="text" maxlength="100" value="${Util.esc(v.nama)}" aria-describedby="nama-error">${err("nama")}</div>
        <div class="field-row">
          <div class="field"><label for="kategori">Kategori</label><select id="kategori" name="kategori" aria-describedby="kategori-error">${opts(Events.CATEGORIES, v.kategori, Util.kategoriLabel)}</select>${err("kategori")}</div>
          <div class="field"><label for="status">Status</label><select id="status" name="status" aria-describedby="status-error">${opts(Events.STATUSES, v.status, (s) => (s === "published" ? "Terbit (tampil di beranda)" : "Draft (disembunyikan)"))}</select>${err("status")}</div>
        </div>
        <div class="field"><label for="tanggal">Tanggal dan jam (WIB)</label><input id="tanggal" name="tanggal" type="datetime-local" value="${Util.esc(ex ? Util.toWibInput(ex.tanggal) : "")}" aria-describedby="tanggal-error">${err("tanggal")}</div>
        <div class="field"><label for="venue">Lokasi</label><input id="venue" name="venue" type="text" maxlength="120" value="${Util.esc(v.venue)}" aria-describedby="venue-error">${err("venue")}</div>
        <div class="field"><label for="deskripsi">Deskripsi (opsional)</label><textarea id="deskripsi" name="deskripsi" maxlength="500" aria-describedby="deskripsi-error">${Util.esc(v.deskripsi)}</textarea>${err("deskripsi")}</div>
        <div class="field"><label for="poster">Poster (opsional, maksimal 500 KB)</label><input id="poster" name="poster" type="file" accept="image/png,image/jpeg,image/webp,image/gif" aria-describedby="poster-error"><div id="poster-preview">${previewHTML()}</div>${err("poster")}</div>
        <div class="form-actions"><button class="btn" type="submit">Simpan</button><button class="btn btn--ghost" type="button" data-action="cancel-form">Batal</button></div>
      </form>`;
    }
  
    function render() {
      root().innerHTML = state.view === "list" ? listHTML() : formHTML();
      if (state.view === "form") {
        const el = document.getElementById("nama");
        if (el) el.focus();
      }
    }
  
    function setErr(field, msg) {
      const span = document.getElementById(field + "-error");
      const ctl = document.getElementById(field);
      if (span) span.textContent = msg || "";
      if (ctl) {
        if (msg) ctl.setAttribute("aria-invalid", "true");
        else ctl.removeAttribute("aria-invalid");
      }
    }
  
    function showErrors(errors, general) {
      FIELDS.forEach((f) => setErr(f, errors[f]));
      const box = document.getElementById("form-error");
      box.textContent = general || "";
      box.hidden = !general;
      const first = FIELDS.find((f) => errors[f]);
      if (first) document.getElementById(first).focus();
    }
  
    function submit(form) {
      const get = (n) => form.elements[n].value;
      const ex = state.editId ? DB.find("events", state.editId) : null;
      let tanggal = Util.fromWibInput(get("tanggal"));
      if (ex && get("tanggal") === Util.toWibInput(ex.tanggal))
        tanggal = ex.tanggal; /* tanggal tidak diubah: pertahankan nilai asli */
      const data = {
        nama: get("nama"),
        kategori: get("kategori"),
        tanggal,
        venue: get("venue"),
        deskripsi: get("deskripsi"),
        status: get("status"),
        poster: state.poster,
      };
      const res = ex ? Events.update(ex.id, data) : Events.create(data);
      if (!res.ok) {
        showErrors(res.errors || {}, res.error);
        return;
      }
      flash(
        "success",
        `Event "${res.event.nama}" berhasil ${ex ? "diperbarui" : "ditambahkan"}.`,
      );
      state.view = "list";
      state.editId = null;
      state.poster = "";
      render();
    }
  
    function onClick(e) {
      const b = e.target.closest("[data-action]");
      if (!b || !root() || !root().contains(b)) return;
      const id = b.dataset.id;
      switch (b.dataset.action) {
        case "add":
          state.view = "form";
          state.editId = null;
          state.poster = "";
          render();
          break;
        case "edit": {
          const ev = DB.find("events", id);
          if (!ev) return;
          state.view = "form";
          state.editId = id;
          state.poster = ev.poster || "";
          render();
          break;
        }
        case "cancel-form":
          state.view = "list";
          state.editId = null;
          state.poster = "";
          render();
          break;
        case "delete":
          state.confirmId = id;
          render();
          break;
        case "cancel-delete":
          state.confirmId = null;
          render();
          break;
        case "confirm-delete": {
          const res = Events.remove(id);
          state.confirmId = null;
          if (res.ok)
            flash(
              "success",
              `Event "${res.event.nama}" dihapus.${res.removedTickets ? ` ${res.removedTickets} kategori tiket ikut terhapus.` : ""}`,
            );
          else flash("error", res.error);
          render();
          break;
        }
        case "remove-poster":
          state.poster = "";
          document.getElementById("poster-preview").innerHTML = "";
          document.getElementById("poster").value = "";
          break;
      }
    }
  
    function onChange(e) {
      if (e.target.id !== "poster" || !root() || !root().contains(e.target))
        return;
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      if (!/^image\/(png|jpeg|webp|gif)$/.test(file.type)) {
        setErr("poster", "File harus berupa gambar PNG, JPG, WEBP, atau GIF.");
        e.target.value = "";
        return;
      }
      if (file.size > 500 * 1024) {
        setErr("poster", "Ukuran poster maksimal 500 KB.");
        e.target.value = "";
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        state.poster = reader.result;
        setErr("poster", "");
        document.getElementById("poster-preview").innerHTML = previewHTML();
      };
      reader.readAsDataURL(file);
    }
  
    function init() {
      if (!root() || Auth.guardRedirect("admin"))
        return; /* penjaga halaman sudah mengalihkan */
      document.addEventListener("click", onClick);
      document.addEventListener("change", onChange);
      document.addEventListener("submit", (e) => {
        if (e.target.id === "event-form") {
          e.preventDefault();
          submit(e.target);
        }
      });
      render();
    }
  
    document.addEventListener("DOMContentLoaded", init);
    return { state, render };
  })();
  