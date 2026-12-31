window.App = (function () {
  let isDirtyForm = false;
  let allowExit = false;

  // Data default untuk Mode Simulasi jika GAS_URL belum diisi
  const DEFAULT_DATA = {
    skus: [
      { SKU: 'SKU-01', Nama_Produk: 'Happy Bold', Harga_Beli: 8200, Harga_Jual: 8700, Stok_Gudang: 100 },
      { SKU: 'SKU-02', Nama_Produk: 'Happy Mangga', Harga_Beli: 8500, Harga_Jual: 9200, Stok_Gudang: 100 },
      { SKU: 'SKU-03', Nama_Produk: 'SA Mild', Harga_Beli: 9000, Harga_Jual: 10200, Stok_Gudang: 100 }
    ],
    resellers: [
      { ID_Reseller: 'RSL-001', Nama_Reseller: 'Toko Berkah Jaya', Wilayah: 'Surabaya', No_WA: '081234567890', Alamat: 'Rungkut' },
      { ID_Reseller: 'RSL-002', Nama_Reseller: 'Warung Maju', Wilayah: 'Sidoarjo', No_WA: '081298765432', Alamat: 'Waru' },
      { ID_Reseller: 'RSL-003', Nama_Reseller: 'Agen Gresik Kota', Wilayah: 'Gresik', No_WA: '085611223344', Alamat: 'Manyar' }
    ],
    kulakan: [],
    titipan: [],
    setoran: [],
    serverTime: new Date().toISOString()
  };

  function rupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

  // ========================================================
  // 1. SISTEM NOTIFIKASI & KONFIRMASI 3D NON-FLAT
  // ========================================================
  function toast(message, type = 'success', icon = '✅') {
    document.querySelectorAll('.toast-3d').forEach(e => e.remove());
    const el = document.createElement('div');
    el.className = `toast-3d ${type}`;
    el.innerHTML = `<span style="font-size:22px">${icon}</span><div>${message}</div>`;
    document.body.appendChild(el);
    setTimeout(() => {
      el.style.transition = 'opacity 0.3s, transform 0.3s';
      el.style.opacity = '0';
      el.style.transform = 'translate(-50%, -20px)';
      setTimeout(() => el.remove(), 300);
    }, 3200);
  }

  function confirm3D({ title, message, type = 'warning', icon = '⚠️', okText = 'Ya, Lanjutkan', cancelText = 'Batal', single = false }) {
    return new Promise((resolve) => {
      const backdrop = document.createElement('div');
      backdrop.className = 'modal-backdrop';
      backdrop.innerHTML = `
        <div class="modal-3d">
          <div class="modal-header ${type}">
            <div class="modal-icon">${icon}</div>
            <div class="modal-title">${title}</div>
          </div>
          <div class="modal-body">${message}</div>
          <div class="modal-footer ${single ? 'single' : ''}">
            ${single ? '' : `<button class="btn-3d btn-dark" id="mCancel">${cancelText}</button>`}
            <button class="btn-3d ${type === 'success' ? 'btn-emerald' : 'btn-orange'}" id="mOk">${okText}</button>
          </div>
        </div>
      `;
      document.body.appendChild(backdrop);

      const close = (val) => {
        backdrop.remove();
        resolve(val);
      };

      backdrop.querySelector('#mOk').onclick = () => close(true);
      if (!single) backdrop.querySelector('#mCancel').onclick = () => close(false);
    });
  }

  function showLoading(text = 'Menyinkronkan Data...') {
    hideLoading();
    const el = document.createElement('div');
    el.id = 'appLoader';
    el.className = 'modal-backdrop';
    el.innerHTML = `
      <div class="modal-3d" style="max-width:280px">
        <div class="modal-header info">
          <div class="modal-icon">⏳</div>
          <div class="modal-title">Mohon Tunggu</div>
        </div>
        <div class="modal-body">${text}</div>
      </div>
    `;
    document.body.appendChild(el);
  }

  function hideLoading() {
    const el = document.getElementById('appLoader');
    if (el) el.remove();
  }

  // ========================================================
  // 2. PROTEKSI TOMBOL BACK HP (KEBAL BACK & ANTI KELUAR HOME)
  // ========================================================
  function initBackGuard() {
    // Suntikkan 2 lapis history state agar tombol Back HP tertahan di halaman ini
    const lockHistory = () => {
      try {
        history.pushState({ guard: 'layer1', page: location.pathname }, '', location.href);
        history.pushState({ guard: 'layer2', page: location.pathname }, '', location.href);
      } catch (e) {}
    };
    lockHistory();

    window.addEventListener('popstate', async () => {
      if (allowExit) return;
      // Langsung dorong kembali state agar tidak keluar ke Home HP
      history.pushState({ guard: 'locked', page: location.pathname }, '', location.href);

      const isHome = location.pathname.endsWith('index.html') || location.pathname.endsWith('/');
      const ok = await confirm3D({
        title: 'Proteksi Tombol Back',
        message: isHome
          ? 'Tombol Back HP terdeteksi! Anda tetap aman di dalam aplikasi agar tidak keluar tanpa sengaja.'
          : 'Tombol Back HP ditahan agar tidak langsung kembali ke Home HP. Ingin pindah ke Dashboard Utama atau tetap di halaman ini?',
        type: 'danger',
        icon: '🛡️',
        okText: isHome ? 'Tetap di Apps' : 'Ke Dashboard',
        cancelText: 'Tetap di Sini',
        single: isHome
      });

      if (!isHome && ok) {
        allowExit = true;
        window.location.replace('index.html');
      } else {
        toast('Tetap aman di halaman aktif.', 'info', '🛡️');
      }
    });

    // Tandai jika user sedang mengetik di form
    document.addEventListener('input', () => { isDirtyForm = true; });
  }

  // Navigasi Aman Halaman A -> Halaman B
  async function navigate(targetUrl) {
    if (location.pathname.endsWith(targetUrl)) return;

    if (isDirtyForm) {
      const ok = await confirm3D({
        title: 'Ada Isian Belum Disimpan',
        message: 'Anda sedang mengisi form. Yakin ingin pindah halaman sekarang?',
        type: 'warning',
        icon: '📝',
        okText: 'Ya, Pindah',
        cancelText: 'Lanjut Isi'
      });
      if (!ok) return;
    }

    allowExit = true;
    // Gunakan location.replace agar riwayat back HP tidak menumpuk dan tidak mudah terlempar ke Home
    window.location.replace(targetUrl);
  }

  // ========================================================
  // 3. DATA ENGINE (GOOGLE SHEETS + CACHE + REFRESH + CLEAR CACHE)
  // ========================================================
  async function loadData(forceRefresh = false) {
    const cacheKey = window.APP_CONFIG.CACHE_KEY;
    const gasUrl = window.APP_CONFIG.GAS_URL;

    if (!forceRefresh) {
      const cached = localStorage.getItem(cacheKey);
      if (cached) {
        try { return JSON.parse(cached); } catch (e) {}
      }
    }

    if (!gasUrl) {
      let localData = localStorage.getItem(cacheKey);
      if (!localData) {
        localStorage.setItem(cacheKey, JSON.stringify(DEFAULT_DATA));
        return DEFAULT_DATA;
      }
      return JSON.parse(localData);
    }

    showLoading('Mengambil data terbaru dari Google Sheets...');
    try {
      const res = await fetch(`${gasUrl}?action=getAllData&t=${Date.now()}`);
      const json = await res.json();
      if (json.status !== 'success') throw new Error(json.message);
      localStorage.setItem(cacheKey, JSON.stringify(json.data));
      hideLoading();
      return json.data;
    } catch (err) {
      hideLoading();
      toast('Gagal konek Google Sheets: ' + err.message, 'warning', '⚠️');
      const fallback = localStorage.getItem(cacheKey);
      return fallback ? JSON.parse(fallback) : DEFAULT_DATA;
    }
  }

  async function postAction(payload) {
    const gasUrl = window.APP_CONFIG.GAS_URL;
    const cacheKey = window.APP_CONFIG.CACHE_KEY;

    // Mode Simulasi Lokal jika GAS_URL belum diatur
    if (!gasUrl) {
      const data = await loadData(false);
      const now = new Date().toLocaleString('id-ID');
      let msg = 'Berhasil disimpan (Mode Simulasi Lokal)!';

      if (payload.action === 'addReseller') {
        const id = 'RSL-' + String(data.resellers.length + 1).padStart(3, '0');
        data.resellers.push({ ID_Reseller: id, Nama_Reseller: payload.nama, Wilayah: payload.wilayah, No_WA: payload.wa, Alamat: payload.alamat });
        msg = `Reseller ${payload.nama} ditambahkan!`;
      } else if (payload.action === 'addKulakan') {
        const sku = data.skus.find(s => s.SKU === payload.sku);
        const qty = Number(payload.qty);
        sku.Stok_Gudang = Number(sku.Stok_Gudang) + qty;
        data.kulakan.unshift({ ID_Trx: 'PBR-' + Date.now(), Tanggal: now, SKU: sku.SKU, Nama_Produk: sku.Nama_Produk, Qty: qty, Harga_Beli: sku.Harga_Beli, Total_Belanja: qty * sku.Harga_Beli, Catatan: payload.catatan });
        msg = `Stok ${sku.Nama_Produk} +${qty} bks berhasil disimpan!`;
      } else if (payload.action === 'addTitipJual') {
        const sku = data.skus.find(s => s.SKU === payload.sku);
        const qty = Number(payload.qty);
        if (Number(sku.Stok_Gudang) < qty) throw new Error(`Stok gudang kurang! Sisa: ${sku.Stok_Gudang} bks.`);
        sku.Stok_Gudang = Number(sku.Stok_Gudang) - qty;
        data.titipan.unshift({
          ID_Titip: 'TTP-' + Date.now(), Tanggal: now,
          ID_Reseller: payload.idReseller, Nama_Reseller: payload.namaReseller, Wilayah: payload.wilayah,
          SKU: sku.SKU, Nama_Produk: sku.Nama_Produk, Qty_Titip: qty, Qty_Laku: 0, Qty_Retur: 0, Sisa_Titip: qty,
          Harga_Beli: sku.Harga_Beli, Harga_Jual: sku.Harga_Jual, Status: 'AKTIF'
        });
        msg = `Titip jual ${qty} bks ${sku.Nama_Produk} ke ${payload.namaReseller} sukses!`;
      } else if (payload.action === 'addSetoran') {
        const item = data.titipan.find(t => t.ID_Titip === payload.idTitip);
        const laku = Number(payload.qtyLaku || 0);
        const retur = Number(payload.qtyRetur || 0);
        if (laku + retur <= 0) throw new Error('Isi jumlah laku atau retur!');
        if (laku + retur > Number(item.Sisa_Titip)) throw new Error('Jumlah melebihi sisa titipan!');
        item.Qty_Laku = Number(item.Qty_Laku) + laku;
        item.Qty_Retur = Number(item.Qty_Retur) + retur;
        item.Sisa_Titip = Number(item.Sisa_Titip) - laku - retur;
        item.Status = item.Sisa_Titip === 0 ? 'LUNAS' : 'AKTIF';
        if (retur > 0) {
          const sku = data.skus.find(s => s.SKU === item.SKU);
          sku.Stok_Gudang = Number(sku.Stok_Gudang) + retur;
        }
        const omzet = laku * Number(item.Harga_Jual);
        const hpp = laku * Number(item.Harga_Beli);
        const laba = omzet - hpp;
        data.setoran.unshift({
          ID_Setor: 'STR-' + Date.now(), Tanggal: now, ID_Titip: item.ID_Titip,
          Nama_Reseller: item.Nama_Reseller, Wilayah: item.Wilayah, SKU: item.SKU,
          Qty_Laku: laku, Qty_Retur: retur, Omzet: omzet, HPP: hpp, Laba_Bersih: laba
        });
        msg = `Setoran ${item.Nama_Reseller} masuk ${rupiah(omzet)} (Laba ${rupiah(laba)})!`;
      }

      localStorage.setItem(cacheKey, JSON.stringify(data));
      isDirtyForm = false;
      return { data, message: msg };
    }

    // Mode Live Google Apps Script (text/plain agar bebas blokir CORS dari GitHub Pages)
    showLoading('Menyimpan ke Google Sheets...');
    try {
      const res = await fetch(gasUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });
      const json = await res.json();
      hideLoading();
      if (json.status !== 'success') throw new Error(json.message);
      localStorage.setItem(cacheKey, JSON.stringify(json.data));
      isDirtyForm = false;
      return { data: json.data, message: json.message };
    } catch (err) {
      hideLoading();
      throw err;
    }
  }

  async function doRefresh(callback) {
    const ok = await confirm3D({
      title: 'Refresh Data',
      message: 'Tarik ulang data terbaru langsung dari server Google Sheets sekarang?',
      type: 'info',
      icon: '🔄',
      okText: 'Refresh Sekarang',
      cancelText: 'Batal'
    });
    if (!ok) return;
    const freshData = await loadData(true);
    if (typeof callback === 'function') callback(freshData);
    toast('Data berhasil diperbarui (Refresh sukses)!', 'success', '🔄');
  }

  async function doClearCache() {
    const ok = await confirm3D({
      title: 'Clear Cache Aplikasi',
      message: 'Hapus seluruh cache lokal & muat ulang aplikasi agar bebas bug dan tampilan selalu versi terbaru?',
      type: 'warning',
      icon: '🧹',
      okText: 'Ya, Bersihkan',
      cancelText: 'Batal'
    });
    if (!ok) return;

    localStorage.clear();
    sessionStorage.clear();
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map(n => caches.delete(n)));
    }
    toast('Cache bersih! Memuat ulang halaman...', 'success', '✨');
    allowExit = true;
    setTimeout(() => {
      window.location.replace(location.pathname + '?v=' + Date.now());
    }, 900);
  }

  // Render Topbar & Bottom Nav otomatis di semua halaman MPA
  function renderLayout(activePage, subtitle, onRefreshCallback) {
    initBackGuard();
    const header = document.getElementById('appHeader');
    if (header) {
      header.innerHTML = `
        <header class="topbar">
          <div>
            <div class="brand-title">🚬 ${window.APP_CONFIG.APP_NAME}</div>
            <div class="brand-sub">${subtitle} ${window.APP_CONFIG.GAS_URL ? '• LIVE' : '• DEMO LOKAL'}</div>
          </div>
          <div class="top-actions">
            <button class="btn-tool btn-refresh" id="btnGlobalRefresh">🔄 Refresh</button>
            <button class="btn-tool btn-cache" id="btnGlobalCache">🧹 Cache</button>
          </div>
        </header>
      `;
      document.getElementById('btnGlobalRefresh').onclick = () => doRefresh(onRefreshCallback);
      document.getElementById('btnGlobalCache').onclick = () => doClearCache();
    }

    const nav = document.getElementById('appNav');
    if (nav) {
      const menus = [
        { id: 'index', url: 'index.html', ico: '📊', label: 'Beranda' },
        { id: 'stok', url: 'stok.html', ico: '🏭', label: 'Pabrik' },
        { id: 'titip', url: 'titip-jual.html', ico: '📦', label: 'Titip Jual' },
        { id: 'setoran', url: 'setoran.html', ico: '💰', label: 'Setoran' },
        { id: 'laporan', url: 'laporan.html', ico: '📑', label: 'Laporan' }
      ];
      nav.innerHTML = `<nav class="bottom-nav">${menus.map(m => `
        <button class="nav-item ${activePage === m.id ? 'active' : ''}" data-url="${m.url}">
          <span class="ico">${m.ico}</span><span>${m.label}</span>
        </button>
      `).join('')}</nav>`;

      nav.querySelectorAll('.nav-item').forEach(btn => {
        btn.onclick = () => navigate(btn.dataset.url);
      });
    }
  }

  return { rupiah, toast, confirm3D, loadData, postAction, renderLayout, navigate };
})();
