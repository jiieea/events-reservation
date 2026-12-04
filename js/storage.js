/* storage.js - helper CRUD untuk localStorage (pengganti database) */
const DB = {
  PREFIX: 'evt_',
  // helper model untuk tabel-tabel yang digunakan
  TABLES: ['users', 'events', 'ticketTypes', 'orders', 'orderItems', 'eTickets'],

  // helper untuk membaca dan menulis data ke localStorage
  get(table) {
    try {
      return JSON.parse(localStorage.getItem(this.PREFIX + table)) || [];
    } catch (e) {
      console.error('Gagal membaca', table, e);
      return [];
    }
  },

  // helper untuk menyimpan data ke localStorage
  set(table, rows) {
    try {
      localStorage.setItem(this.PREFIX + table, JSON.stringify(rows));
      return true;
    } catch (e) {
      console.error('Gagal menyimpan', table, e);
      return false;
    }
  },

  // helper untuk generate ID yang unique
  uid(prefix) {
    return prefix + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  },

  // helper untuk mencari data dalam tabel berdasarkan ID
  find(table, id) {
    return this.get(table).find(r => r.id === id) || null;
  },


// helper untuk mencari data dalam tabel berdasarkan kondisi tertentu
  where(table, predicate) {
    return this.get(table).filter(predicate);
  },

  // helper untuk menambahkan data baru ke tabel
  insert(table, row) {
    const rows = this.get(table);
    const newRow = { id: this.uid(table.slice(0, 3)), ...row };
    rows.push(newRow);
    this.set(table, rows);
    return newRow;
  },

  // helper untuk memperbarui data dalam tabel berdasarkan ID
  update(table, id, patch) {
    const rows = this.get(table);
    const i = rows.findIndex(r => r.id === id);
    if (i === -1) return null;
    rows[i] = { ...rows[i], ...patch };
    this.set(table, rows);
    return rows[i];
  },

  // helper untuk menghapus data dari tabel berdasarkan ID
  remove(table, id) {
    const rows = this.get(table);
    const next = rows.filter(r => r.id !== id);
    this.set(table, next);
    return next.length !== rows.length;
  },

  clearAll() {
    this.TABLES.forEach(t => localStorage.removeItem(this.PREFIX + t));
    localStorage.removeItem(this.PREFIX + 'seeded');
    localStorage.removeItem(this.PREFIX + 'session');
  }
};
