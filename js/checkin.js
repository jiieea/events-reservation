/*
 * Staff check-in: validate an e-ticket code, show its owner/event, then require
 * an explicit confirmation before marking it used. Supports manual entry and
 * optional native QR scanning when the browser provides BarcodeDetector.
 */
(() => {
  "use strict";

  const form = document.getElementById("checkin-form");
  if (!form) return;
  const codeInput = document.getElementById("checkin-code");
  const result = document.getElementById("checkin-result");
  const scanButton = document.getElementById("start-scan");
  const stopButton = document.getElementById("stop-scan");
  const scannerNote = document.getElementById("scanner-note");
  const scannerWrap = document.getElementById("scanner-wrap");
  const video = document.getElementById("scanner-video");
  const scannerSupported =
    "BarcodeDetector" in window &&
    navigator.mediaDevices &&
    navigator.mediaDevices.getUserMedia;
  const state = { ticketId: null, stream: null, timer: null, scanning: false };

  const esc = (value) => Util.esc(value || "");
  const $ = (selector, scope = document) => scope.querySelector(selector);

  function lookup(code) {
    const normalized = String(code || "")
      .trim()
      .toUpperCase();
    state.ticketId = null;
    if (!normalized) {
      showMessage("Masukkan kode e-ticket terlebih dahulu.", "error");
      return;
    }
    const ticket = DB.get("eTickets").find(
      (item) => String(item.kode || "").toUpperCase() === normalized,
    );
    if (!ticket) {
      showMessage(
        "Kode e-ticket tidak ditemukan. Periksa kembali kode yang dimasukkan.",
        "error",
      );
      return;
    }
    state.ticketId = ticket.id;
    renderTicket(ticket, ticket.checkedIn ? "used" : "valid");
  }

  function showMessage(message, kind) {
    result.innerHTML = `<p class="checkin-message checkin-message--${kind}" role="status">${esc(message)}</p>`;
  }

  function renderTicket(ticket, stateName) {
    const event = DB.find("events", ticket.eventId);
    const type = DB.find("ticketTypes", ticket.ticketTypeId);
    const eventName = event ? event.nama : ticket.namaEvent || "Event";
    const ticketName = ticket.namaKategori || (type && type.nama) || "Tiket";
    const holder = ticket.namaPemegang || "Nama pemegang tidak tersedia";
    const eventDate =
      event && Number.isFinite(Date.parse(event.tanggal))
        ? Util.tanggalLengkap(event.tanggal)
        : "Tanggal belum tersedia";
    const code = String(ticket.kode || "").toUpperCase();
    let message;
    let action = "";
    if (stateName === "used") {
      const checkedAt =
        ticket.checkedInAt && Number.isFinite(Date.parse(ticket.checkedInAt))
          ? ` pada ${Util.tanggalJam(ticket.checkedInAt)}`
          : "";
      message = `<p class="checkin-message checkin-message--used" role="status">Tiket ini sudah check-in${esc(checkedAt)}.</p>`;
    } else if (stateName === "success") {
      message =
        '<p class="checkin-message checkin-message--ok" role="status">Check-in berhasil. Tiket sudah ditandai sebagai digunakan.</p>';
    } else {
      message =
        '<p class="checkin-message checkin-message--ok" role="status">Kode valid. Cocokkan data pengunjung sebelum melanjutkan.</p>';
      action =
        '<button class="btn" type="button" data-confirm-checkin>Konfirmasi check-in</button>';
    }

    result.innerHTML = `${message}
      <article class="checkin-ticket">
        <h3>Data e-ticket</h3>
        <dl>
          <dt>Event</dt><dd>${esc(eventName)}</dd>
          <dt>Tanggal</dt><dd>${esc(eventDate)}</dd>
          <dt>Kategori</dt><dd>${esc(ticketName)}</dd>
          <dt>Pemegang</dt><dd>${esc(holder)}</dd>
          <dt>Kode</dt><dd><code>${esc(code)}</code></dd>
        </dl>
        ${action}
      </article>`;
  }

  function confirmCheckin() {
    if (!state.ticketId) return;
    const rows = DB.get("eTickets");
    const index = rows.findIndex((ticket) => ticket.id === state.ticketId);
    if (index < 0) {
      showMessage(
        "Tiket tidak ditemukan lagi. Silakan periksa kodenya kembali.",
        "error",
      );
      return;
    }
    if (rows[index].checkedIn) {
      renderTicket(rows[index], "used");
      return;
    }
    rows[index] = {
      ...rows[index],
      checkedIn: true,
      checkedInAt: new Date().toISOString(),
    };
    if (!DB.set("eTickets", rows)) {
      showMessage("Status check-in gagal disimpan. Coba lagi.", "error");
      return;
    }
    renderTicket(rows[index], "success");
  }

  async function startScanner() {
    if (!scannerSupported) {
      scannerNote.textContent =
        "Pemindaian kamera tidak didukung di browser ini. Masukkan kode secara manual.";
      return;
    }
    try {
      const detector = new BarcodeDetector({ formats: ["qr_code"] });
      state.stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: "environment" } },
        audio: false,
      });
      video.srcObject = state.stream;
      scannerWrap.hidden = false;
      scanButton.disabled = true;
      scannerNote.textContent = "Arahkan kamera ke QR e-ticket.";
      await video.play();
      state.timer = window.setInterval(async () => {
        if (state.scanning || video.readyState < 2) return;
        state.scanning = true;
        try {
          const codes = await detector.detect(video);
          if (codes.length && codes[0].rawValue) {
            codeInput.value = codes[0].rawValue;
            stopScanner();
            lookup(codes[0].rawValue);
          }
        } catch (error) {
          scannerNote.textContent =
            "QR belum terbaca. Atur posisi kamera atau masukkan kode secara manual.";
        } finally {
          state.scanning = false;
        }
      }, 350);
    } catch (error) {
      stopScanner();
      scannerNote.textContent =
        "Kamera tidak dapat dibuka. Pastikan izin kamera tersedia, atau masukkan kode manual.";
    }
  }

  function stopScanner() {
    if (state.timer) window.clearInterval(state.timer);
    state.timer = null;
    if (state.stream) state.stream.getTracks().forEach((track) => track.stop());
    state.stream = null;
    video.srcObject = null;
    scannerWrap.hidden = true;
    scanButton.disabled = false;
  }

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    lookup(codeInput.value);
  });
  result.addEventListener("click", (event) => {
    if (event.target.closest("[data-confirm-checkin]")) confirmCheckin();
  });
  codeInput.addEventListener("input", () => {
    state.ticketId = null;
    result.replaceChildren();
  });
  scanButton.addEventListener("click", startScanner);
  stopButton.addEventListener("click", stopScanner);
  window.addEventListener("pagehide", stopScanner);
  if (!scannerSupported) {
    scanButton.hidden = true;
    scannerNote.textContent =
      "Browser ini belum mendukung pemindaian QR. Kode tetap dapat diperiksa dengan mengetikkannya.";
  }
})();
