/*
 * Homepage ticket sale countdown.
 * Selects the soonest future sale for a published event. If no future sale is
 * scheduled, it shows an available sale as open; if neither exists, it shows
 * a no-schedule message. Times are read from ticketTypes.saleStart/saleEnd,
 * which are ISO timestamps (the admin form converts WIB input to ISO).
 */
document.addEventListener("DOMContentLoaded", () => {
  const panel = document.querySelector(".countdown");
  const label = document.getElementById("countdown-label");
  const timer = document.getElementById("ticket-countdown");
  const detail = document.getElementById("countdown-detail");
  const units = document.getElementById("countdown-units");
  const link = document.getElementById("countdown-link");
  if (!panel || !label || !timer || !detail || !units || !link) return;

  const digits = {
    days: timer.querySelector("[data-days]"),
    hours: timer.querySelector("[data-hours]"),
    minutes: timer.querySelector("[data-minutes]"),
    seconds: timer.querySelector("[data-seconds]"),
  };

  function schedules(now) {
    const events = DB.get("events").filter((event) => {
      return event.status === "published" && Date.parse(event.tanggal) > now;
    });
    const eventById = new Map(events.map((event) => [event.id, event]));
    const available = DB.get("ticketTypes")
      .filter((ticket) => {
        const event = eventById.get(ticket.eventId);
        const start = Date.parse(ticket.saleStart);
        const end = Date.parse(ticket.saleEnd);
        const quota = Number(ticket.kuota) || 0;
        const sold = Number(ticket.terjual) || 0;
        return (
          event &&
          Number.isFinite(start) &&
          Number.isFinite(end) &&
          end > now &&
          start < end &&
          quota > sold
        );
      })
      .map((ticket) => ({ ticket, event: eventById.get(ticket.eventId) }));

    const upcoming = available
      .filter(({ ticket }) => Date.parse(ticket.saleStart) > now)
      .sort(
        (a, b) =>
          Date.parse(a.ticket.saleStart) - Date.parse(b.ticket.saleStart),
      );
    if (upcoming.length) return { item: upcoming[0], isUpcoming: true };

    const open = available
      .filter(({ ticket }) => Date.parse(ticket.saleStart) <= now)
      .sort(
        (a, b) => Date.parse(a.ticket.saleEnd) - Date.parse(b.ticket.saleEnd),
      );
    return open.length ? { item: open[0], isUpcoming: false } : null;
  }

  function showEmpty() {
    label.textContent = "Belum ada jadwal war tiket.";
    detail.textContent = "Jadwal pembukaan tiket akan muncul di sini.";
    timer.hidden = true;
    units.hidden = true;
    link.hidden = true;
  }

  function showTime(remainingMs) {
    const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
    const days = Math.floor(totalSeconds / 86400);
    const hours = Math.floor((totalSeconds % 86400) / 3600);
    const minutes = Math.floor((totalSeconds % 3600) / 60);
    const seconds = totalSeconds % 60;
    digits.days.textContent = String(days).padStart(2, "0");
    digits.hours.textContent = String(hours).padStart(2, "0");
    digits.minutes.textContent = String(minutes).padStart(2, "0");
    digits.seconds.textContent = String(seconds).padStart(2, "0");
    timer.setAttribute(
      "aria-label",
      `${days} hari, ${hours} jam, ${minutes} menit, ${seconds} detik`,
    );
    timer.hidden = false;
    units.hidden = false;
  }

  function render() {
    const now = Date.now();
    const schedule = schedules(now);
    if (!schedule) {
      showEmpty();
      return;
    }

    const { ticket, event } = schedule.item;
    const eventUrl = `event.html?id=${encodeURIComponent(event.id)}`;
    link.href = eventUrl;
    link.hidden = false;
    detail.textContent = `${event.nama} · ${Util.tanggalJam(ticket.saleStart)}`;

    if (schedule.isUpcoming) {
      label.textContent = `War tiket ${ticket.nama} dibuka dalam`;
      showTime(Date.parse(ticket.saleStart) - now);
    } else {
      label.textContent = `War tiket ${ticket.nama} sedang dibuka`;
      showTime(0);
    }
  }

  render();
  window.setInterval(render, 1000);
  window.addEventListener("storage", (event) => {
    if (event.key && event.key.startsWith(DB.PREFIX)) render();
  });
});
