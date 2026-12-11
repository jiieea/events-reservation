/* storage.js - helper CRUD untuk localStorage (pengganti database) */
const DB = {
  PREFIX: "evt_",
  TABLES: [
    "users", // table users
    "events", // table events
    "ticketTypes", // table ticketTypes = [VIP , Reguler , Fastrack]
    "orders", // table order saat user sudah checkout
    "orderItems",
    "eTickets",
  ],

  get(table) {
    try {
      return JSON.parse(localStorage.getItem(this.PREFIX + table)) || [];
    } catch (e) {
      console.error("Gagal membaca", table, e);
      return [];
    }
  },

  set(table, rows) {
    try {
      localStorage.setItem(this.PREFIX + table, JSON.stringify(rows));
      return true;
    } catch (e) {
      console.error("Gagal menyimpan", table, e);
      return false;
    }
  },

  uid(prefix) {
    return (
      prefix +
      "_" +
      Date.now().toString(36) +
      Math.random().toString(36).slice(2, 6)
    );
  },

  find(table, id) {
    return this.get(table).find((r) => r.id === id) || null;
  },

  where(table, predicate) {
    return this.get(table).filter(predicate);
  },

  insert(table, row) {
    const rows = this.get(table);
    const newRow = { id: this.uid(table.slice(0, 3)), ...row };
    rows.push(newRow);
    this.set(table, rows);
    return newRow;
  },

  update(table, id, patch) {
    const rows = this.get(table);
    const i = rows.findIndex((r) => r.id === id);
    if (i === -1) return null;
    rows[i] = { ...rows[i], ...patch };
    this.set(table, rows);
    return rows[i];
  },

  remove(table, id) {
    const rows = this.get(table);
    const next = rows.filter((r) => r.id !== id);
    this.set(table, next);
    return next.length !== rows.length;
  },

  seedIfEmpty(table, row) {
    if (localStorage.getItem(this.PREFIX + table) === null) {
      return set(table, row);
    }
    return false;
  },

  clearAll() {
    this.TABLES.forEach((t) => localStorage.removeItem(this.PREFIX + t));
    localStorage.removeItem(this.PREFIX + "seeded");
    localStorage.removeItem(this.PREFIX + "session");
  },
};
