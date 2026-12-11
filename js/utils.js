/* utils.js - fungsi bantu umum (format & keamanan tampilan) */
const Util = {
  esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },
  // format IDR currency
  rupiah(n) {
    return new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(n);
  },
  tanggal(iso) {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeZone: 'Asia/Jakarta' }).format(new Date(iso));
  },
  tanggalJam(iso) {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso)) + ' WIB';
  },
  tanggalLengkap(iso) {
    return new Intl.DateTimeFormat('id-ID', { dateStyle: 'full', timeStyle: 'short', timeZone: 'Asia/Jakarta' }).format(new Date(iso)) + ' WIB';
  },
  kategoriLabel(k) {
    return { konser: 'Konser', market: 'Pop-up market', workshop: 'Workshop' }[k] || k;
  },
  /* Input datetime-local selalu dianggap WIB (UTC+7, tanpa DST) agar hasilnya sama di semua zona waktu. */
  fromWibInput(v) {
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v || '')) return '';
    const d = new Date(v + ':00+07:00');
    return isNaN(d) ? '' : d.toISOString();
  },
  toWibInput(iso) {
    const d = new Date(iso);
    return isNaN(d) ? '' : new Date(d.getTime() + 7 * 3600 * 1000).toISOString().slice(0, 16);
  }
};
