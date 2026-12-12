/* auth.js - register, login, logout, session, dan penjaga halaman (role admin / visitor).
   Catatan: ini simulasi untuk tugas kuliah. Karena semua data ada di browser,
   keamanan sebenarnya hanya bisa dicapai dengan server. */
const Auth = {
  SESSION_KEY: DB.PREFIX + "session", //evt_session
  ITER: 1000,

  /* ---------- SHA-256 (JavaScript murni, sinkron) ---------- */
  sha256(str) {
    if (!this._c) {
      const primes = [];
      for (let n = 2; primes.length < 64; n++)
        if (primes.every((p) => n % p)) primes.push(n);
      const frac = (x) => Math.floor((x - Math.floor(x)) * 4294967296);
      this._c = {
        K: primes.map((p) => frac(Math.cbrt(p))),
        H0: primes.slice(0, 8).map((p) => frac(Math.sqrt(p))),
      };
    }
    const { K } = this._c;
    const bytes = Array.from(unescape(encodeURIComponent(str)), (ch) =>
      ch.charCodeAt(0),
    );
    const bits = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    const hi = Math.floor(bits / 4294967296),
      lo = bits >>> 0;
    [hi, lo].forEach((v) =>
      bytes.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255),
    );

    const rotr = (x, n) => (x >>> n) | (x << (32 - n));
    let H = this._c.H0.slice();
    for (let o = 0; o < bytes.length; o += 64) {
      const w = new Array(64);
      for (let i = 0; i < 16; i++)
        w[i] =
          (bytes[o + 4 * i] << 24) |
          (bytes[o + 4 * i + 1] << 16) |
          (bytes[o + 4 * i + 2] << 8) |
          bytes[o + 4 * i + 3];
      for (let i = 16; i < 64; i++) {
        const s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        const s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = H;
      for (let i = 0; i < 64; i++) {
        const t1 =
          (h +
            (rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25)) +
            ((e & f) ^ (~e & g)) +
            K[i] +
            w[i]) |
          0;
        const t2 =
          ((rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22)) +
            ((a & b) ^ (a & c) ^ (b & c))) |
          0;
        h = g;
        g = f;
        f = e;
        e = (d + t1) | 0;
        d = c;
        c = b;
        b = a;
        a = (t1 + t2) | 0;
      }
      H = [
        H[0] + a,
        H[1] + b,
        H[2] + c,
        H[3] + d,
        H[4] + e,
        H[5] + f,
        H[6] + g,
        H[7] + h,
      ].map((x) => x | 0);
    }
    return H.map((x) => (x >>> 0).toString(16).padStart(8, "0")).join("");
  },

  makeSalt() {
    const a = new Uint8Array(8);
    if (typeof crypto !== "undefined" && crypto.getRandomValues)
      crypto.getRandomValues(a);
    else for (let i = 0; i < 8; i++) a[i] = Math.floor(Math.random() * 256);
    return Array.from(a, (b) => b.toString(16).padStart(2, "0")).join("");
  },

  hashPassword(pw, salt) { 
    let h = this.sha256(salt + ":" + pw);
    for (let i = 1; i < this.ITER; i++) h = this.sha256(h + salt);
    return h;
  },

  normEmail(e) {
    return String(e || "")
      .trim()
      .toLowerCase();
  },

  makeUser(base, password) {
    const salt = this.makeSalt();
    return {
      ...base,
      email: this.normEmail(base.email),
      salt,
      passwordHash: this.hashPassword(password, salt),
    };
  },

  publicUser(u) {
    return { id: u.id, nama: u.nama, email: u.email, role: u.role };
  },

  /* Data lama (Hari 1-2) menyimpan password polos: ubah jadi hash. */
  migrate() {
    const users = DB.get("users");
    let changed = false;
    users.forEach((u) => {
      if (u.password && !u.passwordHash) {
        u.salt = this.makeSalt();
        u.passwordHash = this.hashPassword(u.password, u.salt);
        delete u.password;
        changed = true;
      }
    });
    if (changed) DB.set("users", users);
    return changed;
  },

  /* ---------- register / login / logout ---------- */
  register({ nama, email, password }) {
    const errors = {};
    nama = String(nama || "").trim();
    email = this.normEmail(email);
    password = String(password || "");
    if (nama.length < 2) errors.nama = "Nama minimal 2 karakter.";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
      errors.email = "Format email tidak valid.";
    else if (DB.where("users", (u) => this.normEmail(u.email) === email).length)
      errors.email = "Email sudah terdaftar.";
    if (password.length < 6) errors.password = "Kata sandi minimal 6 karakter.";
    if (Object.keys(errors).length) return { ok: false, errors };

    /* Role selalu visitor: admin hanya dari data seed. */
    const u = DB.insert(
      "users",
      this.makeUser({ nama, email, role: "visitor" }, password),
    );
    return { ok: true, user: this.publicUser(u) };
  },

  login(email, password) {
    const fail = { ok: false, error: "Email atau kata sandi salah." };
    const u = DB.where(
      "users",
      (x) => this.normEmail(x.email) === this.normEmail(email),
    )[0];
    if (!u || !u.passwordHash) return fail;
    if (this.hashPassword(String(password || ""), u.salt) !== u.passwordHash)
      return fail;
    localStorage.setItem(
      this.SESSION_KEY,
      JSON.stringify({ userId: u.id, at: Date.now() }),
    );
    return { ok: true, user: this.publicUser(u) };
  },

  logout() {
    localStorage.removeItem(this.SESSION_KEY);
  },

  current() {
    try {
      const s = JSON.parse(localStorage.getItem(this.SESSION_KEY));
      const u = s && DB.find("users", s.userId);
      return u ? this.publicUser(u) : null;
    } catch (e) {
      return null;
    }
  },

  /* ---------- navigasi & penjaga halaman ---------- */
  safeNext(n, fallback) {
    return typeof n === "string" &&
      /^[a-z0-9_-]+\.html(\?[a-z0-9_=&%.-]*)?$/i.test(n)
      ? n
      : fallback;
  },

  homeFor(user, next) {
    return this.safeNext(
      next,
      user.role === "admin" ? "admin.html" : "index.html",
    );
  },

  currentPage() {
    return (
      (location.pathname.split("/").pop() || "index.html") +
      (location.search || "")
    );
  },

  /* role: 'user' (siapa pun yang login) atau 'admin'. Mengembalikan URL tujuan jika ditolak. */
  guardRedirect(role) {
    const u = this.current();
    if (!u) return "login.html?next=" + encodeURIComponent(this.currentPage());
    if (role === "admin" && u.role !== "admin") return "index.html?denied=1";
    return null;
  },

  guard(role) {
    const url = this.guardRedirect(role);
    if (url) {
      document.documentElement.style.visibility = "hidden";
      this.go(url, true);
    }
  },

  go(url, replace) {
    replace ? location.replace(url) : location.assign(url);
  },
};
