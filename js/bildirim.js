/**
 * Telefon kurulumu ve bildirimleri (Firebase Cloud Messaging, ücretsiz).
 * - Telefonda (Android/iPhone) uygulama yüklenmeden hiçbir ekran kullanılamaz (giriş öncesi dahil).
 * - Android: yükleme yapılınca simge aramadan aynı sayfada devam edilir (depo ve bildirim izni uygulamayla ortaktır).
 * - iPhone: ana ekrandaki uygulama ayrı çalışır; mutlaka simgeden açılır.
 * - Daire girişinden sonra bildirim izni zorunlu adım olarak istenir.
 * - Kaçış yok: telefonda "tarayıcıda devam et" ve yetkili için "Sonra" düğmesi yoktur.
 * - config.js içindeki FIREBASE ayarları boşsa bu dosya hiçbir şey yapmaz.
 */
window.Bildirim = (function () {
  const KAYIT_KEY = 'aydinci_push_v1';
  const SDK = 'https://www.gstatic.com/firebasejs/10.12.2/';
  const durum = { calisiyor: false, hata: '', atla: false, denenen: null, gunlukDenendi: false };

  function cfg() {
    const f = (window.APP_CONFIG && window.APP_CONFIG.FIREBASE) || {};
    return (f.apiKey && f.projectId && f.appId && f.messagingSenderId && f.vapidKey) ? f : null;
  }

  function acik() { return Boolean(cfg()) && window.location.protocol !== 'file:'; }

  function kayit() {
    try { return JSON.parse(localStorage.getItem(KAYIT_KEY) || 'null') || {}; } catch (e) { return {}; }
  }

  function daireAnahtari(st) {
    const d = st.residentData && st.residentData.daire;
    return d ? String(d.daire_no) + '-' + (d.sub_role || 'sakin') : '';
  }

  function yetkiliAnahtari(st) {
    const s = st.adminData && st.adminData.staff;
    return s ? String(s.id || s.ad_soyad || '') : '';
  }

  /** Uygulama bu telefonda yüklü mü (yükleme sırasında konan işaret veya tarayıcının kendi bilgisi). */
  function yuklu() {
    return durum.yuklu || localStorage.getItem('aydinci_pwa_installed_v6') === '1';
  }
  if (navigator.getInstalledRelatedApps) {
    navigator.getInstalledRelatedApps().then(function (liste) {
      if (liste && liste.length) { durum.yuklu = true; if (window.App && App.rerender) App.rerender(); }
    }).catch(function () {});
  }

  function telefonda() { const os = Utils.detectOS(); return os === 'ios' || os === 'android'; }

  /** Telefonda uygulama yüklenmediyse kullanım kapalıdır. Android'de yüklüyse tarayıcıda da devam edilir. */
  function ekleGerekli() {
    if (!acik() || !telefonda() || App.isStandaloneMode()) return false;
    return !(Utils.detectOS() === 'android' && yuklu());
  }

  /** Bu telefonun durumu. Telefonda önce ana ekrana ekleme, sonra bildirim izni istenir. */
  function ortam() {
    if (ekleGerekli()) return Utils.detectOS() === 'ios' ? 'ios_ekle' : 'android_ekle';
    return izinDurumu();
  }

  /** Yalnızca bildirim izninin durumu (ana ekran adımı hariç). */
  function izinDurumu() {
    const destek = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
    if (Utils.detectOS() === 'ios' && !App.isStandaloneMode()) return 'ios_ekle';
    if (!destek) return 'desteksiz';
    if (Notification.permission === 'denied') return 'reddedildi';
    if (Notification.permission === 'granted') return 'izinli';
    return 'sor';
  }

  function daireKayitli(st) {
    const k = kayit();
    return Boolean(k.fcm) && k.d === daireAnahtari(st);
  }

  function yetkiliKayitli(st) {
    const k = kayit();
    return Boolean(k.fcm) && Boolean(k.y) && k.y === yetkiliAnahtari(st) && izinDurumu() === 'izinli';
  }

  let sdkSozu = null;
  function sdkYukle() {
    if (!sdkSozu) {
      sdkSozu = Promise.all([import(SDK + 'firebase-app.js'), import(SDK + 'firebase-messaging.js')])
        .then(function (m) { return { app: m[0], msg: m[1] }; })
        .catch(function (e) { sdkSozu = null; throw e; });
    }
    return sdkSozu;
  }

  function swHazir() {
    return Promise.race([
      navigator.serviceWorker.register('./sw.js').then(function () { return navigator.serviceWorker.ready; }),
      new Promise(function (_, red) { setTimeout(function () { red(new Error('Uygulama hizmeti başlatılamadı. Sayfayı yenileyin.')); }, 15000); })
    ]);
  }

  /** Firebase anahtarını alır ve sunucuya kaydeder. */
  async function kaydet(sessiz) {
    const st = App.state;
    if (durum.calisiyor) return;
    durum.calisiyor = true;
    durum.hata = '';
    App.rerender();
    try {
      const c = cfg();
      const reg = await swHazir();
      const fb = await sdkYukle();
      const app = fb.app.getApps().length ? fb.app.getApp() : fb.app.initializeApp(c);
      const fcm = await fb.msg.getToken(fb.msg.getMessaging(app), { vapidKey: c.vapidKey, serviceWorkerRegistration: reg });
      if (!fcm) throw new Error('Bildirim anahtarı alınamadı.');
      const resToken = (st.residentData && st.residentData.daire && st.residentData.daire.token) || '';
      const staffToken = st.adminData ? (localStorage.getItem('aydinci_staff_token_v1') || '') : '';
      const res = await Api.call('push_register', {
        fcm_token: fcm, token: resToken, staff_token: staffToken,
        platform: Utils.detectOS(), device_id: localStorage.getItem('aydinci_device_id_v6') || ''
      });
      // Sunucu diğer girişin bağlantısını korur; bu sırada açık değilse telefondaki işareti de koru.
      const onceki = kayit();
      localStorage.setItem(KAYIT_KEY, JSON.stringify({
        fcm: fcm,
        d: res.daire ? ((resToken && daireAnahtari(st)) || onceki.d || '') : '',
        y: res.yetkili ? ((staffToken && yetkiliAnahtari(st)) || onceki.y || '') : '',
        gun: Utils.todayStr()
      }));
      if (sessiz !== true) Utils.toast('Bildirimler açıldı.');
    } catch (e) {
      durum.hata = hataMetni(e);
      durum.hataSayisi = (durum.hataSayisi || 0) + 1;
    } finally {
      durum.calisiyor = false;
      App.rerender();
    }
  }

  function hataMetni(e) {
    const m = String((e && e.message) || '');
    if (window.console) console.warn('Bildirim kaydı:', m);
    if (/^[A-ZÇĞİÖŞÜa-zçğıöşü].*[ğüşıöçĞÜŞİÖÇ]/.test(m) && !/firebase|messaging/i.test(m)) return m; // sunucudan gelen Türkçe mesaj
    if (/permission|denied|NotAllowed/i.test(m)) return 'Bildirim izni alınamadı. Telefon ayarından bu uygulamaya bildirim izni verip tekrar deneyin.';
    if (/fetch|network|offline|import|load/i.test(m)) return 'Bildirim servisine bağlanılamadı. İnternetinizi kontrol edip tekrar deneyin.';
    return 'Bildirimler açılamadı. Biraz sonra tekrar deneyin. (' + m.slice(0, 80) + ')';
  }

  /** "İzin Ver" düğmesi: izin penceresi doğrudan dokunuşla açılmalı (iPhone şartı). */
  async function izinIste() {
    try {
      const sonuc = await Notification.requestPermission();
      if (sonuc === 'granted') { await kaydet(); return; }
    } catch (e) {}
    App.rerender();
  }

  /** Çıkışta bu telefonun daire/yetkili bağlantısını kaldırır. */
  function cikis(kapsam) {
    const k = kayit();
    if (!k.fcm || !acik()) return;
    if (kapsam === 'yetkili') k.y = ''; else k.d = '';
    localStorage.setItem(KAYIT_KEY, JSON.stringify(k));
    if (kapsam === 'yetkili') durum.yetkiliDenenen = null;
    Api.call('push_unregister', { fcm_token: k.fcm, kapsam: kapsam }).catch(function () {});
  }

  // Günde bir kez anahtar sessizce yenilenir (Firebase anahtarı zamanla değişebilir).
  function gunlukYenile(st) {
    if (durum.gunlukDenendi || durum.calisiyor || !acik()) return;
    const k = kayit();
    if (!k.fcm || k.gun === Utils.todayStr() || izinDurumu() !== 'izinli') return;
    if (!st.residentData && !st.adminData) return;
    durum.gunlukDenendi = true;
    setTimeout(function () { kaydet(true).then(function () { durum.hata = ''; }); }, 4000);
  }

  // Yetkili girişi, bildirim izni verildikten sonra yapıldıysa telefon kaydı kendiliğinden yetkiliye de bağlanır.
  function yetkiliBagla(st) {
    if (!acik() || durum.calisiyor || !st.adminData || izinDurumu() !== 'izinli') return false;
    const a = yetkiliAnahtari(st);
    if (!a || durum.yetkiliDenenen === a || yetkiliKayitli(st)) return false;
    durum.yetkiliDenenen = a;
    setTimeout(function () { kaydet(true).then(function () { durum.hata = ''; }); }, 0);
    return true;
  }

  function talimatReddedildi() {
    const os = Utils.detectOS();
    if (os === 'ios') return 'iPhone <strong>Ayarlar</strong> › <strong>Bildirimler</strong> › <strong>Aydıncı Sitesi</strong> › <strong>Bildirimlere İzin Ver</strong> düğmesini açın.';
    if (os === 'android' && App.isStandaloneMode()) return 'Ana ekrandaki uygulama simgesine basılı tutun › <strong>Uygulama bilgisi</strong> › <strong>Bildirimler</strong> › <strong>Açık</strong>.';
    if (os === 'android') return 'Adres çubuğunun solundaki simgeye dokunun › <strong>İzinler</strong> (veya Site ayarları) › <strong>Bildirimler</strong> › <strong>İzin ver</strong>.';
    return 'Adres çubuğundaki kilit simgesine tıklayın › <strong>Bildirimler</strong> › <strong>İzin ver</strong>.';
  }

  function icerik(e, yetkili) {
    const bilgi = '<p class="small-txt">Aidat hatırlatması, ödeme onayı, arıza yanıtı ve bina duyuruları telefonunuza bildirim olarak gelsin. <strong>Devam etmek için bildirimleri açın.</strong></p>';
    const not = '<p class="muted small-txt" style="margin-top:10px;">Bildirim için telefonunuza özel bir anahtar saklanır; yalnızca bina bildirimleri için kullanılır.</p>';
    const ekleBilgi = '<p class="small-txt"><strong>Uygulamayı kullanmak için önce telefonunuza yüklemeniz gerekir.</strong> Bu adım bir kez yapılır. Sonra bildirimlere izin verirsiniz ve uygulama açılır.</p>';
    const simge = '<div style="text-align:center;margin:12px 0;"><img src="./icon-192.png" alt="" width="84" height="84" style="border-radius:20px;"><div class="small-txt"><strong>Aydıncı Sitesi</strong></div></div>';
    const uyari = function (metin) {
      return '<div class="inapp-warning-box" style="margin:10px 0;">' + Utils.icon('warning', 'ico-sm') + '<div>' + metin + '</div></div>';
    };
    let govde = '';

    if (durum.calisiyor) {
      govde = '<p class="small-txt" style="text-align:center;padding:14px 0;">Bildirimler açılıyor, lütfen bekleyin…</p>';
    } else if (e === 'ios_ekle') {
      govde = ekleBilgi +
        (Utils.isIosSafari() ? '' : uyari('iPhone\'da yükleme yalnızca <strong>Safari</strong> ile olur. Bu sayfayı Safari\'de açın (WhatsApp içindeyseniz sağ alttaki pusula simgesine veya ••• › <strong>Safari\'de Aç</strong>\'a dokunun).')) +
        '<ol class="small-txt" style="margin:8px 0 12px 20px;line-height:1.7;">' +
        '<li>Safari\'nin altındaki <strong>Paylaş</strong> simgesine (↑) dokunun.</li>' +
        '<li><strong>Ana Ekrana Ekle</strong>\'yi seçin.</li>' +
        '<li>Sağ üstte <strong>Ekle</strong>\'ye dokunun.</li></ol>' +
        uyari('<strong>Sonra Safari\'den çıkın</strong> ve ana ekranda bu simgeye dokunun. Bu sayfa uygulama değildir.') + simge +
        '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="App.openInstallGuideModal(\'ios\')">Resimli Anlatımı Göster</button>' +
        '<p class="muted small-txt" style="margin-top:8px;">Ana ekrandaki uygulama ayrı açıldığı için giriş bilgilerinizi (daire no ve şifre) bir kez yeniden yazarsınız.</p>';
    } else if (e === 'android_ekle' && App.state.deferredInstallPrompt) {
      govde = ekleBilgi +
        '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="App.triggerAndroidInstall()">Uygulamayı Yükle</button>' +
        '<p class="muted small-txt" style="text-align:center;margin-top:8px;">Açılan pencerede <strong>Yükle</strong>\'ye dokunun. Sonra bu ekrandan devam edersiniz.</p>';
    } else if (e === 'android_ekle') {
      govde = ekleBilgi +
        uyari('<strong>Chrome</strong>\'da sağ üstteki <strong>⋮</strong> menüsüne dokunun ve <strong>Uygulamayı yükle</strong> ya da <strong>Ana ekrana ekle</strong>\'yi seçin. Ekledikten sonra aşağıdaki düğmeye dokunun.<br>Sayfayı WhatsApp içinden açtıysanız önce ⋮ › <strong>Chrome\'da aç</strong>\'a dokunun.') +
        // Chrome her zaman "yüklendi" bilgisi vermez (menüden ekleme): kullanıcı kendisi ilerleyebilsin.
        (Utils.isInAppBrowser() ? '' : '<button type="button" class="btn btn-primary btn-lg btn-block" style="margin-bottom:8px;" onclick="Bildirim.ekledim()">Ekledim, Devam Et</button>') +
        '<button type="button" class="btn btn-outline btn-block" style="margin-top:4px;" onclick="App.openInstallGuideModal(\'android\')">Resimli Anlatımı Göster</button>';
    } else if (e === 'reddedildi') {
      govde = bilgi +
        '<div class="inapp-warning-box" style="margin:10px 0;">' + Utils.icon('warning', 'ico-sm') +
        '<div>Bildirim izni bu telefonda kapatılmış. Telefon ayarından açmanız gerekiyor:<br>' + talimatReddedildi() + '</div></div>' +
        '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="location.reload()">Açtım, Tekrar Dene</button>';
    } else if (e === 'desteksiz') {
      govde = '<p class="small-txt">Bu tarayıcı telefon bildirimlerini desteklemiyor.</p>' +
        '<div class="inapp-warning-box" style="margin:10px 0;">' + Utils.icon('warning', 'ico-sm') + '<div>' +
        (Utils.detectOS() === 'ios'
          ? 'Bildirim için iPhone\'unuzu <strong>iOS 16.4 veya üstüne</strong> güncelleyin.'
          : 'Bildirim alabilmek için bu sayfayı <strong>Chrome</strong> ile açın.') +
        '</div></div>' +
        '<button type="button" class="btn btn-outline btn-block" onclick="Bildirim.atla()">Bildirimsiz Devam Et</button>';
    } else {
      govde = bilgi +
        (durum.hata ? '<div class="inapp-warning-box" style="margin:10px 0;">' + Utils.icon('warning', 'ico-sm') + '<div>' + Utils.escapeHtml(durum.hata) + '</div></div>' : '') +
        '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="Bildirim.' + (e === 'izinli' ? 'kaydet' : 'izinIste') + '()">' +
        (durum.hata ? 'Tekrar Dene' : 'Bildirimlere İzin Ver') + '</button>' +
        (e === 'sor' ? '<p class="muted small-txt" style="text-align:center;margin-top:8px;">Açılan küçük pencerede <strong>İzin Ver</strong>\'e dokunun.</p>' : '') +
        // Bildirim servisi aksarsa sakin içeride kilitli kalmasın.
        ((durum.hataSayisi || 0) >= 2 ? '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Bildirim.atla()">Şimdilik Bildirimsiz Devam Et</button>' : '');
    }
    const ekleAdimi = e === 'ios_ekle' || e === 'android_ekle';
    // Telefonda kaçış yok. Yetkili "Sonra" yalnızca bilgisayarda; "Çıkış" yalnızca giriş yapılmışsa.
    const girisli = Boolean(App.state.residentData);
    const alt = durum.calisiyor ? '' :
      (yetkili && !telefonda() && !ekleAdimi
        ? '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Bildirim.atla()">Sonra (yetkili)</button>'
        : (girisli ? '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="App.logoutResident()">Çıkış</button>' : ''));
    const adim = telefonda() ? '<p class="small-txt" style="margin:0 0 8px;"><strong>' + (ekleAdimi ? '1. Adım' : '2. Adım') + ' / 2</strong> · ' + (ekleAdimi ? 'Uygulamayı yükleyin' : 'Bildirimlere izin verin') + '</p>' : '';
    return '<div class="modal-card"><div class="modal-header"><h3>' + (ekleAdimi ? 'Önce Uygulamayı Yükleyin' : 'Bildirimleri Açın') + '</h3></div><div class="modal-body">' + adim +
      govde + (durum.calisiyor || ekleAdimi ? '' : not) + alt + '</div></div>';
  }

  /** App.render() her çalıştığında çağrılır: zorunlu bildirim adımını gösterir/kaldırır. */
  function update(st, kvkkBekliyor) {
    let el = document.getElementById('push-modal');
    const kaldir = function () { if (el) el.remove(); };
    // Telefonda uygulama yüklenmediyse giriş öncesi dahil her şey kapalıdır.
    const ekle = ekleGerekli();
    if (!ekle && !kvkkBekliyor) yetkiliBagla(st);
    if (!ekle && (!acik() || !st.residentData || kvkkBekliyor || durum.atla)) { kaldir(); gunlukYenile(st); return; }
    const e = ortam();
    if (e === 'izinli' && daireKayitli(st)) { kaldir(); gunlukYenile(st); return; }
    // İzin önceden verilmişse anahtar sessizce alınır; yalnızca hata olursa pencere görünür.
    if (e === 'izinli' && !durum.hata && !durum.calisiyor && durum.denenen !== daireAnahtari(st)) {
      durum.denenen = daireAnahtari(st);
      kaydet();
      return;
    }
    const yetkili = Boolean(localStorage.getItem('aydinci_staff_token_v1'));
    const html = icerik(e, yetkili);
    if (!el) {
      el = document.createElement('div');
      el.id = 'push-modal';
      el.className = 'modal-backdrop open zorunlu';
      document.body.appendChild(el);
    }
    if (el.getAttribute('data-html') !== html) { el.innerHTML = html; el.setAttribute('data-html', html); }
  }

  function atla() { durum.atla = true; App.rerender(); }
  function ekledim() { localStorage.setItem('aydinci_pwa_installed_v6', '1'); App.rerender(); }

  /** Yönetim paneli başındaki küçük kutu: yetkili bildirimleri ve deneme bildirimi. */
  function adminKutu(dash) {
    if (!acik()) return '';
    const b = dash.bildirim || {};
    const e = izinDurumu();
    const benim = yetkiliKayitli(App.state);
    const sayi = b.daire_sayisi !== undefined ? '<span class="badge badge-neutral">' + Number(b.daire_sayisi) + ' daire bildirime açık</span>' : '';
    const sunucu = b.hazir === false ? '<div class="muted small-txt" style="margin-top:4px;">Sunucu tarafı kurulmadı: bildirimler henüz gönderilmiyor.</div>' : '';
    let sag;
    if (benim) {
      sag = '<button class="btn btn-outline btn-sm" onclick="Bildirim.deneme()">Deneme Bildirimi Gönder</button>';
    } else if (e === 'sor' || (e === 'izinli' && !durum.calisiyor)) {
      sag = '<button class="btn btn-primary btn-sm" onclick="Bildirim.' + (e === 'izinli' ? 'kaydet' : 'izinIste') + '()">Bu Telefona Bildirim Gelsin</button>';
    } else if (e === 'ios_ekle') {
      sag = '<button class="btn btn-outline btn-sm" onclick="App.openInstallGuideModal(\'ios\')">Önce Ana Ekrana Ekleyin</button>';
    } else if (e === 'reddedildi') {
      sag = '<span class="muted small-txt">İzin kapalı: telefon ayarından açın.</span>';
    } else {
      sag = durum.calisiyor ? '<span class="muted small-txt">Açılıyor…</span>' : '<span class="muted small-txt">Bu tarayıcı bildirim desteklemiyor.</span>';
    }
    return '<div class="card" style="padding:12px 14px;margin-bottom:14px;"><div class="toolbar-row" style="margin:0;align-items:center;">' +
      '<div><strong>Telefon Bildirimleri</strong> ' + sayi +
      '<div class="muted small-txt">' + (benim ? 'Bu telefon yeni ödeme bildirimi ve arıza kayıtlarını (yetkinize göre) alıyor.' : 'Yeni ödeme bildirimi ve arıza kayıtları bu telefona anında gelsin.') + '</div>' +
      (durum.hata && !st().residentData ? '<div class="text-danger small-txt">' + Utils.escapeHtml(durum.hata) + '</div>' : '') + sunucu +
      '</div><div class="btn-group">' + sag +
      (dash.staff && (dash.staff.rol === 'sahip' || (dash.staff.yetkiler || {}).kurulum_tema)
        ? '<button class="btn btn-outline btn-sm" onclick="App.setAdminSubTab(\'gorunum_bildirim\')">Bildirim Ayarları</button>' : '') +
      '</div></div></div>';
  }

  function st() { return App.state; }

  async function deneme() {
    try {
      await Api.call('admin_test_push', { staff_token: localStorage.getItem('aydinci_staff_token_v1') || '' });
      Utils.toast('Deneme bildirimi gönderildi. Birkaç saniye içinde gelmesi gerekir.');
    } catch (e) {
      Utils.toast(e.message, 'error');
    }
  }

  /** Uygulama simgesindeki sayı (destekleyen telefonlarda). */
  function rozet(sayi) {
    try {
      if (!navigator.setAppBadge) return;
      if (sayi > 0) navigator.setAppBadge(sayi).catch(function () {});
      else navigator.clearAppBadge().catch(function () {});
    } catch (e) {}
  }

  return { acik, update, kaydet, izinIste, atla, ekledim, cikis, adminKutu, deneme, rozet, ekleGerekli };
})();
