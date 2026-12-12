/* layout.js - navbar & footer dipakai bersama semua halaman. Menu mengikuti status login. */
// nama brand
const APP_NAME = "Panggung";

// function untuk inisiasi navbar
function buildNav(user, page) {
  // default navigation sebelum user login , tampilannya hanya Beranda dan tiket saya
  const items = [{ href: "index.html", label: "Beranda" }];
  // jika admin yang login , tampilkan admin dan check in
  if (user && user.role === "admin") {   // jika user bernilai true dan user.role bernilai admin
    // klo usernya true dan rolenya admin
    items.push(
      { href: "admin.html", label: "Admin" },
      { href: "checkin.html", label: "Check-in" },
    );
  } else if (user && user.role === "visitor") {
    // jika rolenya visitor maka tiket saya akan muncul
    items.push({ href: "my-tickets.html", label: "Tiket saya" });
  }
  // variable link me-return tag anchor untuk setiap nav link
  const link = (i, extra = "") =>
    `<a class="nav__link${extra}" href="${i.href}"${i.href === page ? ' aria-current="page"' : ""}>${i.label}</a>`;
  let html = items.map((i) => link(i)).join("");
  // jika user login (admin / visitor) maka nama user akan muncul serta tombol logout , otherwise button login akan muncul
  if (user) {
    html +=
      `<span class="nav__user">Halo, ${Util.esc(user.nama.split(" ")[0])}</span>` +
      `<button class="nav__link nav__btn" type="button" id="btn-logout">Keluar</button>`;
  } else {
    html += link({ href: "login.html", label: "Masuk" }, " nav__link--cta");
  }
  return html;
}

// buat render navbar , function ini panggil function builNav();
function renderLayout() {
  if (typeof Auth !== "undefined") Auth.migrate();
  if (typeof seedData === "function") seedData();

  const page = location.pathname.split("/").pop() || "index.html";
  const user = typeof Auth !== "undefined" ? Auth.current() : null;
 
  // render navigation bar di variable header , variabel header mengambil element dengan ID app-header
  const header = document.getElementById("app-header");
  if (header) {
    header.innerHTML = `
      <a class="skip-link" href="#main">Lewati ke konten</a>
      <header class="site-header">
        <div class="container site-header__inner">
          <div class="nav-container">
          <a class="brand-logo" href="index.html">P</a>
          <a class="brand" href="index.html">${APP_NAME}</a></div>
          <button class="nav-toggle" type="button" aria-expanded="false" aria-controls="site-nav">Menu</button>
          <nav id="site-nav" class="nav" aria-label="Menu utama">${buildNav(user, page)}</nav>
        </div>
      </header>`;

    const btn = header.querySelector(".nav-toggle");
    const nav = header.querySelector(".nav");
    // event handeler untuk navigation toggle
    btn.addEventListener("click", () => {
      const open = nav.classList.toggle("nav--open");
      btn.setAttribute("aria-expanded", String(open));
      btn.textContent = open ? "Tutup" : "Menu";
    });
    const out = header.querySelector("#btn-logout");
    if (out)
      out.addEventListener("click", () => {
        Auth.logout();
        Auth.go("index.html");
      });
  }

  const footer = document.getElementById("app-footer");
  // jika footer bernilai true atau footer ada maka footer akan terender.
  if (footer) {
    footer.innerHTML = `
      <footer class="site-footer">
        <div class="container site-footer__inner">
          <span>&copy; ${new Date().getFullYear()} ${APP_NAME}.all rights reserved.</span>
        </div>
      </footer>`;
  }
}

document.addEventListener("DOMContentLoaded", renderLayout);
