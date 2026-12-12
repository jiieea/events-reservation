/* dashboard.js - ringkasan angka & kuota per kategori (data dibaca langsung dari localStorage) */
const Dashboard = (() => {
  const state = { eventId: null };
  const root = () => document.getElementById("dash-root");

  function numbers() {
    const tickets = DB.get("ticketTypes");
    return [
      [
        "Event aktif",
        DB.get("events").filter((e) => e.status === "published").length,
      ],
      ["Kategori tiket", tickets.length],
      [
        "Tiket terjual",
        tickets.reduce((s, t) => s + (Number(t.terjual) || 0), 0),
      ],
      ["Sudah check-in", DB.get("eTickets").filter((t) => t.checkedIn).length],
    ];
  }

  function quotaRows() {
    if (!state.eventId) return "";
    const types = DB.where("ticketTypes", (t) => t.eventId === state.eventId);
    if (!types.length) {
      return `<tr><td colspan="3"><span class="mut">Event ini belum punya kategori tiket. Tambahkan di menu <a href="admin-tiket.html">Kategori tiket</a>.</span></td></tr>`;
    }
    return types
      .map((t) => {
        const sold = Number(t.terjual) || 0,
          quota = Number(t.kuota) || 0;
        const pct = quota ? Math.min(100, Math.round((sold / quota) * 100)) : 0;
        return `<tr><td>${Util.esc(t.nama)}</td><td>${sold} / ${quota}</td>
          <td><div class="bar" role="progressbar" aria-label="Terjual ${Util.esc(t.nama)}" aria-valuemin="0" aria-valuemax="${quota}" aria-valuenow="${sold}"><div class="bar__fill" style="width:${pct}%"></div></div></td></tr>`;
      })
      .join("");
  }

  function render() {
    const events = Events.list();
    if (!state.eventId || !events.some((e) => e.id === state.eventId)) {
      const first = events.find((e) => e.status === "published") || events[0];
      state.eventId = first ? first.id : null;
    }
    const stats = numbers()
      .map(
        ([l, v]) =>
          `<div class="stat"><p class="stat__label">${l}</p><p class="stat__value">${v}</p></div>`,
      )
      .join("");
    const options = events
      .map(
        (e) =>
          `<option value="${Util.esc(e.id)}"${e.id === state.eventId ? " selected" : ""}>${Util.esc(e.nama)}${e.status === "draft" ? " (draft)" : ""}</option>`,
      )
      .join("");

    const quota = events.length
      ? `<div class="box__head"><h2 id="kuota-title">Kuota per kategori</h2>
             <div class="field field--inline"><label for="dash-event">Event</label><select id="dash-event">${options}</select></div></div>
           <div class="table-wrap"><table class="quota"><thead><tr><th>Kategori</th><th>Terjual / kuota</th><th><span class="sr-only">Progres</span></th></tr></thead>
           <tbody id="quota-body">${quotaRows()}</tbody></table></div>`
      : `<div class="box__head"><h2 id="kuota-title">Kuota per kategori</h2></div>
           <div class="empty"><h3>Belum ada event</h3><p>Buat event dulu di menu <a href="admin-event.html">Event</a>.</p></div>`;

    root().innerHTML = `
        <div class="stats">${stats}</div>
        <div class="dash">
          <section class="box" aria-labelledby="kuota-title">${quota}</section>
          <section class="box" aria-labelledby="ci-title">
            <h2 id="ci-title">Check-in cepat</h2>
            <div class="field" style="margin-top:12px"><label for="ci-kode">Kode e-ticket</label>
              <input id="ci-kode" type="text" placeholder="EVT-XXXX-XXXX" disabled aria-describedby="ci-hint"></div>
            <button class="btn" type="button" disabled>Validasi kode</button>
            <p class="hint" id="ci-hint" style="margin-top:12px">Validasi kode aktif pada Hari 12.</p>
          </section>
        </div>`;
  }

  function init() {
    if (!root() || Auth.guardRedirect("admin")) return;
    document.addEventListener("change", (e) => {
      if (e.target.id !== "dash-event") return;
      state.eventId = e.target.value;
      document.getElementById("quota-body").innerHTML = quotaRows();
    });
    render();
  }

  document.addEventListener("DOMContentLoaded", init);
  return { state, render };
})();
