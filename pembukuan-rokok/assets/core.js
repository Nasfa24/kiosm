window.App = (function () {
  let isDirtyForm = false;
  let allowExit = false;

  const DEFAULT_DATA = {
    skus: [
      { SKU: 'SKU-01', Nama_Produk: 'Happy Bold', Harga_Beli: 8200, Harga_Jual: 8700, Stok_Gudang: 100 },
      { SKU: 'SKU-02', Nama_Produk: 'Happy Mangga', Harga_Beli: 8500, Harga_Jual: 9200, Stok_Gudang: 100 },
      { SKU: 'SKU-03', Nama_Produk: 'SA Mild', Harga_Beli: 9000, Harga_Jual: 10200, Stok_Gudang: 100 }
    ],
    resellers: [
      { ID_Reseller: 'RSL-001', Nama_Reseller: 'Toko Berkah Jaya', Wilayah: 'Surabaya', No_WA: '081234567890', Alamat: 'Rungkut' }
    ],
    kulakan: [],
    titipan: [],
    setoran: [],
    serverTime: new Date().toISOString()
  };

  function rupiah(n) {
    return 'Rp ' + Number(n || 0).toLocaleString('id-ID');
  }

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
      const close = (val) => { backdrop.remove(); resolve(val); };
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

  function initBackGuard() {
    try {
      history.pushState({ guard: 'layer1', page: location.pathname }, '', location.href);
      history.pushState({ guard: 'layer2', page: location.pathname }, '', location.href);
    } catch (e) {}

    window.addEventListener('popstate', async () => {
      if (allowExit) return;
      history.pushState({ guard: 'locked', page: location.pathname }, '', location.href);

      const isHome = location.pathname.endsWith('index.html') || location.pathname.endsWith('/pembukuan-rokok/');
      const ok = await confirm3D({
        title: 'Proteksi Tombol Back',
        message: isHome
          ? 'Tombol Back HP ditahan agar tidak keluar tanpa sengaja. Gunakan tombol Keluar di kanan atas jika ingin ke Marketplace.'
          : 'Tombol Back HP ditahan agar tidak langsung kembali ke Home HP. Pindah ke Beranda Admin atau tetap di sini?',
        type: 'danger',
        icon: '🛡️',
        okText: isHome ? 'Tetap di Admin' : 'Ke Beranda',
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

    document.addEventListener('input', () => { isDirtyForm = true; });
  }

  async function navigate(targetUrl) {
    if (location.pathname.endsWith('/' + targetUrl)) return;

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
    window.location.replace(targetUrl);
  }

  async function doLogout() {
    const ok = await confirm3D({
      title: 'Logout Admin KIOSM',
      message: 'Keluar dari Dashboard Pembukuan dan kembali ke halaman Marketplace <b>kiosm.shop</b>?',
      type: 'danger',
      icon: '🚪',
      okText: 'Ya, Logout',
      cancelText: 'Batal'
    });
    if (!ok) return;

    sessionStorage.clear();
    toast('Logout berhasil! Kembali ke Marketplace KIOSM...', 'success', '🏪');
    allowExit = true;
    setTimeout(() => {
      window.location.replace('../index.html');
    }, 650);
  }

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

    if (!gasUrl) {
      throw new Error('GAS_URL di config.js belum diisi.');
    }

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
      message: 'Hapus seluruh cache lokal & muat ulang aplikasi agar selalu versi terbaru?',
      type: 'warning',
      icon: '🧹',
      okText: 'Ya, Bersihkan',
      cancelText: 'Batal'
    });
    if (!ok) return;

    localStorage.removeItem(window.APP_CONFIG.CACHE_KEY);
    sessionStorage.clear();
    if ('caches' in window) {
      const names = await caches.keys();
      await Promise.all(names.map(n => caches.delete(n)));
    }
    toast('Cache bersih! Memuat ulang halaman...', 'success', '✨');
    allowExit = true;
    setTimeout(() => {
      window.location.replace(location.pathname + '?v=' + Date.now());
    }, 850);
  }

  function renderLayout(activePage, subtitle, onRefreshCallback) {
    initBackGuard();
    const header = document.getElementById('appHeader');
    if (header) {
      header.innerHTML = `
        <header class="topbar">
          <div style="min-width:0;">
            <div class="brand-title" style="font-size:15px;">🚬 ${window.APP_CONFIG.APP_NAME}</div>
            <div class="brand-sub" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${subtitle}</div>
          </div>
          <div class="top-actions" style="gap:5px; flex-shrink:0;">
            <button class="btn-tool btn-refresh" id="btnGlobalRefresh" title="Refresh">🔄</button>
            <button class="btn-tool btn-cache" id="btnGlobalCache" title="Clear Cache">🧹</button>
            <button class="btn-tool btn-logout" id="btnGlobalLogout" title="Logout ke Marketplace">🚪 Keluar</button>
          </div>
        </header>
      `;
      document.getElementById('btnGlobalRefresh').onclick = () => doRefresh(onRefreshCallback);
      document.getElementById('btnGlobalCache').onclick = () => doClearCache();
      document.getElementById('btnGlobalLogout').onclick = () => doLogout();
    }

    const nav = document.getElementById('appNav');
    if (nav) {
      const menus = [
        { id: 'index',   url: 'index.html',      ico: '📊', label: 'Beranda' },
        { id: 'stok',    url: 'stok.html',       ico: '🏭', label: 'Pabrik' },
        { id: 'titip',   url: 'titip-jual.html', ico: '📦', label: 'Titip' },
        { id: 'setoran', url: 'setoran.html',    ico: '💰', label: 'Setor' },
        { id: 'chat',    url: 'chat-admin.html', ico: '💬', label: 'Chat' },
        { id: 'laporan', url: 'laporan.html',    ico: '📑', label: 'Laporan' }
      ];
      nav.innerHTML = `<nav class="bottom-nav nav-6">${menus.map(m => `
        <button class="nav-item ${activePage === m.id ? 'active' : ''}" data-url="${m.url}">
          <span class="ico">${m.ico}</span><span>${m.label}</span>
        </button>
      `).join('')}</nav>`;

      nav.querySelectorAll('.nav-item').forEach(btn => {
        btn.onclick = () => navigate(btn.dataset.url);
      });
    }
  }

  return { rupiah, toast, confirm3D, loadData, postAction, renderLayout, navigate, doLogout };
})();
