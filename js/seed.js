// helper untuk menyiapkan data awal
const initialEvents = [
    {
        id: 'EV-001',
        name: 'Senja di Selatan Vol. 1',
        category: 'Musik',
        date: '2026-12-05',
        location: 'M Bloc Space, Jakarta',
        price: 125000,
        sold: 342,
        capacity: 500,
        status: 'Penjualan aktif',
        icon: '♫',
        style: 'music'
    },
    {
        id: 'GHU-576',
        name: 'Firasat',
        category: 'Musik',
        date: '2026-12-05',
        location: 'Jakarta International Stadium',
        price: 125000,
        sold: 342,
        capacity: 500,
        status: 'Penjualan aktif',
        icon: '♫',
        style: 'music'
    },
    {
        id: 'EV-002',
        name: 'Pasar Sore: Local Finds',
        category: 'Market',
        date: '2026-12-12',
        location: 'Taman Ismail Marzuki',
        price: 35000,
        sold: 186,
        capacity: 300,
        status: 'Penjualan aktif',
        icon: '✿',
        style: 'market'
    },
    {
        id: 'EV-003',
        name: 'Ruang Rupa: Keramik Dasar',
        category: 'Workshop',
        date: '2027-01-09',
        location: 'Kemang, Jakarta',
        price: 200000,
        sold: 28,
        capacity: 40,
        status: 'Segera dibuka',
        icon: '◒',
        style: 'workshop'
    },
    {
        id: 'EV-004',
        name: 'Nada Tengah Malam',
        category: 'Musik',
        date: '2027-01-16',
        location: 'Bengkel Space, Jakarta',
        price: 150000,
        sold: 410,
        capacity: 600,
        status: 'Penjualan aktif',
        icon: '♪',
        style: 'jazz'
    }
];
const initialOrders = [
    {
        id: 'ORD-2841',
        name: 'Raisa Putri',
        initials: 'RP',
        avatar: '',
        event: 'Senja di Selatan Vol. 1',
        date: '28 Nov 2026, 09:42',
        qty: 2,
        total: 250000,
        status: 'Berhasil',
        code: 'RG-91A2F0'
    },
    {
        id: 'ORD-2840',
        name: 'Andra Mahesa',
        initials: 'AM',
        avatar: 'c2',
        event: 'Pasar Sore: Local Finds',
        date: '28 Nov 2026, 09:18',
        qty: 3,
        total: 105000,
        status: 'Berhasil',
        code: 'RG-72B4C8'
    },
    {
        id: 'ORD-2839',
        name: 'Dina Prameswari',
        initials: 'DP',
        avatar: 'c3',
        event: 'Senja di Selatan Vol. 1',
        date: '28 Nov 2026, 08:56',
        qty: 1,
        total: 125000,
        status: 'Menunggu',
        code: 'RG-83C5D1'
    },
    {
        id: 'ORD-2838',
        name: 'Fajar Ramadhan',
        initials: 'FR',
        avatar: 'c4',
        event: 'Nada Tengah Malam',
        date: '28 Nov 2026, 08:31',
        qty: 2,
        total: 300000,
        status: 'Berhasil',
        code: 'RG-19E6A3'
    },
    {
        id: 'ORD-2837',
        name: 'Maya Salsabila',
        initials: 'MS',
        avatar: 'c5',
        event: 'Ruang Rupa: Keramik Dasar',
        date: '28 Nov 2026, 08:12',
        qty: 1,
        total: 200000,
        status: 'Dikembalikan',
        code: 'RG-55F7B2'
    }
];