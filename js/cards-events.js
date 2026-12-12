// guard untuk jaga page tertentu
document.addEventListener("DOMContentLoaded", () => {
  if (new URLSearchParams(location.search).has("denied")) {
    document.getElementById("notice").innerHTML =
      '<div class="alert alert--error" role="alert">Anda tidak punya akses ke halaman itu.</div>';
  }

  // ambil table events yang statusnya published
  const allEvents = DB.get("events").filter((e) => e.status === "published");
  const types = DB.get("ticketTypes"); // ambil table ticketTypes
  const list = document.getElementById("event-list"); // ambil element dengan ID event-list
  const filters = document.querySelector(".category-filters"); // ambil element dengan class category-filters

  // function render events secara dinamis 
  // (jika category == all maka semua events tampil namun jikag bukan maka event akan terfilter sesuai kategori)
  function renderEvents(category = "all") {
    const events =
      category === "all"
        ? allEvents
        : allEvents.filter((e) => e.kategori === category);

    if (!events.length) {
      list.innerHTML =
        '<div class="empty"><h3>Belum ada event</h3><p>Coba pilih kategori lain.</p></div>';
      return;
    }

    list.innerHTML = events
      .map((e) => {
        const prices = types
          .filter((t) => t.eventId === e.id)
          .map((t) => t.harga);
        const from = prices.length
          ? Util.rupiah(Math.min(...prices))
          : "Belum ada tiket";
        return `
          <article class="ticket-card">
            <div class="ticket-card__body">
              <span class="badge badge--${Util.esc(e.kategori)}">
                ${Util.esc(Util.kategoriLabel(e.kategori))}
              </span>
              <h3 class="ticket-card__title">${Util.esc(e.nama)}</h3>
              <p class="ticket-card__meta">${Util.esc(Util.tanggal(e.tanggal))}</p>
              <p class="ticket-card__meta">${Util.esc(e.venue)}</p>
            </div>
            <div class="ticket-card__stub">
              <div><span class="ticket-card__label">Mulai dari</span>
                <strong>${Util.esc(from)}</strong>
              </div>
              <a class="btn btn--sm" href="event.html?id=${encodeURIComponent(e.id)}">
                Lihat tiket
              </a>
            </div>
          </article>`;
      })
      .join("");
  }

  // filter event handler
  filters.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-category]");
    if (!button) return;

    filters.querySelectorAll("button[data-category]").forEach((item) => {
      const isActive = item === button;
      item.classList.toggle("is-active", isActive);
      item.setAttribute("aria-pressed", String(isActive));
    });

    renderEvents(button.dataset.category);
  });

  renderEvents();
});
