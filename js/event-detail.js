/* event-detail.js - halaman detail event: baca ?id= dari URL, tampilkan event + kategori tiket + pilihan jumlah */
const EventDetail = (() => {
    const state = { event: null, types: [], qty: {} };
    const root = () => document.getElementById("detail-root");
    const STATUS_TEXT = {
      closed: "Penjualan ditutup",
      soldout: "Habis",
      ended: "Event telah berlalu",
    };
  
    function notFound(title, msg) {
      document.title = title + " - " + APP_NAME;
      root().innerHTML = `<div class="empty"><h1 style="font-size:1.6rem">${Util.esc(title)}</h1><p>${Util.esc(msg)}</p><a class="btn" href="index.html">Kembali ke beranda</a></div>`;
    }
  
    function infoHTML(e, ended) {
      const poster =
        e.poster && /^data:image\//.test(e.poster)
          ? `<img class="detail__poster" src="${Util.esc(e.poster)}" alt="Poster ${Util.esc(e.nama)}">`
          : "";
      const draft =
        e.status === "draft"
          ? `<div class="alert alert--error" role="status">Event ini masih Draft dan hanya terlihat oleh admin.</div>`
          : "";
      return `<article class="detail__info">
        <a class="back" href="index.html">Kembali ke beranda</a>
        ${draft}${poster}
        <p class="detail__badges"><span class="badge badge--${Util.esc(e.kategori)}">${Util.esc(Util.kategoriLabel(e.kategori))}</span>${ended ? ' <span class="badge badge--muted">Event telah berlalu</span>' : ""}</p>
        <h1>${Util.esc(e.nama)}</h1>
        <dl class="meta">
          <dt>Waktu</dt><dd>${Util.esc(Util.tanggalLengkap(e.tanggal))}</dd>
          <dt>Lokasi</dt><dd>${Util.esc(e.venue)}</dd>
        </dl>
        ${e.deskripsi ? `<p class="detail__desc">${Util.esc(e.deskripsi)}</p>` : ""}
      </article>`;
    }
  
    function summary() {
      let total = 0,
        count = 0;
      state.types.forEach((t) => {
        const q = state.qty[t.id] || 0;
        total += q * t.harga;
        count += q;
      });
      return { total, count };
    }
  
    function tierHTML(t) {
      const st = Tickets.status(t, state.event);
      const q = state.qty[t.id] || 0,
        max = Tickets.maxQty(t);
      const n = Util.esc(t.nama);
      let side = "",
        sub;
      if (st === "open") {
        sub = `<span class="mut small">Sisa ${Tickets.sisa(t)} tiket</span>`;
        side = `<div class="qty" role="group" aria-label="Jumlah ${n}">
          <button class="qty__btn" type="button" data-action="dec" data-id="${Util.esc(t.id)}" aria-label="Kurangi ${n}"${q <= 0 ? " disabled" : ""}>&minus;</button>
          <span class="qty__val" aria-live="polite">${q}</span>
          <button class="qty__btn" type="button" data-action="inc" data-id="${Util.esc(t.id)}" aria-label="Tambah ${n}"${q >= max ? " disabled" : ""}>+</button></div>`;
      } else {
        sub = `<span class="badge badge--muted">${st === "upcoming" ? "Dibuka " + Util.esc(Util.tanggalJam(t.saleStart)) : STATUS_TEXT[st]}</span>`;
      }
      return `<li class="tier${st === "open" ? "" : " tier--off"}" data-id="${Util.esc(t.id)}">
        <div class="tier__main"><strong>${n}</strong>${sub}</div>
        <div class="tier__side"><span class="tier__price">${Util.esc(Util.rupiah(t.harga))}</span>${side}</div></li>`;
    }
  
    function buyHTML() {
      const { total, count } = summary();
      const list = state.types.length
        ? `<ul class="tiers">${state.types.map(tierHTML).join("")}</ul>`
        : `<p class="mut">Tiket untuk event ini belum tersedia.</p>`;
      return `<h2 id="buy-title">Pilih tiket</h2>
        <div id="buy-error" class="alert alert--error" role="alert" hidden></div>
        ${list}
        <div class="buy__total"><div><span class="mut small">${count} tiket</span><strong class="buy__sum">${Util.esc(Util.rupiah(total))}</strong></div>
          <button class="btn" type="button" data-action="checkout"${count ? "" : " disabled"}>Lanjut ke checkout</button></div>`;
    }
  
    function renderBuy(focus) {
      document.getElementById("buy").innerHTML = buyHTML();
      if (focus) {
        const el = document.querySelector(
          `[data-action="${focus.action}"][data-id="${focus.id}"]`,
        );
        if (el && !el.disabled) el.focus();
        else {
          const o = document.querySelector(
            `[data-action="${focus.action === "inc" ? "dec" : "inc"}"][data-id="${focus.id}"]`,
          );
          if (o) o.focus();
        }
      }
    }
  
    function onClick(e) {
      const b = e.target.closest("[data-action]");
      if (!b || !state.event || !root().contains(b)) return;
      const id = b.dataset.id,
        t = state.types.find((x) => x.id === id);
      if (b.dataset.action === "inc" && t) {
        state.qty[id] = Math.min(Tickets.maxQty(t), (state.qty[id] || 0) + 1);
        renderBuy({ action: "inc", id });
      } else if (b.dataset.action === "dec" && t) {
        state.qty[id] = Math.max(0, (state.qty[id] || 0) - 1);
        renderBuy({ action: "dec", id });
      } else if (b.dataset.action === "checkout") {
        const items = Object.entries(state.qty)
          .filter(([, q]) => q > 0)
          .map(([ticketTypeId, qty]) => ({ ticketTypeId, qty }));
        const res = Tickets.validateCart(state.event.id, items);
        if (!res.ok) {
          /* data berubah sejak halaman dibuka (mis. kuota habis): segarkan tampilan dan jelaskan */
          state.types = Tickets.forEvent(state.event.id);
          state.types.forEach((x) => {
            if (
              (state.qty[x.id] || 0) > Tickets.maxQty(x) ||
              Tickets.status(x, state.event) !== "open"
            )
              state.qty[x.id] = Math.min(
                state.qty[x.id] || 0,
                Tickets.status(x, state.event) === "open" ? Tickets.maxQty(x) : 0,
              );
          });
          renderBuy();
          const box = document.getElementById("buy-error");
          box.textContent = res.errors.join(" ");
          box.hidden = false;
          return;
        }
        Tickets.saveCart(state.event.id, items);
        Auth.go(
          Auth.current() ? "checkout.html" : "login.html?next=checkout.html",
        );
      }
    }
  
    function init() {
      if (!root()) return;
      const id = new URLSearchParams(location.search).get("id");
      if (!id)
        return notFound(
          "Event belum dipilih",
          "Pilih event dari beranda untuk melihat detailnya.",
        );
      const e = Events.findVisible(id);
      if (!e)
        return notFound(
          "Event tidak ditemukan",
          "Event yang Anda cari tidak ada atau sudah tidak tersedia.",
        );
      state.event = e;
      state.types = Tickets.forEvent(e.id);
      state.qty = {};
      document.title = e.nama + " - " + APP_NAME;
      const ended = Date.parse(e.tanggal) <= Date.now();
      root().innerHTML = `<div class="detail">${infoHTML(e, ended)}<aside class="box buy" id="buy" aria-labelledby="buy-title"></aside></div>`;
      renderBuy();
      document.addEventListener("click", onClick);
    }
  
    document.addEventListener("DOMContentLoaded", init);
    return { state };
  })();
  