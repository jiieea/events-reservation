/* admin-layout.js - SIDEBAR admin (Dashboard, Event, Kategori tiket, Pesanan, Check-in).
   Dipakai bersama semua halaman admin; menu aktif mengikuti nama file halaman. */
   const AdminLayout = {
    ITEMS: [
      { href: 'admin.html',         label: 'Dashboard' },
      { href: 'admin-event.html',   label: 'Event' },
      { href: 'admin-tiket.html',   label: 'Kategori tiket' },
      { href: 'admin-pesanan.html', label: 'Pesanan' },
      { href: 'checkin.html',       label: 'Check-in' }
    ],
    render() {
      const el = document.getElementById('admin-sidebar');
      if (!el || Auth.guardRedirect('admin')) return; /* bukan admin: penjaga halaman yang mengalihkan */
      const page = location.pathname.split('/').pop() || 'admin.html';
      el.innerHTML = '<nav aria-label="Menu admin">' + this.ITEMS.map(i =>
        `<a class="admin__link" href="${i.href}"${i.href === page ? ' aria-current="page"' : ''}>${i.label}</a>`).join('') + '</nav>';
    }
  };
  document.addEventListener('DOMContentLoaded', () => AdminLayout.render());
  