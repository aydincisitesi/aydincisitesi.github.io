window.App = (function () {
  const RES_TOKEN_KEY = 'aydinci_res_token_v1';
  const STAFF_TOKEN_KEY = 'aydinci_staff_token_v1';
  const NOTIF_SEEN_KEY = 'aydinci_notif_seen_v6';
  const DEVICE_ID_KEY = 'aydinci_device_id_v6';
  const PWA_INSTALLED_KEY = 'aydinci_pwa_installed_v6';
  const SETUP_STEP1_KEY = 'aydinci_setup_s1_v81';
  const SEKMELER = ['ozet', 'dairem', 'faturalar', 'odemeler', 'pano', 'takvim', 'planlar', 'rehber', 'yonetim'];

  const state = {
    tab: 'ozet',
    publicData: null,
    residentData: null,
    adminData: null,
    adminSubTab: null,
    activeDonem: '',
    expensePeriodFilter: 'Tümü',
    matrixFilter: 'tumu',
    matrixSearch: '',
    boardFilter: 'tumu',
    lastShareMessage: '',
    calendarMonth: Utils.currentMonthKey(),
    calendarSelectedDate: '',
    calendarViewMode: 'yerel',
    aptViewMode: 'defter',
    aptSearch: '',
    aptMissingPhoneOnly: false,
    usageFilter: 'tumu',
    chargePeriodFilter: 'Tümü',
    waPeriod: '',
    waSelectedApt: 0,
    waSentQueue: {},
    installGuideOs: '',
    iosGuideStep: 1,
    iosGuideTimer: null,
    deferredInstallPrompt: null,
    loading: false
  };

  // Oturum yalnızca sunucu girişi gerçekten reddederse kapatılır; geçici sunucu hatası kimseyi çıkarmaz.
  function girisReddedildi(e) {
    return !e.network && /PIN hatalı|geçersiz veya pasif|süreniz dolmuş/.test(String(e.message));
  }

  async function init() {
    localStorage.removeItem('aydinci_large_font_v1'); // kaldırılan "A+ Büyüt" ayarı

    // Service Worker kaydı
    if ('serviceWorker' in navigator && window.location.protocol !== 'file:') {
      navigator.serviceWorker.register('./sw.js').catch(function () {});
      // Bildirime dokunulduğunda uygulama zaten açıksa ilgili sayfaya geçilir.
      navigator.serviceWorker.addEventListener('message', function (e) {
        if (!e.data || e.data.tip !== 'git') return;
        try {
          const hedef = new URL(e.data.url).searchParams.get('sekme');
          if (hedef && SEKMELER.indexOf(hedef) !== -1) switchTab(hedef);
        } catch (err) {}
      });
    }

    // Android PWA kurulum yakalayıcı + kurulum loglama
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      state.deferredInstallPrompt = e;
      showInstallBanner();
      // Zorunlu "ana ekrana ekle" penceresi tek dokunuşluk düğmeye geçsin.
      if (document.getElementById('push-modal')) render();
    });
    window.addEventListener('appinstalled', function () {
      localStorage.setItem(PWA_INSTALLED_KEY, '1');
      if (document.getElementById('push-modal')) setTimeout(render, 0);
      const el = document.getElementById('android-install-banner');
      if (el) el.classList.add('hidden');
      trackDeviceUsage('install');
    });

    // iOS Safari yönlendirme kartı
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (isIos && !isStandalone && !localStorage.getItem('aydinci_ios_hint_closed')) {
      const el = document.getElementById('ios-install-banner');
      if (el) el.classList.remove('hidden');
    }

    // URL parametrelerinden sihirli link yakala (?t=... sakin, ?st=... yetkili)
    const params = new URLSearchParams(window.location.search);
    const resTokenParam = params.get('t');
    const staffTokenParam = params.get('st');
    const apiParam = params.get('api');
    const fromCard = params.get('kart') === '1';
    const sekmeParam = params.get('sekme');
    if (sekmeParam && SEKMELER.indexOf(sekmeParam) !== -1) {
      state.tab = sekmeParam;
      cleanUrl();
    }
    if (apiParam && apiParam.startsWith('https://script.google.com/')) {
      Api.setApiOverride(apiParam);
      cleanUrl();
    }

    if (resTokenParam) {
      localStorage.setItem(RES_TOKEN_KEY, resTokenParam);
      state.tab = 'dairem';
      cleanUrl();
    } else if (staffTokenParam) {
      localStorage.setItem(STAFF_TOKEN_KEY, staffTokenParam);
      state.tab = 'yonetim';
      cleanUrl();
    }

    // Demo etiketi göster
    if (Api.isDemo()) {
      const badge = document.getElementById('demo-mode-banner');
      if (badge) badge.classList.remove('hidden');
    }

    // Hız: veriler sırayla değil birlikte istenir.
    const resToken = localStorage.getItem(RES_TOKEN_KEY), staffToken = localStorage.getItem(STAFF_TOKEN_KEY);
    const resIstek = resToken ? Api.call('resident_login', { token: resToken }) : null;
    const staffIstek = staffToken ? Api.call('admin_dashboard', { staff_token: staffToken }) : null;
    [resIstek, staffIstek].forEach(function (p) { if (p) p.catch(function () {}); });
    // Telefonda saklı daire/yönetim verisi varsa ekran beklemeden açılır, güncel veri arkada gelir.
    const eldeDaire = resToken ? Api.getCachedSession('daire', resToken) : null;
    const eldeYonetim = staffToken ? Api.getCachedSession('yetkili', staffToken) : null;
    if (eldeDaire) state.residentData = eldeDaire;
    if (eldeYonetim) state.adminData = eldeYonetim;
    const eldenAcildi = Boolean(eldeDaire || eldeYonetim);
    const bar = document.getElementById('top-loader');
    if (eldenAcildi && bar) bar.classList.add('active');
    await loadPublicData('');

    // Kayıtlı oturumları sessizce yükle
    let degisti = !eldenAcildi;
    const savedResToken = localStorage.getItem(RES_TOKEN_KEY);
    if (savedResToken) {
      try {
        const veri = await (savedResToken === resToken && resIstek ? resIstek : Api.call('resident_login', { token: savedResToken }));
        if (!eldeDaire || JSON.stringify(veri) !== JSON.stringify(eldeDaire)) degisti = true;
        state.residentData = veri;
      } catch (e) {
        if (!girisReddedildi(e)) Utils.toast(e.network ? e.message : 'Sunucu şu an yoğun. Biraz sonra yeniden açın.', 'error');
        else {
          localStorage.removeItem(RES_TOKEN_KEY); Api.forgetSession('daire'); state.residentData = null; degisti = true;
          Utils.toast('Giriş linkiniz artık geçerli değil. Yöneticiden yenisini isteyin.', 'error');
        }
      }
    }
    const savedStaffToken = localStorage.getItem(STAFF_TOKEN_KEY);
    if (savedStaffToken) {
      try {
        const veri = await (savedStaffToken === staffToken && staffIstek ? staffIstek : Api.call('admin_dashboard', { staff_token: savedStaffToken }));
        if (!eldeYonetim || JSON.stringify(veri) !== JSON.stringify(eldeYonetim)) degisti = true;
        state.adminData = veri;
      } catch (e) {
        if (!girisReddedildi(e)) Utils.toast(e.network ? e.message : 'Sunucu şu an yoğun. Biraz sonra yeniden açın.', 'error');
        else {
          localStorage.removeItem(STAFF_TOKEN_KEY); Api.forgetSession('yetkili'); state.adminData = null; degisti = true;
          localStorage.removeItem(SETUP_STEP1_KEY);
          localStorage.removeItem(PWA_INSTALLED_KEY);
        }
      }
    }
    if (bar && !state.loading) bar.classList.remove('active');

    // Eldeki veri gösterildiyse yalnızca değiştiyse ve kullanıcı yazı yazmıyorsa yeniden çizilir.
    const yaziyor = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
    if (degisti && !(eldenAcildi && yaziyor)) render();
    updateGuideButton();
    if (fromCard && state.residentData && !state.residentData.daire.sifre_degismeli) Gonder.welcome(state.residentData.daire);
    if (!sessionStorage.getItem('aydinci_visit_tracked')) {
      sessionStorage.setItem('aydinci_visit_tracked', '1');
      trackDeviceUsage('visit');
    }
  }

  function cleanUrl() {
    try {
      if (window.history && window.history.replaceState && window.location.protocol !== 'file:') {
        window.history.replaceState({}, document.title, window.location.pathname);
      }
    } catch (e) {}
  }

  function showInstallBanner() {
    const el = document.getElementById('android-install-banner');
    if (el) el.classList.remove('hidden');
  }

  async function triggerAndroidInstall() {
    if (!state.deferredInstallPrompt) {
      openInstallGuideModal('android');
      return;
    }
    state.deferredInstallPrompt.prompt();
    const choice = await state.deferredInstallPrompt.userChoice;
    state.deferredInstallPrompt = null;
    const el = document.getElementById('android-install-banner');
    if (el) el.classList.add('hidden');
    closeInstallGuideModal();
    if (choice && choice.outcome === 'accepted') {
      localStorage.setItem(PWA_INSTALLED_KEY, '1');
      localStorage.setItem(SETUP_STEP1_KEY, '1');
      Utils.toast('Uygulama ana ekranınıza eklendi!');
      updateGuideButton();
      render();
    }
  }

  function dismissIosBanner() {
    localStorage.setItem('aydinci_ios_hint_closed', '1');
    const el = document.getElementById('ios-install-banner');
    if (el) el.classList.add('hidden');
  }

  function kaydir(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function openHelpModal() {
    const m = document.getElementById('help-guide-modal');
    const g = document.getElementById('help-admin-guide');
    if (g) g.style.display = state.adminData ? '' : 'none';
    if (m) m.classList.add('open');
  }

  function closeHelpModal() {
    const m = document.getElementById('help-guide-modal');
    if (m) m.classList.remove('open');
  }

  // Bir kayıt sürerken ikinci form gönderimi yok sayılır (çift dokunma).
  document.addEventListener('submit', function (e) {
    if (!state.loading) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  }, true);

  document.addEventListener('input', function (e) {
    const el = e.target;
    if (!el.hasAttribute || !el.hasAttribute('data-money')) return;
    let hint = el.parentNode.querySelector('.money-hint');
    if (!hint) { hint = document.createElement('div'); hint.className = 'money-hint'; el.parentNode.appendChild(hint); }
    const n = Utils.parseTL(el.value);
    hint.textContent = !el.value ? '' : (isNaN(n) ? 'Tutar anlaşılamadı. Örnek: 2400 veya 2.400,50' : 'Okunan tutar: ' + Utils.formatTL(n));
  });

  function setLoading(flag) {
    document.body.classList.toggle('is-busy', flag);
    state.loading = flag;
    const bar = document.getElementById('top-loader');
    if (bar) bar.classList.toggle('active', flag);
  }

  // sessiz: bekleme göstergesini çağıran yönetir (başka istekle birlikte yenilenirken).
  async function loadPublicData(donem, skipCache, sessiz) {
    let eldeki = null; // önbellekten gösterilen veri
    if (!skipCache) {
      const cached = Api.getCachedPublic(donem);
      if (cached) {
        state.publicData = cached;
        state.activeDonem = cached.activeDonem;
        if (window.Themes && cached.settings) Themes.apply(cached.settings.tema_kodu, cached.settings.logo_kodu, cached.settings.ozel_logo_url);
        render();
        eldeki = cached;
      }
    }
    // Eldeki veri gösteriliyorsa ekran "bekleyin" ile kapatılmaz, yenileme arkada yapılır.
    if (!eldeki && !sessiz) setLoading(true);
    let degisti = true;
    try {
      const data = await Api.call('public_data', { donem: donem || '' });
      degisti = !eldeki || JSON.stringify(data) !== JSON.stringify(eldeki);
      state.publicData = data;
      state.activeDonem = data.activeDonem;
      Api.setCachedPublic(donem, data);
      const titleEl = document.getElementById('header-site-title');
      if (titleEl && data.settings && data.settings.site_adi) {
        titleEl.textContent = data.settings.site_adi;
      }
      if (window.Themes && data.settings) {
        Themes.apply(data.settings.tema_kodu, data.settings.logo_kodu, data.settings.ozel_logo_url);
      }
    } catch (err) {
      state.loadError = true;
      Utils.toast(err.message || 'Veriler yüklenemedi.', 'error');
    } finally {
      if (!eldeki && !sessiz) setLoading(false);
      const yaziyor = document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);
      if (!eldeki || (degisti && !yaziyor)) render();
    }
  }

  // Telefonun "geri" tuşu uygulamadan çıkmak yerine önce pencereyi kapatır, sonra önceki ekrana döner.
  function pushView() {
    try { window.history.pushState({ tab: state.tab, sub: state.adminSubTab || null }, ''); } catch (e) {}
  }

  window.addEventListener('popstate', function (e) {
    const open = document.querySelectorAll('.modal-backdrop.open:not(.zorunlu)');
    if (open.length) {
      open.forEach(function (m) { m.classList.remove('open'); });
      pushView();
      return;
    }
    const view = e.state || {};
    state.tab = view.tab || 'ozet';
    state.adminSubTab = view.sub || null;
    render();
  });

  function switchTab(tabId) {
    const changed = state.tab !== tabId;
    state.tab = tabId;
    if (changed) pushView();
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /** Sağ üstte kimin giriş yaptığını gösterir: daire sakini ve/veya yetkili. */
  function updateIdentity() {
    const el = document.getElementById('header-kimlik');
    if (!el) return;
    const d = state.residentData && state.residentData.daire;
    const s = state.adminData && state.adminData.staff;
    let ad = '', alt = '';
    if (s) {
      const roller = { sahip: 'Sistem Sahibi', yonetici: 'Yönetici', gorevli: 'Görevli', denetci: 'Denetçi' };
      ad = String(s.ad_soyad || '').replace(/\s*\(.*\)\s*$/, '');
      alt = (roller[s.rol] || 'Yetkili') + (d ? ' · Daire ' + d.daire_no : '');
    } else if (d) {
      const malik = d.sub_role && d.sub_role !== 'sakin';
      ad = (malik && d.ev_sahibi_adi) || d.sakin_adi || '';
      alt = 'Daire ' + d.daire_no + (malik ? ' · Ev Sahibi' : '');
    }
    el.hidden = !alt;
    el.setAttribute('data-hedef', s ? 'yonetim' : 'dairem');
    el.querySelector('strong').textContent = ad;
    el.querySelector('small').textContent = alt;
  }

  // ---------------- İLK GİRİŞ: KVKK + TELEFON ----------------
  function needsOnboarding() {
    const d = state.residentData && state.residentData.daire;
    if (!d || d.telefon === undefined) return false; // eski sunucu sürümünde sorulmaz
    return !d.telefon || (d.sub_role === 'sakin' && !d.kvkk_onayli);
  }

  function updateOnboarding() {
    let el = document.getElementById('onboard-modal');
    if (!needsOnboarding()) { if (el) el.remove(); return; }
    if (el) return;
    const d = state.residentData.daire;
    el = document.createElement('div');
    el.id = 'onboard-modal';
    el.className = 'modal-backdrop open zorunlu';
    el.innerHTML =
      '<div class="modal-card"><div class="modal-header"><h3>Hoş geldiniz · Daire ' + Number(d.daire_no) + '</h3></div>' +
      '<div class="modal-body"><form onsubmit="App.handleOnboard(event)">' +
      '<p class="small-txt">Devam etmek için aydınlatma metnini onaylayıp cep telefonunuzu yazın. Bu bilgiler bir kez istenir.</p>' +
      '<div class="bildir-metin small-txt"><strong>KVKK Aydınlatma Metni</strong>\nAd soyad, daire numarası, telefon ve aidat/ödeme bilgileriniz ' +
      Utils.escapeHtml((state.publicData && state.publicData.settings && state.publicData.settings.yonetici_ad) || 'bina yönetimi') +
      ' tarafından bina gelir-gider takibi, bakım işleri ve size bilgi vermek amacıyla işlenir. Size bildirim gönderebilmek için telefonunuzun bildirim anahtarı da saklanır. Telefonunuzu yalnızca yetkili yönetim görür; diğer sakinlerle ve üçüncü kişilerle paylaşılmaz. Bilgilerinizin düzeltilmesini veya silinmesini yönetimden isteyebilirsiniz.</div>' +
      '<label class="onay-satir"><input type="checkbox" name="onay" required> <span>Okudum, onaylıyorum.</span></label>' +
      '<div class="form-group"><label>Cep Telefonunuz</label><input name="telefon" type="tel" inputmode="numeric" autocomplete="tel" class="input-text" placeholder="05XX XXX XX XX" maxlength="16" required value="' + Utils.escapeHtml(Utils.formatPhone(d.telefon || '')) + '"><div class="muted small-txt" style="margin-top:4px;">Başındaki 0\'ı yazmasanız da olur; düzeltilir.</div></div>' +
      '<button type="submit" class="btn btn-primary btn-block">Kaydet ve Devam Et</button>' +
      '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="App.logoutResident()">Çıkış</button>' +
      '</form></div></div>';
    document.body.appendChild(el);
  }

  async function handleOnboard(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const sorun = Utils.phoneProblem(fd.get('telefon'), { mobile: true, required: true });
    if (sorun) { Utils.toast(sorun, 'error'); return; }
    setLoading(true);
    try {
      const res = await Api.call('resident_onboard', { token: state.residentData.daire.token, telefon: Utils.phoneStore(fd.get('telefon')), onay: true });
      state.residentData.daire.telefon = res.telefon;
      state.residentData.daire.kvkk_onayli = true;
      Utils.toast('Bilgileriniz kaydedildi.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ---------------- İLK GİRİŞ: KENDİ ŞİFRESİNİ SEÇME ----------------
  // Verilen şifre (QR kartında yazan) bir kez kullanılır; KVKK ve telefondan sonra sorulur.
  function needsNewPin() {
    const d = state.residentData && state.residentData.daire;
    return Boolean(d && d.sifre_degismeli && !needsOnboarding());
  }

  function updateNewPin() {
    let el = document.getElementById('pin-modal');
    if (!needsNewPin()) { if (el) el.remove(); return; }
    if (el) return;
    el = document.createElement('div');
    el.id = 'pin-modal';
    el.className = 'modal-backdrop open zorunlu';
    el.innerHTML =
      '<div class="modal-card"><div class="modal-header"><h3>Kendi şifrenizi seçin</h3></div>' +
      '<div class="modal-body"><p>Size verilen şifre yalnızca ilk giriş içindir. Sadece sizin bileceğiniz <strong>4 rakamlı</strong> yeni bir şifre yazın ve unutmayın.</p>' +
      '<form onsubmit="App.pinChangeSubmit(event)">' + pinFields() +
      '<button type="submit" class="btn btn-primary btn-block">Şifremi Kaydet</button>' +
      '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="App.logoutResident()">Çıkış</button>' +
      '</form></div></div>';
    document.body.appendChild(el);
  }

  function render() {
    // Nav aktif durumu
    document.querySelectorAll('[data-tab]').forEach(function (btn) {
      btn.classList.toggle('active', btn.getAttribute('data-tab') === state.tab);
    });

    updateNotificationBadge();
    updateIdentity();
    updateOnboarding();
    updateNewPin();
    if (window.Bildirim) Bildirim.update(state, needsOnboarding() || needsNewPin());
    updateGuideButton();
    if (window.Deneme) Deneme.update(state);
    const root = document.getElementById('app-root');
    if (!root) return;

    if (!state.publicData) {
      root.innerHTML = state.loadError
        ? '<div class="card text-center" style="padding:32px;"><h3>Bağlantı kurulamadı</h3><p class="muted" style="margin:10px 0 18px;">İnternetinizi kontrol edip tekrar deneyin.</p><button class="btn btn-primary btn-block" onclick="location.reload()">Tekrar Dene</button></div>'
        : '<div class="card text-center" style="padding:40px;"><p class="muted">Veriler yükleniyor...</p></div>';
      return;
    }

    if (state.tab === 'ozet') root.innerHTML = UiPublic.renderOverview(state.publicData);
    else if (state.tab === 'faturalar') root.innerHTML = UiPublic.renderExpenses(state.publicData);
    else if (state.tab === 'odemeler') root.innerHTML = UiPublic.renderPaymentMatrix(state.publicData);
    else if (state.tab === 'pano') root.innerHTML = UiPublic.renderBoard(state.publicData);
    else if (state.tab === 'takvim') root.innerHTML = UiPublic.renderCalendarTab(state.publicData);
    else if (state.tab === 'planlar') root.innerHTML = UiPublic.renderPlansAndPolls(state.publicData);
    else if (state.tab === 'rehber') root.innerHTML = UiPublic.renderDirectory(state.publicData);
    else if (state.tab === 'dairem') root.innerHTML = UiResident.renderResidentView(state.residentData, state.publicData);
    else if (state.tab === 'yonetim') root.innerHTML = UiAdmin.renderAdminDashboard(state.adminData, state.publicData);
  }

  function changePublicPeriod(donem) {
    loadPublicData(donem, true);
  }

  function setExpenseFilter(donem) {
    state.expensePeriodFilter = donem;
    render();
  }

  function setMatrixFilter(f) {
    state.matrixFilter = f;
    render();
  }

  function setMatrixSearch(q) {
    state.matrixSearch = q;
    render();
  }

  function setAdminSubTab(sub) {
    state.adminSubTab = sub;
    pushView();
    render();
  }

  // ---------------- RESIDENT ACTIONS ----------------

  async function handleResidentLogin(e) {
    e.preventDefault();
    const daireNo = document.getElementById('res-daire-no').value;
    const pin = document.getElementById('res-pin').value.trim();
    setLoading(true);
    try {
      const data = await Api.call('resident_login', { daire_no: Number(daireNo), pin: pin, cihaz: localStorage.getItem(CIHAZ_KEY + Number(daireNo)) || '' });
      if (data.cihaz_anahtari) localStorage.setItem(CIHAZ_KEY + Number(daireNo), data.cihaz_anahtari);
      state.residentData = data;
      localStorage.setItem(RES_TOKEN_KEY, data.daire.token);
      trackDeviceUsage('login');
      Utils.toast('Daire ' + data.daire.daire_no + ' girişi başarılı.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ---------------- ŞİFREMİ UNUTTUM / DEĞİŞTİR ----------------
  const CIHAZ_KEY = 'aydinci_cihaz_';
  let forgotNo = 0;

  function pinFields() {
    const attrs = ' type="password" inputmode="numeric" maxlength="4" pattern="\\d{4}" class="input-text input-lg" required';
    return '<div class="form-group"><label>Yeni şifreniz (4 rakam)</label><input name="yeni_pin"' + attrs + '></div>' +
      '<div class="form-group"><label>Yeni şifreniz (tekrar)</label><input name="tekrar"' + attrs + '></div>';
  }

  function readNewPin(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (fd.get('yeni_pin') !== fd.get('tekrar')) { Utils.toast('İki şifre aynı değil.', 'error'); return ''; }
    return String(fd.get('yeni_pin'));
  }

  function forgotHelp() {
    const cfg = (state.publicData && state.publicData.settings) || {};
    const tel = cfg.yonetici_tel || cfg.gorevli_tel;
    return tel ? '<p class="small-txt" style="margin-top:12px;text-align:center;"><a target="_blank" rel="noopener" href="' +
      Utils.escapeHtml(Utils.buildWhatsAppUrl(tel, 'Merhaba, Daire ' + forgotNo + ' için giriş yapamıyorum.')) + '">QR kartınız da yoksa yönetime yazın</a></p>' : '';
  }

  async function forgotPin() {
    forgotNo = Number(document.getElementById('res-daire-no').value);
    if (!forgotNo) { Utils.toast('Önce daire numaranızı seçin.', 'error'); return; }
    setLoading(true);
    try {
      await Api.call('forgot_check', { daire_no: forgotNo, cihaz: localStorage.getItem(CIHAZ_KEY + forgotNo) || '' });
      Gonder.modal('Yeni Şifre Belirleyin', '<p>Bu telefon <strong>Daire ' + forgotNo + '</strong> olarak tanınıyor.</p>' +
        '<form onsubmit="App.forgotSubmit(event)">' + pinFields() + '<button type="submit" class="btn btn-primary btn-block">Kaydet ve Gir</button></form>');
    } catch (err) {
      Gonder.modal('Şifremi Unuttum', '<p>' + Utils.escapeHtml(err.message) + '</p>' + forgotHelp());
    } finally {
      setLoading(false);
    }
  }

  async function forgotSubmit(e) {
    const pin = readNewPin(e);
    if (!pin) return;
    try {
      const res = await Api.call('forgot_reset', { daire_no: forgotNo, cihaz: localStorage.getItem(CIHAZ_KEY + forgotNo) || '', yeni_pin: pin });
      state.residentData = await Api.call('resident_login', { token: res.token });
      localStorage.setItem(RES_TOKEN_KEY, res.token);
      Gonder.close();
      Utils.toast('Şifreniz değiştirildi, giriş yapıldı.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function openPinChange() {
    Gonder.modal('Şifremi Değiştir', '<form onsubmit="App.pinChangeSubmit(event)">' + pinFields() +
      '<button type="submit" class="btn btn-primary btn-block">Şifremi Kaydet</button></form>');
  }

  async function pinChangeSubmit(e) {
    const pin = readNewPin(e);
    if (!pin) return;
    try {
      await Api.call('change_pin', { token: localStorage.getItem(RES_TOKEN_KEY), yeni_pin: pin });
      state.residentData.daire.pin = pin;
      state.residentData.daire.sifre_degismeli = false;
      Api.forgetSession('daire'); // saklı eski bilgi yeniden şifre sordurmasın
      Gonder.close();
      render();
      Utils.toast('Yeni şifreniz kaydedildi.');
    } catch (err) {
      Utils.toast(err.message, 'error');
    }
  }

  function logoutResident() {
    if (window.Bildirim) Bildirim.cikis('daire');
    localStorage.removeItem(RES_TOKEN_KEY);
    Api.forgetSession('daire');
    state.residentData = null;
    Utils.toast('Daire oturumu kapatıldı.');
    render();
  }

  async function acceptKvkk() {
    if (!state.residentData) return;
    setLoading(true);
    try {
      await Api.call('resident_kvkk_accept', { token: state.residentData.daire.token });
      state.residentData.daire.kvkk_onayli = true;
      Utils.toast('KVKK Aydınlatma Metni onayınız kaydedildi.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function confirmMoney(value, question) {
    const n = Utils.parseTL(value);
    if (!(n > 0)) { Utils.toast('Geçerli bir tutar yazın. Örnek: 2400 veya 2.400,50', 'error'); return false; }
    return window.confirm(Utils.formatTL(n) + ' ' + question);
  }

  async function handleResidentPaymentSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!confirmMoney(fd.get('tutar'), 'ödeme yaptığınızı yönetime bildirmek istiyor musunuz?')) return;
    const file = fd.get('foto');
    setLoading(true);
    try {
      const base64 = (file && file.size > 0) ? await Utils.compressImage(file) : '';
      await Api.call('resident_submit_payment', {
        token: state.residentData.daire.token,
        donem: fd.get('donem'),
        tutar: Utils.parseTL(fd.get('tutar')),
        tur: fd.get('tur'),
        odeme_tarihi: fd.get('odeme_tarihi'),
        aciklama: fd.get('aciklama'),
        foto_base64: base64
      });
      state.residentData = await Api.call('resident_login', { token: state.residentData.daire.token });
      Utils.toast('Ödeme bildiriminiz yönetici onayına iletildi.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleResidentComplaintSubmit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const file = fd.get('foto');
    setLoading(true);
    try {
      const base64 = (file && file.size > 0) ? await Utils.compressImage(file) : '';
      await Api.call('resident_submit_complaint', {
        token: state.residentData.daire.token,
        kategori: fd.get('kategori'),
        baslik: fd.get('baslik'),
        aciklama: fd.get('aciklama'),
        foto_base64: base64
      });
      state.residentData = await Api.call('resident_login', { token: state.residentData.daire.token });
      Utils.toast('Bildiriminiz yönetici ve görevliye iletildi.');
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function votePoll(anketId, secenekIndex) {
    if (!state.residentData) {
      Utils.toast('Oy vermek için önce Benim Dairem sekmesinden giriş yapınız.', 'error');
      return;
    }
    setLoading(true);
    try {
      await Api.call('resident_vote', {
        token: state.residentData.daire.token,
        anket_id: anketId,
        secenek_index: secenekIndex
      });
      Api.clearCache();
      // İki yenileme birlikte istenir (sırayla beklemek yerine).
      const daireIstek = Api.call('resident_login', { token: state.residentData.daire.token });
      const genelIstek = loadPublicData(state.activeDonem, true, true);
      state.residentData = await daireIstek;
      await genelIstek;
      Utils.toast('Oyunuz daireniz adına kaydedildi.');
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  // ---------------- STAFF & ADMIN ACTIONS ----------------

  async function handleStaffLogin(e) {
    e.preventDefault();
    const pin = document.getElementById('staff-pin').value.trim();
    setLoading(true);
    try {
      const staff = await Api.call('staff_login', { staff_pin: pin });
      localStorage.setItem(STAFF_TOKEN_KEY, staff.token);
      state.adminData = await Api.call('admin_dashboard', { staff_token: staff.token });
      state.adminSubTab = null;
      Utils.toast('Hoş geldiniz, ' + staff.ad_soyad);
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function logoutStaff() {
    if (window.Bildirim) Bildirim.cikis('yetkili');
    localStorage.removeItem(STAFF_TOKEN_KEY);
    Api.forgetSession('yetkili');
    state.adminData = null;
    state.adminSubTab = null;
    Gonder.reset();
    state.lastShareMessage = '';
    state.aptViewMode = 'defter';
    state.aptSearch = '';
    state.aptMissingPhoneOnly = false;
    state.usageFilter = 'tumu';
    Utils.toast('Yetkili oturumu kapatıldı.');
    render();
  }

  async function refreshAdmin() {
    const token = localStorage.getItem(STAFF_TOKEN_KEY);
    if (!token) return;
    setLoading(true);
    try {
      Api.clearCache();
      // İki yenileme birlikte istenir (sırayla beklemek yerine).
      const yonetimIstek = Api.call('admin_dashboard', { staff_token: token });
      const genelIstek = loadPublicData(state.activeDonem, true, true);
      state.adminData = await yonetimIstek;
      await genelIstek;
      // Genel veri daha önce gelip eski yönetim verisiyle çizmiş olabilir: yeni veriyle yeniden çiz.
      render();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreatePeriod(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    setLoading(true);
    try {
      await Api.call('admin_create_period', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        donem: fd.get('donem'),
        aidat_tutari: Number(fd.get('aidat_tutari')),
        isinma_tutari: Number(fd.get('isinma_tutari')),
        demirbas_tutari: Number(fd.get('demirbas_tutari')),
        demirbas_aciklama: fd.get('demirbas_aciklama'),
        son_odeme_gunu: fd.get('son_odeme_gunu')
      });
      Utils.toast(fd.get('donem') + ' tahakkuku 51 daireye tanımlandı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleAdminRecordPayment(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    if (!confirmMoney(fd.get('tutar'), '— Daire ' + fd.get('daire_no') + ' için ödeme kaydedilsin mi?')) return;
    setLoading(true);
    try {
      let fotoBase64 = '';
      const file = fd.get('foto');
      if (file && file.size > 0) fotoBase64 = await Utils.prepareUploadFile(file);
      await Api.call('admin_record_payment', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        daire_no: Number(fd.get('daire_no')),
        donem: fd.get('donem'),
        tutar: Utils.parseTL(fd.get('tutar')),
        tur: fd.get('tur'),
        yontem: fd.get('yontem'),
        odeme_tarihi: fd.get('odeme_tarihi'),
        aciklama: fd.get('aciklama'),
        foto_base64: fotoBase64
      });
      Utils.toast('Ödeme onaylı olarak işlendi.');
      Bildir.payment(state.adminData, Number(fd.get('daire_no')), Utils.parseTL(fd.get('tutar')), 'onaylandi');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handlePaymentStatus(id, durum) {
    setLoading(true);
    try {
      await Api.call('admin_update_payment_status', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        id: id, durum: durum
      });
      Utils.toast('Ödeme durumu güncellendi.');
      const odeme = ((state.adminData && state.adminData.payments) || []).find(function (x) { return String(x.id) === String(id); });
      if (odeme) Bildir.payment(state.adminData, odeme.daire_no, odeme.tutar, durum);
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteExpense(id) {
    if (!confirm('Bu gider kaydını silmek istediğinize emin misiniz? (İşlem günlüğüne kaydedilecektir.)')) return;
    setLoading(true);
    try {
      await Api.call('admin_delete_expense', { staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id });
      Utils.toast('Gider silindi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddBankStatement(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const file = fd.get('foto');
    setLoading(true);
    try {
      const base64 = (file && file.size > 0) ? await Utils.compressImage(file) : '';
      await Api.call('admin_add_bank_statement', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        donem: fd.get('donem'),
        banka_bakiyesi: Utils.parseTL(fd.get('banka_bakiyesi')),
        notlar: fd.get('notlar'),
        foto_base64: base64
      });
      offerShare(['*' + siteName() + ' — Banka Ekstresi Yayınlandı*', fd.get('donem') + ' dönem sonu bakiyesi: ' + Utils.formatTL(fd.get('banka_bakiyesi')), 'İncelemek için: ' + Utils.getBaseUrl()]);
      Utils.toast('Banka ekstresi yayınlandı.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSavePlan(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    setLoading(true);
    try {
      await Api.call('admin_save_plan', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        baslik: fd.get('baslik'),
        aciklama: fd.get('aciklama'),
        tahmini_maliyet: Utils.parseTL(fd.get('tahmini_maliyet')),
        hedef_tarih: fd.get('hedef_tarih'),
        durum: fd.get('durum'),
        gider_tipi: fd.get('gider_tipi'),
        teklifler: fd.get('teklifler')
      });
      Utils.toast('Planlanan iş eklendi.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleCreatePoll(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const secenekler = String(fd.get('secenekler') || '').split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
    setLoading(true);
    try {
      await Api.call('admin_save_poll', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        soru: fd.get('soru'),
        secenekler: secenekler,
        son_tarih: fd.get('son_tarih')
      });
      offerShare(['*' + siteName() + ' — Yeni Anket*', fd.get('soru'), 'Oy vermek için: ' + Utils.getBaseUrl()]);
      Utils.toast('Anket yayınlandı.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddDocument(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const file = fd.get('foto');
    setLoading(true);
    try {
      const base64 = (file && file.size > 0) ? await Utils.compressImage(file) : '';
      await Api.call('admin_add_document', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        tarih: fd.get('tarih'),
        kategori: fd.get('kategori'),
        baslik: fd.get('baslik'),
        ozet: fd.get('ozet'),
        foto_base64: base64
      });
      Utils.toast('Belge arşive eklendi.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdateComplaint(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    setLoading(true);
    try {
      await Api.call('admin_update_complaint', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        id: id, durum: fd.get('durum'), yanit: fd.get('yanit')
      });
      Utils.toast('Arıza/şikayet güncellendi.');
      const ariza = ((state.adminData && state.adminData.complaints) || []).find(function (x) { return String(x.id) === String(id); });
      Bildir.complaint(state.adminData, ariza, fd.get('durum'), fd.get('yanit'));
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function openEditApartmentModal(daireNo) {
    const d = (state.adminData.apartments || []).find(function (x) { return Number(x.daire_no) === Number(daireNo); });
    if (!d) return;
    const modal = document.getElementById('edit-apt-modal');
    modal.querySelector('[name="daire_no"]').value = d.daire_no;
    document.getElementById('edit-apt-title').textContent = 'Daire ' + d.daire_no + ' Bilgilerini Düzenle';
    modal.querySelector('[name="sakin_adi"]').value = d.sakin_adi || '';
    modal.querySelector('[name="ev_sahibi_adi"]').value = d.ev_sahibi_adi || '';
    modal.querySelector('[name="telefon"]').value = Utils.formatPhone(d.telefon || '');
    const ot = modal.querySelector('[name="ev_sahibi_tel"]'); if (ot) ot.value = Utils.formatPhone(d.ev_sahibi_tel || '');
    modal.querySelector('[name="onceki_devir_borc"]').value = d.onceki_devir_borc || 0;
    modal.querySelector('[name="kvkk_sifirla"]').checked = false;
    document.getElementById('edit-apt-kvkk').textContent = d.kvkk_onay_tarihi ? 'KVKK onayı: ' + String(d.kvkk_onay_tarihi).slice(0, 10) : 'KVKK onayı: henüz yok';
    modal.classList.add('open');
  }

  async function handleSaveApartmentEdit(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const onceki = ((state.adminData && state.adminData.apartments) || []).find(function (x) { return Number(x.daire_no) === Number(fd.get('daire_no')); });
    const sakinDegisti = Boolean(onceki && onceki.sakin_adi && String(fd.get('sakin_adi') || '').trim() !== String(onceki.sakin_adi).trim());
    const telSorun = Utils.phoneProblem(fd.get('telefon'), {});
    if (telSorun) { Utils.toast('Sakin telefonu: ' + telSorun, 'error'); return; }
    const evTelSorun = Utils.phoneProblem(fd.get('ev_sahibi_tel'), {});
    if (evTelSorun) { Utils.toast('Ev sahibi telefonu: ' + evTelSorun, 'error'); return; }
    setLoading(true);
    try {
      await Api.call('admin_update_apartment', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        daire_no: Number(fd.get('daire_no')),
        sakin_adi: fd.get('sakin_adi'),
        ev_sahibi_adi: fd.get('ev_sahibi_adi'),
        telefon: Utils.phoneStore(fd.get('telefon')),
        kvkk_sifirla: fd.get('kvkk_sifirla') === 'on',
        ev_sahibi_tel: Utils.phoneStore(fd.get('ev_sahibi_tel')),
        onceki_devir_borc: Utils.parseTL(fd.get('onceki_devir_borc'))
      });
      document.getElementById('edit-apt-modal').classList.remove('open');
      Utils.toast('Daire bilgileri güncellendi.');
      if (sakinDegisti && window.confirm('Sakin adı değişti. Daireye yeni biri taşındıysa eski kişinin girişini kapatmak için yeni giriş kodu ve link üretilsin mi?\n\n(Yalnızca isim düzeltmesi yaptıysanız İptal deyin.)')) {
        await Api.call('admin_regenerate_token', { staff_token: localStorage.getItem(STAFF_TOKEN_KEY), daire_no: Number(fd.get('daire_no')) });
        Utils.toast('Yeni giriş kodu üretildi. Yeni sakine linki gönderin.');
      }
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleRegenToken(daireNo) {
    if (!confirm('Daire ' + daireNo + ' için yeni PIN ve QR linki üretilsin mi? Eski link anında iptal olur.')) return;
    setLoading(true);
    try {
      const res = await Api.call('admin_regenerate_token', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), daire_no: daireNo
      });
      Utils.toast('Daire ' + daireNo + ' yeni PIN: ' + res.pin);
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveSettings(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const settingsObj = {};
    fd.forEach(function (v, k) { settingsObj[k] = v; });
    if (settingsObj.BASLANGIC_KASA !== undefined) {
      const kasa = Utils.parseTL(settingsObj.BASLANGIC_KASA);
      if (isNaN(kasa)) { Utils.toast('Açılış kasası için geçerli bir tutar giriniz.', 'error'); return; }
      settingsObj.BASLANGIC_KASA = String(kasa);
    }
    setLoading(true);
    try {
      await Api.call('owner_save_settings', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        settings: settingsObj
      });
      Utils.toast('Bina ve gizlilik ayarları kaydedildi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleAddStaff(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    setLoading(true);
    try {
      await Api.call('owner_save_staff', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        ad_soyad: fd.get('ad_soyad'),
        rol: fd.get('rol'),
        pin: fd.get('pin'),
        bitis_tarihi: fd.get('bitis_tarihi')
      });
      Utils.toast('Yeni yetkili/denetmen eklendi.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleToggleStaff(id, aktif) {
    setLoading(true);
    try {
      await Api.call('owner_toggle_staff', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id, aktif: aktif
      });
      Utils.toast(aktif ? 'Yetki aktifleştirildi.' : 'Yetki pasife alındı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function exportBackupJson() {
    setLoading(true);
    try {
      const data = await Api.call('admin_export_all', { staff_token: localStorage.getItem(STAFF_TOKEN_KEY) });
      Utils.downloadFile('Aydinci_Sitesi_Yedek_' + Utils.todayStr() + '.json', JSON.stringify(data, null, 2));
      Utils.toast('Tam arşiv yedeği indirildi.');
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function exportPaymentsCsv() {
    const rows = (state.adminData && state.adminData.payments) || [];
    Utils.downloadFile('Aydinci_Sitesi_Odemeler_' + Utils.todayStr() + '.csv', Utils.toCsv(rows), 'text/csv;charset=utf-8');
  }

  function exportExpensesCsv() {
    const rows = (state.adminData && state.adminData.expenses) || [];
    Utils.downloadFile('Aydinci_Sitesi_Faturalar_' + Utils.todayStr() + '.csv', Utils.toCsv(rows), 'text/csv;charset=utf-8');
  }

  // ---------------- PRINTABLES (A4 PANO & 51 DAIRE QR KART) ----------------

  function printElevatorSummary() {
    const pub = state.publicData;
    if (!pub) return;
    const s = pub.summary;
    const cfg = pub.settings;
    const baseUrl = Utils.getBaseUrl();
    const expRows = (pub.expenses || []).filter(function (g) { return g.donem === pub.activeDonem; }).map(function (g) {
      return '<tr><td>' + Utils.escapeHtml(g.tarih) + '</td><td>' + Utils.escapeHtml(g.kategori) + '</td><td>' + Utils.escapeHtml(g.aciklama) + '</td><td style="text-align:right;font-weight:bold;">' + Utils.formatTL(g.tutar) + '</td></tr>';
    }).join('');

    const html =
      '<div class="print-sheet">' +
      '  <div class="print-head">' +
      '    <div><h1>' + Utils.escapeHtml(cfg.site_adi) + '</h1><p>' + Utils.formatPeriod(pub.activeDonem) + ' Aylık Gelir-Gider ve Şeffaflık Özeti</p></div>' +
      '    <img src="' + Utils.qrImageUrl(baseUrl, 130) + '" alt="QR" style="width:110px;height:110px;">' +
      '  </div>' +
      '  <div class="print-kpis">' +
      '    <div><span>Güncel Kasa</span><strong>' + Utils.formatTL(s.guncel_kasa) + '</strong></div>' +
      '    <div><span>Aylık Gelir</span><strong>' + Utils.formatTL(s.donem_gelir) + '</strong></div>' +
      '    <div><span>Aylık Gider</span><strong>' + Utils.formatTL(s.donem_gider) + '</strong></div>' +
      '    <div><span>Tahsilat Oranı</span><strong>%' + s.tahsilat_orani + ' (' + s.odeyen_daire + '/' + s.toplam_daire + ')</strong></div>' +
      '  </div>' +
      '  <h3>Dönem Bina Faturaları ve Ortak Harcamalar</h3>' +
      '  <table class="print-table"><thead><tr><th>Tarih</th><th>Kategori</th><th>Açıklama</th><th style="text-align:right;">Tutar</th></tr></thead><tbody>' +
      (expRows || '<tr><td colspan="4">Bu dönem gider girilmedi.</td></tr>') +
      '  </tbody></table>' +
      '  <div class="print-footer">' +
      '    <div><strong>Bina Ortak Banka Hesabı:</strong> ' + Utils.escapeHtml(cfg.banka_adi) + ' · ' + Utils.escapeHtml(cfg.hesap_sahibi) + '<br><strong>IBAN:</strong> ' + Utils.escapeHtml(cfg.iban) + '</div>' +
      '    <p style="margin-top:8px;">Tüm orijinal fatura görsellerini, banka ekstresini ve kendi daire durumunuzu görmek için sağ üstteki QR kodu telefonunuzun kamerasıyla okutunuz.</p>' +
      '  </div>' +
      '</div>';

    triggerPrint(html);
  }

  function printAllDoorQrCards() {
    Gonder.printCards();
  }

  let dekontBlobUrl = '';
  // Dekont herkese açık bir linkten değil, giriş kontrolünden geçerek gelir.
  async function openDekont(id, asStaff, title) {
    const payload = { id: id };
    if (asStaff) payload.staff_token = localStorage.getItem(STAFF_TOKEN_KEY);
    else payload.token = state.residentData && state.residentData.daire.token;
    setLoading(true);
    try {
      const res = await Api.call('get_dekont', payload);
      const bin = atob(res.data);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      // Yalnızca resim veya PDF olarak açılır.
      const mime = /^(image\/(jpeg|png|webp|gif|heic)|application\/pdf)$/.test(res.mime) ? res.mime : 'image/jpeg';
      if (dekontBlobUrl) URL.revokeObjectURL(dekontBlobUrl);
      dekontBlobUrl = URL.createObjectURL(new Blob([bytes], { type: mime }));
      Utils.openImageModal(dekontBlobUrl, title || 'Ödeme Dekontu', mime === 'application/pdf');
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function triggerPrint(innerHtml) {
    const area = document.getElementById('print-area');
    area.innerHTML = innerHtml;
    setTimeout(function () { window.print(); }, 500);
  }


  function setBoardFilter(cat) {
    state.boardFilter = cat;
    render();
  }

  async function handleAddAnnouncement(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    setLoading(true);
    try {
      await Api.call('admin_save_announcement', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        kategori: fd.get('kategori'),
        tarih: fd.get('tarih'),
        baslik: fd.get('baslik'),
        ilgili_kisi: fd.get('ilgili_kisi'),
        icerik: fd.get('icerik'),
        sabitli: fd.get('sabitli') === 'on',
        takvime_ekle: fd.get('takvime_ekle') === 'on'
      });
      const sn = (state.publicData && state.publicData.settings && state.publicData.settings.site_adi) || 'Aydıncı Sitesi';
      state.lastShareMessage = UiPublic.formatBoardWhatsApp({ kategori: fd.get('kategori'), baslik: fd.get('baslik'), ilgili_kisi: fd.get('ilgili_kisi'), icerik: fd.get('icerik'), tarih: fd.get('tarih') }, sn) + '\n' + Utils.getBaseUrl();
      window.scrollTo(0, 0);
      Utils.toast('Panoda yayınlandı. WhatsApp grubunda paylaşabilirsiniz.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleTogglePinAnnouncement(id, sabitli) {
    setLoading(true);
    try {
      await Api.call('admin_save_announcement', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        id: id, sabitli: Boolean(sabitli)
      });
      Utils.toast(sabitli ? 'Paylaşım üste sabitlendi.' : 'Sabitleme kaldırıldı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteAnnouncement(id) {
    if (!confirm('Bu duyuru / teşekkür kaydı silinsin mi?')) return;
    setLoading(true);
    try {
      await Api.call('admin_delete_announcement', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id
      });
      Utils.toast('Pano kaydı silindi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function copyBoardWhatsApp(id) {
    const items = (state.adminData && state.adminData.announcements) || [];
    const it = items.find(function (x) { return String(x.id) === String(id); });
    if (!it) return;
    const siteName = (state.adminData.settings && state.adminData.settings.SITE_ADI) || 'Aydıncı Sitesi';
    const msg = UiPublic.formatBoardWhatsApp(it, siteName);
    Utils.copyText(msg, 'WhatsApp pano mesajı');
  }


  function updateNotificationBadge() {
    const badge = document.getElementById('notif-bell-badge');
    if (!badge || !state.publicData) return;
    const seen = localStorage.getItem(NOTIF_SEEN_KEY) || '';
    const items = UiPublic.buildNotificationItems(state.publicData, state.residentData);
    const pubItems = items.filter(function (it) { return !it.personal; });
    const unread = (seen ? pubItems.filter(function (it) { return String(it.date) > seen; }).length : Math.min(pubItems.length, 9))
      + items.filter(function (it) { return it.unread; }).length;
    if (unread > 0) {
      badge.textContent = unread > 9 ? '9+' : String(unread);
      badge.classList.remove('hidden');
    } else {
      badge.classList.add('hidden');
    }
    if (window.Bildirim) Bildirim.rozet(unread);
  }

  function openNotificationsModal() {
    if (!state.publicData) return;
    const items = UiPublic.buildNotificationItems(state.publicData, state.residentData);
    const body = document.getElementById('notif-drawer-body');
    if (body) {
      body.innerHTML = items.length ? items.map(function (it) {
        return (
          '<div class="flat-feed-row" onclick="App.closeNotificationsModal();App.switchTab(\'' + it.tab + '\')">' +
          '  <div class="flat-feed-meta"><span class="badge badge-navy">' + Utils.escapeHtml(it.tag) + '</span><span class="muted small-txt" style="margin-left:auto;">' + Utils.escapeHtml(String(it.date).slice(0, 10)) + '</span></div>' +
          '  <div class="flat-feed-title">' + Utils.escapeHtml(it.title) + '</div>' +
          (it.desc ? '<div class="muted small-txt">' + Utils.escapeHtml(it.desc) + '</div>' : '') +
          '</div>'
        );
      }).join('') : '<p class="muted">Yeni bildirim bulunmuyor.</p>';
    }
    const simdi = new Date();
    localStorage.setItem(NOTIF_SEEN_KEY, Utils.todayStr() + ' ' + String(simdi.getHours()).padStart(2, '0') + ':' + String(simdi.getMinutes()).padStart(2, '0') + ':' + String(simdi.getSeconds()).padStart(2, '0'));
    Bildir.markRead(state.residentData);
    updateNotificationBadge();
    const m = document.getElementById('notif-drawer-modal');
    if (m) m.classList.add('open');
  }

  function closeNotificationsModal() {
    const m = document.getElementById('notif-drawer-modal');
    if (m) m.classList.remove('open');
  }


  async function handleSelectTheme(themeKey) {
    const st = (state.adminData && state.adminData.settings) || {};
    Themes.apply(themeKey, st.LOGO_KODU || 'apartman', st.OZEL_LOGO_URL || '');
    setLoading(true);
    try {
      await Api.call('owner_save_settings', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        settings: { TEMA_KODU: themeKey }
      });
      Utils.toast('Renk teması güncellendi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSelectLogo(logoKey) {
    const st = (state.adminData && state.adminData.settings) || {};
    if (logoKey === 'ozel' && !st.OZEL_LOGO_URL) {
      Utils.toast('Önce alttan bir özel logo görseli yükleyiniz.', 'error');
      return;
    }
    Themes.apply(st.TEMA_KODU || 'bogaz_lacivert', logoKey, st.OZEL_LOGO_URL || '');
    setLoading(true);
    try {
      await Api.call('owner_save_settings', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        settings: { LOGO_KODU: logoKey }
      });
      Utils.toast('Site logosu güncellendi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleUploadCustomLogo(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const file = fd.get('foto');
    if (!file || !file.size) return;
    setLoading(true);
    try {
      const base64 = await Utils.prepareUploadFile(file, { keepPng: true });
      await Api.call('owner_upload_logo', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        foto_base64: base64
      });
      Utils.toast('Özel site logosu yüklendi ve aktifleştirildi.');
      e.target.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handleSaveApiOverride(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const url = String(fd.get('api_url') || '').trim();
    Api.setApiOverride(url);
    Utils.toast(url ? 'Canlı API bağlantısı kaydedildi, sayfa yenileniyor...' : 'Demo moduna dönüldü.');
    setTimeout(function () { window.location.reload(); }, 600);
  }

  function siteName() {
    return (state.publicData && state.publicData.settings && state.publicData.settings.site_adi) || 'Aydıncı Sitesi';
  }

  // Yayın sonrası üstte "WhatsApp'ta Aç" şeridini gösterir.
  function offerShare(lines) {
    state.lastShareMessage = lines.filter(Boolean).join('\n');
    window.scrollTo(0, 0);
  }

  function shareGeneralReminder() {
    const st = (state.adminData && state.adminData.settings) || {};
    offerShare([
      '*' + siteName() + ' — Ödeme Hatırlatması*',
      'Aidat ve fatura son ödeme günü her ayın ' + (st.SON_ODEME_GUNU || 15) + '. günüdür.',
      'Kendi daire hesabınız ve IBAN bilgisi için: ' + Utils.getBaseUrl(),
      'Ödeme yapan komşularımıza teşekkür ederiz.'
    ]);
    render();
  }

  function copyLastShareMessage() {
    if (state.lastShareMessage) Utils.copyText(state.lastShareMessage, 'WhatsApp paylaşım mesajı');
  }

  function clearLastShareMessage() {
    state.lastShareMessage = '';
    render();
  }


  function isStandaloneMode() {
    return window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
  }

  function updateGuideButton() {
    const gBtn = document.getElementById('header-guide-btn');
    const gLbl = document.getElementById('header-guide-label');
    if (!gBtn || !gLbl) return;
    const done = isStandaloneMode() || localStorage.getItem(PWA_INSTALLED_KEY) === '1';
    gBtn.classList.toggle('btn-guide-done', done);
    gBtn.classList.toggle('btn-guide-pending', !done);
    gLbl.textContent = done ? 'Kurulum ✓' : 'Ana Ekrana Ekle';
  }

  function shiftCalendarMonth(delta) {
    const parts = (state.calendarMonth || Utils.currentMonthKey()).split('-');
    const d = new Date(Number(parts[0]), Number(parts[1]) - 1 + delta, 1);
    state.calendarMonth = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0');
    state.calendarSelectedDate = '';
    render();
  }

  function resetCalendarToday() {
    state.calendarMonth = Utils.currentMonthKey();
    state.calendarSelectedDate = Utils.todayStr();
    render();
  }

  function selectCalendarDate(iso) {
    state.calendarSelectedDate = (state.calendarSelectedDate === iso) ? '' : iso;
    render();
  }

  function setCalendarViewMode(mode) {
    state.calendarViewMode = mode;
    render();
  }


  function setAptViewMode(mode) {
    state.aptViewMode = mode;
    render();
  }

  function setAptSearch(q) {
    state.aptSearch = q;
    render();
  }

  function toggleAptMissingPhone() {
    state.aptMissingPhoneOnly = !state.aptMissingPhoneOnly;
    render();
  }

  async function handleBulkSavePhones(e) {
    e.preventDefault();
    const inputs = e.target.querySelectorAll('input[data-daire]');
    const byDaire = {};
    let hata = '';
    inputs.forEach(function (inp) {
      const dNo = Number(inp.getAttribute('data-daire'));
      const field = inp.getAttribute('data-field');
      if (!byDaire[dNo]) byDaire[dNo] = { daire_no: dNo };
      const sorun = Utils.phoneProblem(inp.value, {});
      if (sorun && !hata) { hata = 'Daire ' + dNo + (field === 'ev_sahibi_tel' ? ' (ev sahibi)' : '') + ': ' + sorun; inp.focus(); }
      byDaire[dNo][field] = Utils.phoneStore(inp.value);
    });
    if (hata) { Utils.toast(hata, 'error'); return; }
    const items = Object.keys(byDaire).map(function (k) { return byDaire[k]; });
    if (!items.length) return;
    setLoading(true);
    try {
      const res = await Api.call('admin_bulk_update_phones', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        items: items
      });
      Utils.toast((res.updatedCount || items.length) + ' dairenin telefon bilgileri kaydedildi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function exportPhonesCsv() {
    const apts = (state.adminData && state.adminData.apartments) || [];
    const rows = apts.map(function (d) {
      return {
        Daire: d.daire_no,
        Kat: d.kat,
        Sakin: d.sakin_adi || '',
        Sakin_Telefon: Utils.formatPhone(d.telefon || ''),
        Ev_Sahibi: d.ev_sahibi_adi || '',
        Ev_Sahibi_Telefon: Utils.formatPhone(d.ev_sahibi_tel || '')
      };
    });
    Utils.downloadFile('Aydinci_Sitesi_Telefon_Rehberi_' + Utils.todayStr() + '.csv', Utils.toCsv(rows), 'text/csv;charset=utf-8');
  }


  function getOrCreateDeviceId() {
    let id = localStorage.getItem(DEVICE_ID_KEY);
    if (!id) {
      id = 'DEV-' + Date.now().toString(36).toUpperCase() + '-' + Math.random().toString(36).slice(2, 8).toUpperCase();
      localStorage.setItem(DEVICE_ID_KEY, id);
    }
    return id;
  }

  function isPwaInstalledNow() {
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    if (standalone) localStorage.setItem(PWA_INSTALLED_KEY, '1');
    return standalone || localStorage.getItem(PWA_INSTALLED_KEY) === '1';
  }

  function getPlatformLabel() {
    const os = Utils.detectOS();
    if (os === 'ios') return 'iPhone (iOS)';
    if (os === 'android') return 'Android';
    return 'Masaüstü';
  }

  function trackDeviceUsage(eventType) {
    try {
      const payload = {
        device_id: getOrCreateDeviceId(),
        token: localStorage.getItem(RES_TOKEN_KEY) || '',
        platform: getPlatformLabel(),
        pwa_kurulu: isPwaInstalledNow(),
        event_type: eventType || 'visit'
      };
      Api.call('track_device', payload).catch(function () {});
    } catch (e) {}
  }

  function setUsageFilter(f) {
    state.usageFilter = f;
    render();
  }

  function exportUsageLogsCsv() {
    const logs = (state.adminData && state.adminData.usageLogs) || [];
    const rows = logs.map(function (x) {
      return {
        Daire: x.daire_no === '' ? 'Ziyaretçi' : ('Daire ' + x.daire_no),
        Sakin: x.sakin_adi || '-',
        Rol: x.rol_tipi || '',
        Uygulama_Kurulu_PWA: x.pwa_kurulu ? 'Evet' : 'Hayır',
        Cihaz: x.platform || '',
        Kurulum_Tarihi: x.kurulum_tarihi || '',
        Son_Gorulme: x.son_gorulme || '',
        Giris_Sayisi: x.giris_sayisi || 1
      };
    });
    Utils.downloadFile('Aydinci_Sitesi_Kurulum_Logu_' + Utils.todayStr() + '.csv', Utils.toCsv(rows), 'text/csv;charset=utf-8');
  }


  async function handleDeletePayment(id) {
    if (!confirm('Bu ödeme kaydı silinsin mi? (Daire bakiyesi ve kasa otomatik güncellenir, işlem günlüğüne yazılır.)')) return;
    setLoading(true);
    try {
      await Api.call('admin_delete_payment', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id
      });
      Utils.toast('Ödeme kaydı silindi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleUpdatePlanStatus(id, durum) {
    setLoading(true);
    try {
      await Api.call('admin_save_plan', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id, durum: durum
      });
      Utils.toast('Planlanan iş durumu güncellendi: ' + durum);
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleTogglePollStatus(id, durum) {
    setLoading(true);
    try {
      await Api.call('admin_save_poll', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id, durum: durum
      });
      Utils.toast(durum === 'kapali' ? 'Anket oylamaya kapatıldı.' : 'Anket yeniden açıldı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleChangeStaffPin(id, name, rol) {
    const newPin = prompt(name + ' için yeni 4-6 haneli PIN kodunu yazınız:');
    if (!newPin) return;
    const clean = String(newPin).trim();
    if (!/^\d{4,6}$/.test(clean)) {
      Utils.toast('PIN kodu yalnızca 4 ile 6 rakam arasında olmalıdır.', 'error');
      return;
    }
    setLoading(true);
    try {
      await Api.call('owner_save_staff', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id, rol: rol, pin: clean
      });
      Utils.toast(name + ' PIN kodu güncellendi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }


  function getNonExemptFlatCount() {
    const apts = (state.adminData && state.adminData.apartments) || [];
    const cnt = apts.filter(function (d) { return !d.muaf; }).length;
    return cnt > 0 ? cnt : 51;
  }

  function onChargeTypeChange(sel) {
    const cfg = Utils.CHARGE_TYPES.find(function (x) { return x.value === sel.value; });
    const gTip = document.getElementById('ci-gider-tipi');
    const ozelWrap = document.getElementById('ci-ozel-tur-wrap');
    if (cfg && gTip) gTip.value = cfg.defaultGiderTipi;
    if (ozelWrap) ozelWrap.classList.toggle('hidden', sel.value !== 'Diğer');
  }

  /** Üç büyük düğmeden seçilene göre yalnızca gereken sorular görünür. */
  function onIslemChange(islem) {
    const form = document.getElementById('charge-item-form');
    if (!form) return;
    const goster = function (secici, acik) { form.querySelectorAll(secici).forEach(function (el) { el.classList.toggle('hidden', !acik); }); };
    goster('#ci-alanlar', true);
    goster('.ci-borc', islem !== 'gider');
    goster('.ci-gider', islem === 'gider' || islem === 'ikisi');
    goster('.ci-aidat', islem === 'borc');
    goster('.ci-bolme', islem !== 'borc');
    const turler = Utils.CHARGE_TYPES.filter(function (t) {
      return islem === 'borc' ? ['Aidat', 'Demirbaş', 'Diğer'].indexOf(t.value) !== -1 : t.value !== 'Aidat';
    });
    const sel = form.elements.kalem_turu;
    sel.innerHTML = turler.map(function (t) {
      const ad = t.value === 'Diğer' ? 'Başka bir şey' : t.value;
      return '<option value="' + Utils.escapeHtml(t.value) + '">' + Utils.escapeHtml(ad) + '</option>';
    }).join('');
    onChargeTypeChange(sel);
    const toplam = form.elements.toplam_tutar;
    const daire = form.elements.daire_basi_tutar;
    toplam.value = '';
    daire.value = '';
    toplam.required = islem !== 'borc';
    daire.required = islem === 'borc';
    form.elements.giris_modu.value = islem === 'borc' ? 'daire_basi' : 'toplam';
    document.getElementById('ci-tutar-label').textContent = islem === 'gider' ? 'Kaç TL ödendi?' : 'Fatura kaç TL?';
    document.getElementById('ci-split-preview').textContent = 'Tutarı yazınca hesap burada görünür.';
  }

  function recalcChargeSplit(source) {
    const topInp = document.getElementById('ci-toplam');
    const perInp = document.getElementById('ci-daire-basi');
    const box = document.getElementById('ci-split-preview');
    if (!topInp || !perInp || !box) return;
    const flatCount = getNonExemptFlatCount();
    let toplam = 0;
    let daire = 0;
    if (source === 'toplam') {
      toplam = Utils.parseTL(topInp.value) || 0;
      daire = toplam > 0 ? Utils.splitPerFlatCeil(toplam, flatCount).perFlat : 0;
      perInp.value = daire || '';
    } else {
      daire = Math.ceil(Utils.parseTL(perInp.value) || 0);
      toplam = daire * flatCount;
      topInp.value = toplam || '';
    }
    box.innerHTML = daire > 0
      ? flatCount + ' dairenin her biri <strong>' + Utils.formatTL(daire) + '</strong> ödeyecek. Toplanacak para: ' + Utils.formatTL(daire * flatCount) + '.'
      : 'Tutarı yazınca hesap burada görünür.';
  }

  function setChargePeriodFilter(donem) {
    state.chargePeriodFilter = donem;
    render();
  }

  async function handleAddChargeItem(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const islem = fd.get('islem');
    const donem = fd.get('donem');
    const tur = (fd.get('kalem_turu') === 'Diğer' && String(fd.get('ozel_tur') || '').trim()) || fd.get('kalem_turu');
    const toplam = Utils.parseTL(fd.get('toplam_tutar'));
    const aciklama = String(fd.get('aciklama') || '').trim();
    const borc = islem !== 'gider';
    if (borc) {
      const ayni = ((state.adminData && state.adminData.chargeItems) || []).some(function (c) { return c.donem === donem && c.kalem_turu === tur; });
      if (!confirmMoney(Utils.parseTL(fd.get('daire_basi_tutar')), 'borç her daireye yazılacak.\n' + tur + ' · ' + Utils.formatPeriod(donem) + (ayni ? '\n\nDİKKAT: Bu ay için "' + tur + '" daha önce yazılmış. Daireler iki kez borçlanır.' : '') + '\n\nOnaylıyor musunuz?')) return;
    } else if (!confirmMoney(toplam, 'kasadan ödendi olarak kaydedilecek.\n' + tur + '\nDairelerden para istenmeyecek.\n\nOnaylıyor musunuz?')) return;
    setLoading(true);
    try {
      const file = fd.get('foto');
      const foto = ((islem === 'gider' || islem === 'ikisi') && file && file.size > 0) ? await Utils.compressImage(file) : '';
      const staffToken = localStorage.getItem(STAFF_TOKEN_KEY);
      if (borc) {
        const res = await Api.call('admin_add_charge_item', {
          staff_token: staffToken, donem: donem,
          son_odeme_gunu: fd.get('son_odeme_gunu'),
          kalem_turu: fd.get('kalem_turu'), ozel_tur: fd.get('ozel_tur') || '',
          gider_tipi: fd.get('gider_tipi'), giris_modu: fd.get('giris_modu') || 'toplam',
          toplam_tutar: toplam, daire_basi_tutar: Utils.parseTL(fd.get('daire_basi_tutar')),
          aciklama: aciklama, fatura_tarihi: fd.get('fatura_tarihi'),
          gider_olarak_ekle: islem === 'ikisi', fatura_odenecek: islem === 'odenecek', foto_base64: foto
        });
        Utils.toast('Kaydedildi. Daire başı: ' + Utils.formatTL(res.daire_basi_tutar) + ' (Dönem toplamı: ' + Utils.formatTL(res.period_total) + ')');
        offerShare([
          '*' + siteName() + ' — ' + donem + ' Yeni Kalem*',
          tur + ': daire başı ' + Utils.formatTL(res.daire_basi_tutar),
          'Dönem toplamı (daire başı): ' + Utils.formatTL(res.period_total),
          'Ayrıntılar: ' + Utils.getBaseUrl()
        ]);
      } else {
        await Api.call('admin_add_expense', {
          staff_token: staffToken, donem: donem, tarih: fd.get('fatura_tarihi'),
          kategori: tur, gider_tipi: fd.get('gider_tipi'), tutar: toplam,
          aciklama: aciklama || (donem + ' ' + tur), foto_base64: foto
        });
        Utils.toast('Gider kaydedildi.');
        offerShare([
          '*' + siteName() + ' — Yeni Bina Faturası*',
          tur + ': ' + Utils.formatTL(toplam),
          'Ayrıntılar: ' + Utils.getBaseUrl()
        ]);
      }
      form.reset();
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handlePayBill(e, id) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const kalem = ((state.adminData && state.adminData.chargeItems) || []).find(function (c) { return String(c.id) === String(id); });
    if (!kalem || !confirmMoney(kalem.toplam_tutar, kalem.kalem_turu + ' faturası ödendi olarak kaydedilsin mi?')) return;
    setLoading(true);
    try {
      const file = fd.get('foto');
      const foto = (file && file.size > 0) ? await Utils.compressImage(file) : '';
      await Api.call('admin_pay_bill', { staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id, tarih: fd.get('tarih'), foto_base64: foto });
      Utils.toast('Fatura ödendi olarak kaydedildi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleSaveLateFee(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const aktif = fd.get('aktif') === 'on';
    const tip = fd.get('tip');
    const deger = Utils.parseTL(fd.get('deger'));
    const gun = Number(fd.get('gun'));
    if (aktif) {
      if (!(deger > 0) || deger > (tip === 'tl' ? 100000 : 100)) { Utils.toast('“Kaç?” kutusuna geçerli bir sayı yazın.', 'error'); return; }
      const miktar = tip === 'tl' ? Utils.formatTL(deger) : 'borcun %' + String(deger).replace('.', ',') + '’i';
      const uyari = (tip === 'tl' || deger > 5) ? '\n\nDİKKAT: Kanundaki aylık %5 sınırını aşabilir.' : '';
      if (!window.confirm('Son ödeme gününden ' + gun + ' gün sonra hâlâ ödemeyene ' + miktar + ' zam eklenecek.' + uyari + '\n\nOnaylıyor musunuz?')) return;
    }
    setLoading(true);
    try {
      await Api.call('owner_save_settings', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        settings: {
          GECIKME_AKTIF: aktif ? 'evet' : 'hayir', GECIKME_TIPI: tip, GECIKME_DEGER: String(deger > 0 ? deger : 5),
          GECIKME_GUN: String(gun), GECIKME_TEKRAR: fd.get('tekrar') === 'on' ? 'evet' : 'hayir'
        }
      });
      Utils.toast(aktif ? 'Gecikme zammı açıldı.' : 'Gecikme zammı kapatıldı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteLateFee(id) {
    if (!window.confirm('Bu gecikme zammı silinsin mi? Daireden istenmeyecek.')) return;
    setLoading(true);
    try {
      await Api.call('admin_delete_late_fee', { staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id });
      Utils.toast('Gecikme zammı silindi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  async function handleDeleteChargeItem(id) {
    if (!confirm('Bu dönem kalemi silinsin mi? İlgili ayın daire başı tutarı otomatik yeniden hesaplanır.')) return;
    setLoading(true);
    try {
      await Api.call('admin_delete_charge_item', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY), id: id
      });
      Utils.toast('Dönem kalemi silindi ve tahakkuk güncellendi.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  function handlePhoneEnterKey(e, inputEl) {
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const field = inputEl.getAttribute('data-field');
    const form = inputEl.closest('form');
    if (!form) return;
    const colInputs = Array.from(form.querySelectorAll('input[data-field="' + field + '"]'));
    const idx = colInputs.indexOf(inputEl);
    const nextIdx = e.shiftKey ? (idx - 1) : (idx + 1);
    if (nextIdx >= 0 && nextIdx < colInputs.length) {
      colInputs[nextIdx].focus();
      colInputs[nextIdx].select();
    }
  }

  function setWaPeriod(donem) {
    state.waPeriod = donem;
    render();
  }

  function setWaSelectedApt(daireNo) {
    state.waSelectedApt = Number(daireNo);
    render();
  }

  function openPersonalWaForApt(daireNo) {
    state.waSelectedApt = Number(daireNo);
    state.adminSubTab = 'duyuru_cikti';
    render();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function openDynamicWhatsApp(phone, textareaId) {
    const el = document.getElementById(textareaId);
    const text = el ? el.value : '';
    const url = Utils.buildWhatsAppUrl(phone || '', text);
    window.open(url, '_blank', 'noopener');
  }

  async function resetWaTemplatesToDefault() {
    if (!confirm('Ortak mesaj, şahsa özel mesaj ve hukuki bilgilendirme notu varsayılan metinlere sıfırlansın mı?')) return;
    setLoading(true);
    try {
      await Api.call('owner_save_settings', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        settings: {
          WA_HUKUKI_NOT: Utils.DEFAULT_WA_LEGAL_NOTE,
          WA_ORTAK_SABLON: Utils.DEFAULT_WA_GROUP_TEMPLATE,
          WA_KISISEL_SABLON: Utils.DEFAULT_WA_PERSONAL_TEMPLATE
        }
      });
      Utils.toast('Mesaj şablonları varsayılana sıfırlandı.');
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }


  function openInstallGuideModal(forcedOs) {
    // Android'de tarayıcı izin veriyorsa ara pencere olmadan doğrudan "Yükle" penceresi açılır (tek dokunuş).
    if (!forcedOs && Utils.detectOS() === 'android' && state.deferredInstallPrompt) {
      triggerAndroidInstall();
      return;
    }
    if (forcedOs) state.installGuideOs = forcedOs;
    else state.installGuideOs = (Utils.detectOS() === 'android') ? 'android' : 'ios';
    state.iosGuideStep = 1;
    renderInstallGuideBody();
    const m = document.getElementById('install-guide-modal');
    if (m) m.classList.add('open');
    startIosGuideAutoLoop();
  }

  function closeInstallGuideModal() {
    stopIosGuideAutoLoop();
    const m = document.getElementById('install-guide-modal');
    if (m) m.classList.remove('open');
  }

  function renderInstallGuideBody() {
    const body = document.getElementById('install-guide-body');
    if (body && state.publicData) {
      body.innerHTML = UiPublic.renderInstallGuideModal(state.publicData);
    }
  }

  function setInstallGuideOs(osKey) {
    state.installGuideOs = osKey;
    state.iosGuideStep = 1;
    renderInstallGuideBody();
    if (osKey === 'ios') startIosGuideAutoLoop();
    else stopIosGuideAutoLoop();
  }

  function setIosGuideStep(stepNum) {
    state.iosGuideStep = Number(stepNum);
    renderInstallGuideBody();
    startIosGuideAutoLoop();
  }

  function startIosGuideAutoLoop() {
    stopIosGuideAutoLoop();
    if (state.installGuideOs !== 'ios') return;
    state.iosGuideTimer = setInterval(function () {
      const m1 = document.getElementById('install-guide-modal');
      const m1Open = Boolean(m1 && m1.classList.contains('open'));
      if (!m1Open || state.installGuideOs !== 'ios') {
        stopIosGuideAutoLoop();
        return;
      }
      state.iosGuideStep = (state.iosGuideStep % 3) + 1;
      renderInstallGuideBody();
    }, 3400);
  }

  function stopIosGuideAutoLoop() {
    if (state.iosGuideTimer) {
      clearInterval(state.iosGuideTimer);
      state.iosGuideTimer = null;
    }
  }

  function onFileInputPreview(inputEl, previewId) {
    const box = document.getElementById(previewId);
    if (!box) return;
    const file = inputEl && inputEl.files && inputEl.files[0];
    if (!file) {
      box.classList.add('hidden');
      box.innerHTML = '';
      return;
    }
    const isPdf = file.type === 'application/pdf' || String(file.name).toLowerCase().endsWith('.pdf');
    const kb = Math.max(1, Math.round(file.size / 1024));
    const sizeTxt = kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB';
    box.classList.remove('hidden');
    box.innerHTML =
      '<span class="badge ' + (isPdf ? 'badge-accent' : 'badge-navy') + '">' + (isPdf ? 'PDF' : 'GÖRSEL') + '</span>' +
      '<span class="small-txt" style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">' + Utils.escapeHtml(file.name) + ' (' + sizeTxt + ')</span>' +
      '<button type="button" class="btn-text-link small-txt" onclick="document.getElementById(\'' + Utils.escapeJsAttr(inputEl.id) + '\').value=\'\';document.getElementById(\'' + Utils.escapeJsAttr(previewId) + '\').classList.add(\'hidden\');">Kaldır</button>';
  }

  async function handleToggleStaffPerm(staffId, rol, permKey, isEnabled) {
    const list = (state.adminData && state.adminData.staffList) || [];
    const target = list.find(function (u) { return String(u.id) === String(staffId); });
    if (!target) return;
    const updatedPerms = Object.assign({}, target.yetkiler || {});
    updatedPerms[permKey] = Boolean(isEnabled);
    target.yetkiler = updatedPerms;

    setLoading(true);
    try {
      await Api.call('owner_save_staff', {
        staff_token: localStorage.getItem(STAFF_TOKEN_KEY),
        id: staffId,
        rol: rol,
        yetkiler: updatedPerms
      });
      Utils.toast(target.ad_soyad + ' yetkisi ' + (isEnabled ? 'açıldı.' : 'kapatıldı.'));
      await refreshAdmin();
    } catch (err) {
      Utils.toast(err.message, 'error');
      await refreshAdmin();
    } finally {
      setLoading(false);
    }
  }

  function openNextQueuedWhatsApp(daireNo) {
    if (!state.adminData) return;
    const apt = (state.adminData.apartments || []).find(function (d) { return Number(d.daire_no) === Number(daireNo); });
    if (!apt) return;
    const donem = state.waPeriod || (state.publicData && state.publicData.activeDonem) || '';
    const msg = UiAdmin.buildAutoPersonalWaMessage(state.adminData, apt, donem);
    state.waSentQueue[daireNo] = true;
    state.waSelectedApt = Number(daireNo);
    render();
    window.open(Utils.buildWhatsAppUrl(apt.telefon || '', msg), '_blank', 'noopener');
  }

  function resetWaQueue() {
    state.waSentQueue = {};
    render();
    Utils.toast('Hatırlatma kuyruğu sıfırlandı.');
  }

  function resetDemoData() {
    if (!confirm('Demo önizleme verileri sıfırlansın mı?')) return;
    Api.resetDemo();
    localStorage.removeItem(RES_TOKEN_KEY);
    localStorage.removeItem(STAFF_TOKEN_KEY);
    localStorage.removeItem(SETUP_STEP1_KEY);
    localStorage.removeItem(PWA_INSTALLED_KEY);
    window.location.reload();
  }

  return {
    state, init, rerender: render, openDekont, switchTab, kaydir, openHelpModal, closeHelpModal, handleOnboard, openNotificationsModal, closeNotificationsModal, handleSelectTheme, handleSelectLogo, handleUploadCustomLogo, handleSaveApiOverride, isStandaloneMode, openInstallGuideModal, closeInstallGuideModal, setInstallGuideOs, setIosGuideStep, onFileInputPreview, handleToggleStaffPerm, openNextQueuedWhatsApp, resetWaQueue, shiftCalendarMonth, resetCalendarToday, selectCalendarDate, setCalendarViewMode, setAptViewMode, setAptSearch, toggleAptMissingPhone, handleBulkSavePhones, exportPhonesCsv, setUsageFilter, exportUsageLogsCsv, copyLastShareMessage, clearLastShareMessage, triggerAndroidInstall, dismissIosBanner,
    changePublicPeriod, setExpenseFilter, setMatrixFilter, setMatrixSearch, setBoardFilter, setAdminSubTab,
    handleResidentLogin, logoutResident, forgotPin, forgotSubmit, openPinChange, pinChangeSubmit, acceptKvkk, handleResidentPaymentSubmit, handleResidentComplaintSubmit, votePoll,
    handleStaffLogin, logoutStaff, shareGeneralReminder, refreshAdmin, handleCreatePeriod, handleAdminRecordPayment, handlePaymentStatus, handleDeletePayment, handleUpdatePlanStatus, onChargeTypeChange, recalcChargeSplit, onIslemChange, handlePayBill, handleSaveLateFee, handleDeleteLateFee, setChargePeriodFilter, handleAddChargeItem, handleDeleteChargeItem, handlePhoneEnterKey, setWaPeriod, setWaSelectedApt, openPersonalWaForApt, openDynamicWhatsApp, resetWaTemplatesToDefault, handleTogglePollStatus, handleChangeStaffPin,
    handleDeleteExpense, handleAddBankStatement, handleSavePlan, handleCreatePoll, handleAddDocument, handleAddAnnouncement, handleTogglePinAnnouncement, handleDeleteAnnouncement, copyBoardWhatsApp,
    handleUpdateComplaint, openEditApartmentModal, handleSaveApartmentEdit, handleRegenToken,
    handleSaveSettings, handleAddStaff, handleToggleStaff, exportBackupJson, exportPaymentsCsv, exportExpensesCsv,
    printElevatorSummary, printAllDoorQrCards, resetDemoData
  };
})();

document.addEventListener('DOMContentLoaded', function () {
  App.init();
});
