/**
 * BORÇ HATIRLAT, ŞİFRE GÖNDER, SAKİN DEĞİŞTİR ve DAİRE QR KARTLARI
 * WhatsApp kişisel numaradan kendiliğinden mesaj attırmaz; bu yüzden her kişi için
 * mesaj hazır açılır, yönetici yalnızca WhatsApp'taki gönder tuşuna basar.
 */
var Gonder = (function () {
  var st = { mode: 'borc', scope: 'gecikmis', tone: 'oto', off: {}, queue: null, i: 0, opened: false, result: {}, text: {}, busy: false, pushText: '' };
  var PUSH_METIN = 'Ödenmemiş aidatınız görünüyor. Ödediyseniz bu bildirimi dikkate almayın.';
  var TEKRAR_GUN = 3;
  var KUYRUK = 'aydinci_gonder_kuyruk_v2';
  var BEKLEYEN_KAYIT = 'aydinci_gonder_kayit_v1';

  // Kapıcı görünümü: sunucu yalnızca borçlu listesini gönderir.
  function sade() { return Boolean(dash().hatirlat); }
  function save() {
    if (!st.queue) return;
    localStorage.setItem(KUYRUK, JSON.stringify({ gun: Utils.todayStr(), kim: myId(), mode: st.mode, nos: st.queue.map(function (r) { return r.no; }),
      i: st.i, opened: st.opened, result: st.result, text: st.text }));
  }
  function clearSaved() { localStorage.removeItem(KUYRUK); }
  // Telefon WhatsApp'tayken uygulamayı kapatırsa sıra kaybolmasın.
  function restore() {
    var k;
    try { k = JSON.parse(localStorage.getItem(KUYRUK) || 'null'); } catch (e) { k = null; }
    if (!k || !canSend() || k.gun !== Utils.todayStr() || k.kim !== myId() || k.i >= k.nos.length) return;
    st.mode = sade() ? 'borc' : k.mode;
    if (st.mode === 'sifre' && !canSendCodes()) return;
    var scope = st.scope;
    st.scope = 'tum';
    var all = rows();
    st.scope = scope;
    var list = [], i = 0, currentKept = false;
    k.nos.forEach(function (no, idx) {
      var r = all.find(function (x) { return x.no === no && x.to; });
      if (!r) return; // bu arada ödemiş veya telefonu silinmiş
      if (idx < k.i) i++;
      if (idx === k.i) currentKept = true;
      list.push(r);
    });
    if (i >= list.length) { clearSaved(); return; }
    st.queue = list; st.i = i; st.opened = Boolean(k.opened) && currentKept; st.result = k.result || {}; st.text = k.text || {};
  }

  function esc(v) { return Utils.escapeHtml(v); }
  function dash() { return App.state.adminData || {}; }
  function settings() { return dash().settings || {}; }
  function token() { return localStorage.getItem('aydinci_staff_token_v1'); }
  function perms() { return (dash().staff && dash().staff.yetkiler) || {}; }
  function role() { return (dash().staff && dash().staff.rol) || ''; }
  function myId() { return (dash().staff && dash().staff.id) || ''; }
  function canSend() { return role() === 'sahip' || (role() !== 'denetci' && Boolean(perms().borc_hatirlat)); }
  function canSendCodes() { return canSend() && canCodes() && !sade(); }
  function canPhones() { return Boolean(perms().telefon_daire); }
  function canCodes() { return Boolean(perms().telefon_daire || perms().wp_yazdir); }
  function siteName() { return settings().SITE_ADI || 'Aydıncı Sitesi'; }
  function baseUrl() { return String(settings().PWA_URL || Utils.getBaseUrl()).trim().replace(/\/$/, ''); }
  function apt(no) { return (dash().apartments || []).find(function (d) { return Number(d.daire_no) === Number(no); }); }
  function link(tok) { return baseUrl() + '?t=' + encodeURIComponent(tok || ''); }
  // İlk gönderilen bağlantı: uygulamayı yükleten sayfa (kişisel anahtar Android'de girişi hazır tutar).
  function installLink(tok) { return baseUrl() + '/indir.html' + (tok ? '?t=' + encodeURIComponent(tok) : ''); }
  // Uygulama bildirimi: sunucu kuruluysa ve daire bir telefona bildirim kaydı yaptıysa gider.
  function pushInfo() { return dash().bildirim || null; }
  function pushReady() { var b = pushInfo(); return Boolean(b && b.hazir); }
  function hasPush(no) { var b = pushInfo(); return Boolean(b && (b.daireler || []).indexOf(Number(no)) !== -1); }
  // Bu ekranda bir alıcıya ulaşılabilir mi (WhatsApp numarası veya borç modunda bildirim)?
  function reachable(r) { return Boolean(r.to || (st.mode === 'borc' && r.push && pushReady())); }

  // Cep telefonunu wa.me biçimine çevirir; sabit hat veya eksik numarada boş döner.
  function waPhone(raw) {
    var text = String(raw || '').trim();
    var d = text.replace(/\D/g, '');
    var intl = text.charAt(0) === '+' || d.indexOf('00') === 0;
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.length === 11 && d.indexOf('05') === 0) return '9' + d;
    if (d.length === 10 && d.charAt(0) === '5') return '90' + d;
    if (d.indexOf('90') === 0) return d.length === 12 && d.charAt(2) === '5' ? d : '';
    if (intl && d.length >= 10 && d.length <= 15 && d.charAt(0) !== '0') return d; // yurt dışı
    return '';
  }

  function target(d) {
    var p = waPhone(d.telefon);
    if (p) return { phone: p, owner: false };
    p = waPhone(d.ev_sahibi_tel);
    if (p) return { phone: p, owner: true };
    return null;
  }

  function daysSince(no, tur) {
    var rec = ((sade() ? dash().hatirlat.mesajlar : dash().lastMessages) || {})[no];
    if (!rec || !rec[tur]) return null;
    var day = String(rec[tur]).slice(0, 10).split('-');
    var t = new Date();
    return Math.round((new Date(t.getFullYear(), t.getMonth(), t.getDate()) - new Date(day[0], day[1] - 1, day[2])) / 86400000);
  }

  function rows() {
    if (sade()) {
      st.mode = 'borc';
      return dash().hatirlat.list.filter(function (d) { return st.scope === 'gecikmis' ? d.gecikmis > 0 : true; }).map(function (d) {
        return { d: d, no: d.daire_no, to: target(d), gecikmis: d.gecikmis, ay: d.ay, gun: daysSince(d.daire_no, 'borc'), bekleyen: Boolean(d.bekleyen),
          push: hasPush(d.daire_no), gunB: daysSince(d.daire_no, 'bildirim') };
      });
    }
    var overdue = {};
    UiAdmin.computeAdminOverdueSummary(dash()).list.forEach(function (x) { overdue[x.daire_no] = x; });
    return (dash().apartments || []).filter(function (d) {
      if (st.mode === 'sifre') return Boolean(d.sakin_adi);
      if (d.muaf) return false;
      return st.scope === 'gecikmis' ? Boolean(overdue[d.daire_no]) : Number(d.kalan_borc) > 0;
    }).map(function (d) {
      var o = overdue[d.daire_no];
      return { d: d, no: d.daire_no, to: target(d), gecikmis: o ? o.overdueSum : 0, ay: o ? o.overdueMonths : 0, gun: daysSince(d.daire_no, st.mode),
        push: hasPush(d.daire_no), gunB: daysSince(d.daire_no, 'bildirim'),
        bekleyen: st.mode === 'borc' && (dash().payments || []).some(function (p) { return Number(p.daire_no) === Number(d.daire_no) && p.durum === 'onay_bekliyor'; }) };
    });
  }

  // Yakın zamanda mesaj gidenler kendiliğinden işaretsiz gelir.
  function selected(r) {
    if (!reachable(r)) return false;
    var key = st.mode + r.no;
    if (st.off[key] !== undefined) return !st.off[key];
    return !r.bekleyen && !(r.gun !== null && r.gun < TEKRAR_GUN);
  }

  function dueText() {
    if (sade()) return dash().hatirlat.son_odeme ? Utils.formatDateTR(dash().hatirlat.son_odeme) : '';
    var periods = dash().periods || [];
    var p = periods[0];
    if (!p) return '';
    return Utils.formatDateTR(Utils.buildDueDate(p.donem, p.son_odeme_gunu || settings().SON_ODEME_GUNU || 15));
  }

  function niceDebt(r) {
    var s = settings(), d = r.d;
    return [
      'Sayın ' + (d.sakin_adi || 'komşumuz') + ' (Daire ' + d.daire_no + '),',
      '',
      siteName() + ' hesabınızda ödenmemiş *' + Utils.formatTL(d.kalan_borc) + '* görünüyor.' +
        (r.gecikmis > 0 ? ' Bunun ' + Utils.formatTL(r.gecikmis) + ' kadarının son ödeme tarihi geçti.' : (dueText() ? ' Son ödeme tarihi: ' + dueText() + '.' : '')),
      '',
      'IBAN: ' + (s.IBAN || (App.state.publicData && App.state.publicData.settings.iban) || ''),
      'Alıcı: ' + (s.HESAP_SAHIBI || (App.state.publicData && App.state.publicData.settings.hesap_sahibi) || ''),
      'Açıklamaya "Daire ' + d.daire_no + '" yazmanız yeterli.',
      '',
      sade() || !(r.to && r.to.owner ? d.ev_sahibi_token : d.token) ? 'Uygulama: ' + baseUrl() : 'Hesabınızı görmek için: ' + link(r.to.owner ? d.ev_sahibi_token : d.token),
      '',
      'Ödeme yaptıysanız bu mesajı dikkate almayın. Teşekkür ederiz.'
    ].join('\n');
  }

  function message(r) {
    var d = r.d;
    if (st.mode === 'sifre') {
      var owner = r.to && r.to.owner;
      return [
        'Sayın ' + ((owner ? d.ev_sahibi_adi : d.sakin_adi) || 'komşumuz') + ',',
        '',
        siteName() + ' uygulamasını telefonunuza yükleyin (1 dakika):',
        installLink(owner ? d.ev_sahibi_token : d.token),
        '',
        'Linke dokununca yükleme sayfası açılır; adımları izleyin.',
        'iPhone kullanıyorsanız yükledikten sonra Safari\'den çıkıp *ana ekrandaki ' + siteName() + ' simgesine* dokunun.',
        '',
        '*Daire ' + d.daire_no + '* giriş bilginiz:',
        owner ? 'Giriş linkle yapılır, şifre yoktur.' : 'Şifreniz (PIN): *' + d.pin + '*',
        '',
        'Uygulama açılınca bildirimlere izin verin; izin vermeden kullanılamaz.',
        'Bu mesaj dairenizin anahtarı gibidir, lütfen başkasına iletmeyin.'
      ].join('\n');
    }
    var threshold = Math.max(1, Number(settings().ICRA_ESIK_AY || 3));
    var formal = !sade() && (st.tone === 'resmi' || (st.tone === 'oto' && r.ay >= threshold));
    // Resmî şablon sakine hitap eder; ev sahibine gönderilmez. Borç mesajında şifre gitmez.
    return formal && !(r.to && r.to.owner) && canCodes() ? UiAdmin.buildAutoPersonalWaMessage(dash(), Object.assign({}, d, { pin: '' }), dash().periods && dash().periods[0] && dash().periods[0].donem)
      .replace(/\n?\(Yedek PIN:\s*\)/g, '') : niceDebt(r);
  }

  // Gönderim kaydı: internet yoksa saklanır, sonra tekrar denenir.
  function pendingLogs() {
    try { return JSON.parse(localStorage.getItem(BEKLEYEN_KAYIT) || '[]'); } catch (e) { return []; }
  }
  function flushLogs() {
    var list = pendingLogs();
    if (!list.length) return;
    localStorage.removeItem(BEKLEYEN_KAYIT);
    list.forEach(function (x) { sendLog(x.no, x.tur); });
  }
  function sendLog(no, tur) {
    Api.call('admin_log_message', { staff_token: token(), daire_no: no, tur: tur }).catch(function (e) {
      if (!e.network) return;
      var list = pendingLogs();
      list.push({ no: no, tur: tur });
      localStorage.setItem(BEKLEYEN_KAYIT, JSON.stringify(list.slice(-100)));
    });
  }
  function mark(no, tur) {
    var d = dash();
    var book = sade() ? d.hatirlat.mesajlar : (d.lastMessages = d.lastMessages || {});
    book[no] = book[no] || {};
    book[no][tur] = Utils.todayStr();
  }
  function log(no, tur) { mark(no, tur); sendLog(no, tur); }

  // ---------------- EKRAN ----------------
  function chip(active, label, onclick) {
    return '<button type="button" class="chip ' + (active ? 'active' : '') + '" onclick="' + onclick + '">' + label + '</button>';
  }

  function renderQueue() {
    var r = st.queue[st.i];
    if (!r) {
      var sent = st.queue.filter(function (x) { return st.result[x.no] === 'sent'; });
      var skipped = st.queue.filter(function (x) { return st.result[x.no] !== 'sent'; });
      return '<div class="card gq-card"><h3>Bitti: ' + sent.length + ' mesaj gönderildi</h3>' +
        (skipped.length ? '<p><strong>Gönderilmeyen ' + skipped.length + ' kişi:</strong><br>' +
          skipped.map(function (x) { return 'Daire ' + x.no + ' · ' + esc(x.d.sakin_adi || 'Boş'); }).join('<br>') +
          '</p><p class="muted small-txt">Listede işaretli kalırlar; tekrar deneyebilirsiniz.</p>' : '') +
        '<button class="btn btn-primary btn-block" onclick="Gonder.stop()">Listeye Dön</button></div>';
    }
    var last = st.i === st.queue.length - 1;
    var text = st.text[r.no] !== undefined ? st.text[r.no] : message(r);
    return '<div class="card gq-card">' +
      '<div class="muted">' + (st.i + 1) + ' / ' + st.queue.length + (r.to.owner ? ' · EV SAHİBİNE' : '') + '</div>' +
      '<progress class="gq-progress" max="' + st.queue.length + '" value="' + st.i + '"></progress>' +
      '<h3>Daire ' + r.no + ' · ' + esc(r.d.sakin_adi || 'Boş') + '</h3>' +
      '<div class="muted small-txt">+' + esc(r.to.phone) + (st.mode === 'borc' ? ' · Borç ' + Utils.formatTL(r.d.kalan_borc) : '') + '</div>' +
      (r.bekleyen ? '<div class="help-note-box">Bu daire ödeme bildirdi, henüz onaylanmadı. Göndermeden önce kontrol edin.</div>' : '') +
      '<textarea id="gq-text" class="input-text" rows="10" style="margin:10px 0;" oninput="Gonder.edit(this.value)">' + esc(text) + '</textarea>' +
      (st.opened
        ? '<p class="gq-ask">WhatsApp\'ta gönder tuşuna bastınız mı?</p>' +
          '<button class="btn btn-accent btn-block gq-send" onclick="Gonder.confirmSent()">' + (last ? 'Evet, Bitir' : 'Evet, Sıradakini Aç') + '</button>' +
          '<button class="btn btn-outline btn-block gq-send" style="margin-top:8px;" onclick="Gonder.openCurrent()">Hayır, Tekrar Aç</button>'
        : '<button class="btn btn-accent btn-block gq-send" onclick="Gonder.openCurrent()">WhatsApp\'ta Aç</button>' +
          '<p class="muted small-txt" style="margin:8px 0;">WhatsApp açılınca gönder tuşuna basın, sonra bu ekrana dönün.</p>') +
      '<div class="btn-group" style="margin-top:12px;">' +
      (st.i > 0 ? '<button class="btn btn-outline btn-sm" onclick="Gonder.back()">Önceki</button>' : '') +
      '<button class="btn btn-outline btn-sm" onclick="Gonder.skip()">Bu Kişiyi Atla</button>' +
      '<button class="btn btn-outline btn-sm" onclick="Gonder.stop()">Durdur</button></div></div>';
  }

  function permCard() {
    var list = dash().mesajYetkilileri;
    if (!list || !list.length) return '';
    var names = { yonetici: 'Yönetici', gorevli: 'Görevli' };
    return '<details class="card"><summary><strong>Kim mesaj gönderebilir?</strong></summary>' +
      '<p class="muted small-txt">İşaretlediğiniz kişiler borç hatırlatma gönderebilir.</p>' +
      list.map(function (u) {
        return '<label class="gq-check gq-row"><input type="checkbox" ' + (u.acik ? 'checked' : '') + ' data-id="' + esc(u.id) + '" onchange="Gonder.setPerm(this)">' +
          '<span><strong>' + esc(u.ad_soyad) + '</strong><small>' + (names[u.rol] || '') + '</small></span></label>';
      }).join('') + '</details>';
  }

  function render() {
    flushLogs();
    if (!canSend()) {
      st.queue = null;
      return '<div class="card"><p>Mesaj gönderme yetkiniz kapalı. Yöneticiden açmasını isteyin.</p></div>' + toolsCard();
    }
    if (st.mode === 'sifre' && !canSendCodes()) st.mode = 'borc';
    if (!st.queue) restore();
    if (st.queue) return renderQueue();
    var list = rows();
    var sel = list.filter(selected);
    var selWa = sel.filter(function (r) { return r.to; });
    var noPhone = list.filter(function (r) { return !r.to; });
    var total = sel.reduce(function (s, r) { return s + Number(r.d.kalan_borc || 0); }, 0);

    var head = '<div class="chip-group" style="margin-bottom:10px;">' +
      chip(st.mode === 'borc', 'Borç Hatırlat', "Gonder.set('mode','borc')") +
      (canSendCodes() ? chip(st.mode === 'sifre', 'Giriş Şifresi Gönder', "Gonder.set('mode','sifre')") : '') + '</div>';

    if (st.mode === 'borc') {
      head += '<div class="chip-group" style="margin-bottom:10px;">' +
        chip(st.scope === 'gecikmis', 'Günü geçenler', "Gonder.set('scope','gecikmis')") +
        chip(st.scope === 'tum', 'Tüm borçlular', "Gonder.set('scope','tum')") + '</div>' +
        (sade() ? '' : '<div class="form-group"><label>Mesajın üslubu</label><select class="input-select" onchange="Gonder.set(\'tone\', this.value)">' +
        '<option value="oto"' + (st.tone === 'oto' ? ' selected' : '') + '>Otomatik (uzun gecikmede resmî, diğerlerinde nazik)</option>' +
        '<option value="nazik"' + (st.tone === 'nazik' ? ' selected' : '') + '>Hep nazik</option>' +
        '<option value="resmi"' + (st.tone === 'resmi' ? ' selected' : '') + '>Hep resmî (yasal notlu)</option></select></div>');
    }

    var byPhone = {}, dup = {};
    list.forEach(function (r) { if (r.to) (byPhone[r.to.phone] = byPhone[r.to.phone] || []).push(r.no); });
    list.forEach(function (r) {
      if (r.to && byPhone[r.to.phone].length > 1) dup[r.no] = byPhone[r.to.phone].filter(function (n) { return n !== r.no; }).join(', ');
    });

    var items = list.map(function (r) {
      var on = selected(r);
      return '<div class="gq-row">' +
        '<label class="gq-check"><input type="checkbox" ' + (on ? 'checked' : '') + (reachable(r) ? '' : ' disabled') + ' onchange="Gonder.toggle(' + r.no + ', this.checked)">' +
        '<span><strong>Daire ' + r.no + '</strong> · ' + esc(r.d.sakin_adi || 'Boş Daire') +
        '<small>' + (st.mode === 'borc' ? Utils.formatTL(r.d.kalan_borc) + (r.ay ? ' · ' + r.ay + ' dönem gecikmiş' : '') + ' · ' : '') +
        (r.to ? (r.to.owner ? 'ev sahibine gider' : 'telefon kayıtlı') : '<b class="' + (r.push && st.mode === 'borc' ? '' : 'text-danger') + '">telefon yok' + (canPhones() ? '' : ' (yöneticiye bildirin)') + '</b>') +
        (st.mode === 'borc' && pushReady() ? ' · ' + (r.push ? '<b class="text-success">uygulama bildirimi açık</b>' : 'uygulama bildirimi kapalı') : '') +
        (r.gun !== null ? ' · ' + (r.gun === 0 ? 'bugün' : r.gun + ' gün önce') + ' WhatsApp mesajı gönderildi' : '') +
        (st.mode === 'borc' && r.gunB !== null ? ' · ' + (r.gunB === 0 ? 'bugün' : r.gunB + ' gün önce') + ' bildirim gönderildi' : '') +
        (r.bekleyen ? ' · <b>ödeme bildirdi, onay bekliyor</b>' : '') +
        (dup[r.no] ? ' · <b class="text-danger">aynı numara: Daire ' + dup[r.no] + '</b>' : '') + '</small></span></label>' +
        '<div class="btn-group">' +
        (r.to ? '<button class="btn btn-outline btn-xs" onclick="Gonder.one(' + r.no + ')">' + (st.mode === 'borc' && r.push && pushReady() ? 'WhatsApp' : 'Yalnız Bu') + '</button>'
          : (canPhones() ? '<button class="btn btn-outline btn-xs" onclick="App.openEditApartmentModal(' + r.no + ')">Telefon Ekle</button>' : '')) +
        (st.mode === 'borc' && r.push && pushReady() ? '<button class="btn btn-outline btn-xs" onclick="Gonder.pushOne(' + r.no + ')">Bildirim</button>' : '') +
        '</div></div>';
    }).join('');

    var paste = canPhones() ? '<details class="card"><summary><strong>Telefon numaralarını toplu yapıştır</strong></summary>' +
      '<p class="muted small-txt">Her satıra daire numarası ve telefon yazın. Örnek:<br><code>5 0532 111 22 33</code><br><code>Daire 6 - 0543 222 33 44</code></p>' +
      '<textarea id="gq-paste" class="input-text" rows="6"></textarea>' +
      '<button class="btn btn-primary btn-sm" style="margin-top:8px;" onclick="Gonder.savePaste()">Numaraları Kaydet</button></details>' : '';

    return '<div class="card">' + head +
      '<div class="gq-summary"><strong>' + sel.length + ' kişi seçili</strong>' + (st.mode === 'borc' ? ' · toplam ' + Utils.formatTL(total) : '') +
      (noPhone.length ? ' · <span class="text-danger">' + noPhone.length + ' dairede telefon yok</span>' : '') + '</div>' +
      '<button class="btn btn-accent btn-block gq-send" ' + (selWa.length && !st.busy ? '' : 'disabled') + ' onclick="Gonder.start()">' +
      (st.busy ? 'Güncel liste alınıyor…' : (st.mode === 'borc' ? 'WhatsApp ile Hatırlat' : 'Şifreleri Gönder') + ' (' + selWa.length + ')') + '</button>' +
      (st.mode === 'borc' ? pushCard(sel) : '') +
      '<div class="btn-group" style="margin:10px 0;"><button class="btn btn-outline btn-xs" onclick="Gonder.all(true)">Hepsini Seç</button><button class="btn btn-outline btn-xs" onclick="Gonder.all(false)">Hiçbirini Seçme</button></div>' +
      (items || '<p class="muted">Bu listede kimse yok.</p>') +
      '</div>' + paste + permCard() + toolsCard();
  }

  // ---------------- UYGULAMA BİLDİRİMİ ----------------
  // Bildirimde borç tutarı yazmaz. Bugün bildirim gidenlere yeniden göndermeden önce ayrıca sorulur.
  function pushCard(sel) {
    var b = pushInfo();
    if (!b) return '';
    if (!b.hazir) return '<p class="muted small-txt" style="margin-top:10px;">Uygulama bildirimi: telefon bildirimleri henüz kurulmadı.</p>';
    var selPush = sel.filter(function (r) { return r.push; });
    var scope = st.scope;
    st.scope = 'tum';
    var allDebt = rows();
    st.scope = scope;
    var allPush = allDebt.filter(function (r) { return r.push; });
    var off = allDebt.length - allDebt.filter(function (r) { return r.push; }).length;
    return '<div class="gq-push">' +
      '<button class="btn btn-primary btn-block gq-send" ' + (selPush.length && !st.busy ? '' : 'disabled') + ' onclick="Gonder.pushSelected()">' +
      'Seçililere Uygulama Bildirimi (' + selPush.length + ')</button>' +
      '<button class="btn btn-warning btn-block gq-send" style="margin-top:8px;" ' + (allPush.length && !st.busy ? '' : 'disabled') + ' onclick="Gonder.pushAll()">' +
      'Borçluların Tamamına Bildirim Gönder (' + allPush.length + ')</button>' +
      '<p class="muted small-txt" style="margin:6px 0 0;">Bildirim, uygulamayı telefonuna kurup bildirimi açan dairelere hemen ve ücretsiz gider.' +
      (off ? ' Bildirimi kapalı <strong>' + off + '</strong> borçlu daireye WhatsApp ile ulaşın.' : '') + '</p>' +
      '<details style="margin-top:6px;"><summary class="small-txt">Bildirim metnini değiştir</summary>' +
      '<textarea class="input-text" rows="3" maxlength="200" oninput="Gonder.setPushText(this.value)">' + esc(st.pushText || PUSH_METIN) + '</textarea>' +
      '<p class="muted small-txt">Başlık: “Aidat hatırlatması”. Kilit ekranında görünür; tutar yazmayın.</p></details></div>';
  }

  function setPushText(v) { st.pushText = v; }

  function sendPush(nos, label) {
    if (st.busy) return;
    var hepsi = !nos;
    var soru = hepsi ? 'Borcu olan ve bildirimi açık TÜM dairelere hatırlatma bildirimi gönderilsin mi?\n\n(Ödeme bildirip onay bekleyenlere gitmez. Bugün bildirim gönderilmiş daire varsa ayrıca sorulur.)'
      : label + ' bildirim gönderilsin mi?';
    if (!window.confirm(soru)) return;
    st.busy = true; App.rerender();
    var metin = String(st.pushText || '').trim();
    var ozel = metin && metin !== PUSH_METIN ? metin : '';
    var istek = function (daireler, tekrar) {
      return Api.call('admin_push_remind', { staff_token: token(), daireler: daireler, kapsam: 'tum', metin: ozel, tekrar: tekrar });
    };
    var toplam = { gonderilen: [], cihazsiz: [], bekleyen: [], bugun_gitti: [] };
    istek(nos || [], false)
      .then(function (res) {
        ['gonderilen', 'cihazsiz', 'bekleyen'].forEach(function (k) { toplam[k] = res[k] || []; });
        var tekrar = res.bugun_gitti || [];
        if (!tekrar.length) return null;
        // İkinci onay: bugün bildirim gönderilmiş dairelere yeniden gitsin mi?
        st.busy = false; App.rerender();
        var evet = window.confirm('Bugün bildirim gönderilmiş ' + tekrar.length + ' daire var (Daire ' + tekrar.join(', ') + ').\n\nOnlara da tekrar iletilsin mi?');
        if (!evet) { toplam.bugun_gitti = tekrar; return null; }
        st.busy = true; App.rerender();
        return istek(tekrar, true).then(function (r2) {
          toplam.gonderilen = toplam.gonderilen.concat(r2.gonderilen || []);
          toplam.cihazsiz = toplam.cihazsiz.concat(r2.cihazsiz || []);
        });
      })
      .then(function () {
        var res = toplam;
        st.busy = false;
        res.gonderilen.forEach(function (no) { mark(no, 'bildirim'); st.off['borc' + no] = true; });
        Api.clearCache();
        var notlar = [];
        if (res.bugun_gitti.length) notlar.push(res.bugun_gitti.length + ' daireye bugün zaten gittiği için tekrar gönderilmedi');
        if (res.cihazsiz.length) notlar.push(res.cihazsiz.length + ' dairenin bildirimi kapalı');
        if (res.bekleyen.length) notlar.push(res.bekleyen.length + ' daire ödeme bildirdi, onay bekliyor');
        var n = res.gonderilen.length;
        Gonder.modal(n ? 'Bildirim gönderildi' : 'Bildirim gönderilmedi',
          '<p><strong>' + n + ' daireye</strong> hatırlatma bildirimi gönderildi.' + (n ? '<br><span class="muted small-txt">Daire ' + res.gonderilen.join(', ') + '</span>' : '') + '</p>' +
          (notlar.length ? '<p class="muted small-txt">' + esc(notlar.join(' · ')) + '.</p>' : '') +
          (res.cihazsiz.length ? '<p class="small-txt">Bildirimi kapalı dairelere listeden <strong>WhatsApp ile Hatırlat</strong> düğmesiyle ulaşabilirsiniz.</p>' : '') +
          '<button class="btn btn-primary btn-block" onclick="Gonder.close()">Tamam</button>');
        App.rerender();
      })
      .catch(function (e) { st.busy = false; App.rerender(); Utils.toast(e.message, 'error'); });
  }
  function pushSelected() {
    var nos = rows().filter(function (r) { return selected(r) && r.push; }).map(function (r) { return r.no; });
    if (nos.length) sendPush(nos, nos.length + ' daireye');
  }
  function pushOne(no) { sendPush([Number(no)], 'Daire ' + no + ' için'); }
  function pushAll() { sendPush(null); }

  function toolsCard() {
    if (sade() || !(canPhones() || canCodes())) return '';
    return '<div class="card"><h3>Daire İşlemleri</h3><div class="btn-group">' +
      (canPhones() ? '<button class="btn btn-primary btn-sm" onclick="Gonder.openChange()">Sakin / Kiracı Değiştir</button>' : '') +
      (canPhones() ? '<button class="btn btn-accent btn-sm" onclick="Gonder.openNewPin()">Şifresini Unutana Yeni Şifre</button>' : '') +
      (canCodes() ? '<button class="btn btn-outline btn-sm" onclick="Gonder.openCard()">QR Kartları (İndir / Gönder)</button>' : '') +
      '</div></div>';
  }

  function openNewPin() {
    modal('Yeni Şifre Ver', '<form onsubmit="Gonder.saveNewPin(event)">' +
      '<div class="form-group"><label>Hangi daire şifresini unuttu?</label><select name="daire_no" class="input-select" required><option value="">Daire seçin…</option>' + aptOptions() + '</select></div>' +
      '<p class="muted small-txt">Yalnızca şifre değişir; kişisel link ve QR kart çalışmaya devam eder. Sakin ilk girişte kendi şifresini seçer.</p>' +
      '<button type="submit" class="btn btn-primary btn-block">Yeni Şifre Oluştur</button></form>');
  }

  function saveNewPin(e) {
    e.preventDefault();
    var no = Number(new FormData(e.target).get('daire_no'));
    var btn = e.target.querySelector('button[type=submit]');
    if (!no) return;
    btn.disabled = true;
    Api.call('admin_new_pin', { staff_token: token(), daire_no: no })
      .then(function (res) {
        return App.refreshAdmin().then(function () {
          App.rerender();
          var d = apt(no) || {};
          var phone = waPhone(d.telefon);
          var msg = 'Merhaba, ' + siteName() + ' Daire ' + no + ' yeni giriş şifreniz: *' + res.pin + '*\nUygulamayı yüklemek ve girmek için: ' + installLink(d.token) + '\nBu mesajı başkasıyla paylaşmayın.';
          modal('Daire ' + no + ' yeni şifre', '<div style="text-align:center;"><div class="gq-pin">' + esc(res.pin) + '</div></div>' +
            (phone ? '<a class="btn btn-accent btn-block" target="_blank" rel="noopener" onclick="Gonder.pinSent(' + no + ')" href="' + esc(Utils.buildWhatsAppUrl(phone, msg)) + '">WhatsApp\'tan Gönder</a>'
              : '<p class="muted">Bu dairede kayıtlı cep telefonu yok. Şifreyi sakine siz söyleyin.</p>') +
            '<button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Gonder.close()">Kapat</button>');
        });
      })
      .catch(function (err) { btn.disabled = false; Utils.toast(err.message, 'error'); });
  }

  function pinSent(no) { if (canSend()) log(no, 'sifre'); close(); }

  // ---------------- KUYRUK ----------------
  function set(k, v) { st[k] = v; App.rerender(); }
  function toggle(no, on) { st.off[st.mode + no] = !on; App.rerender(); }
  function all(on) { rows().forEach(function (r) { st.off[st.mode + r.no] = !on; }); App.rerender(); }
  function begin(list) {
    if (!list.length) return;
    st.queue = list; st.i = 0; st.opened = false; st.result = {}; st.text = {};
    save(); App.rerender(); window.scrollTo(0, 0);
  }
  // Sıraya başlamadan önce güncel liste alınır: az önce ödeyene mesaj gitmesin.
  function start() {
    if (st.busy) return;
    var wanted = rows().filter(function (r) { return selected(r) && r.to; }).map(function (r) { return r.no; });
    st.busy = true; App.rerender();
    Api.clearCache();
    Api.call('admin_dashboard', { staff_token: token() }).then(function (fresh) {
      st.busy = false;
      App.state.adminData = fresh;
      if (!canSend()) { App.rerender(); return; }
      var list = rows().filter(function (r) { return wanted.indexOf(r.no) !== -1 && r.to && selected(r); });
      var dropped = wanted.length - list.length;
      if (dropped) Utils.toast(dropped + ' daire listeden çıkarıldı (ödeme yapmış veya bildirmiş).');
      if (list.length) begin(list); else App.rerender();
    }).catch(function (e) {
      st.busy = false; App.rerender();
      Utils.toast('Güncel liste alınamadı: ' + e.message, 'error');
    });
  }
  function one(no) { begin(rows().filter(function (r) { return r.no === no && r.to; })); }
  function edit(v) { var r = st.queue && st.queue[st.i]; if (r) { st.text[r.no] = v; save(); } }
  function openCurrent() {
    var r = st.queue && st.queue[st.i];
    if (!r) return;
    var text = st.text[r.no] !== undefined ? st.text[r.no] : message(r);
    st.opened = true;
    save();
    window.open('https://wa.me/' + r.to.phone + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
    App.rerender();
  }
  // Tek dokunuş: gönderileni kaydeder ve sıradakinin WhatsApp'ını açar.
  function confirmSent() {
    var r = st.queue && st.queue[st.i];
    if (!r || !st.opened) return;
    st.result[r.no] = 'sent';
    st.off[st.mode + r.no] = true;
    log(r.no, st.mode);
    st.i++; st.opened = false;
    if (st.queue[st.i]) { openCurrent(); return; }
    clearSaved(); App.rerender();
  }
  function skip() {
    var r = st.queue[st.i];
    if (r && st.result[r.no] !== 'sent') st.result[r.no] = 'skipped';
    st.i++; st.opened = false; save();
    if (!st.queue[st.i]) clearSaved();
    App.rerender();
  }
  function back() { st.i = Math.max(0, st.i - 1); st.opened = false; save(); App.rerender(); }
  function stop() { st.queue = null; st.opened = false; clearSaved(); App.rerender(); }
  function reset() { st.queue = null; st.off = {}; st.mode = 'borc'; st.busy = false; st.opened = false; }

  // ---------------- TOPLU TELEFON ----------------
  function parsePhones(text) {
    var byFlat = {}, bad = [], repeated = [];
    String(text || '').split(/\r?\n/).forEach(function (line) {
      if (!line.trim()) return;
      var m = line.match(/^\s*(?:daire|d|no)?[\s.:#]*(\d{1,2})(?:\s*[-:;,=|)]\s*|\.?\s+)(\+?[\d\s()./-]{10,})\s*$/i);
      var d = m && apt(m[1]);
      var phone = m && waPhone(m[2]);
      if (!d || !phone) { bad.push(line.trim()); return; }
      var no = Number(m[1]);
      if (byFlat[no]) repeated.push(no);
      byFlat[no] = phone.indexOf('90') === 0 ? '0' + phone.slice(2) : '+' + phone;
    });
    var ok = Object.keys(byFlat).map(function (no) { return { daire_no: Number(no), telefon: byFlat[no] }; });
    return { ok: ok, bad: bad, repeated: repeated };
  }

  function savePaste() {
    var res = parsePhones(document.getElementById('gq-paste').value);
    if (!res.ok.length) { Utils.toast('Okunabilen numara yok. Örnek: 5 0532 111 22 33', 'error'); return; }
    var warn = res.bad.length ? '\n\nOkunamayan ' + res.bad.length + ' satır kaydedilmeyecek:\n' + res.bad.slice(0, 5).join('\n') : '';
    var changed = res.ok.filter(function (x) { var d = apt(x.daire_no); return d.telefon && waPhone(d.telefon) !== waPhone(x.telefon); });
    if (changed.length) warn += '\n\n' + changed.length + ' dairenin kayıtlı numarası değişecek: Daire ' + changed.map(function (x) { return x.daire_no; }).join(', ');
    if (res.repeated.length) warn += '\n\nAynı daire birden çok yazılmış (son satır geçerli): ' + res.repeated.join(', ');
    if (!window.confirm(res.ok.length + ' dairenin telefonu kaydedilsin mi?' + warn)) return;
    Api.call('admin_bulk_update_phones', { staff_token: token(), items: res.ok }).then(function (r) {
      Utils.toast(r.updatedCount + ' numara kaydedildi.');
      return App.refreshAdmin().then(App.rerender);
    }).catch(function (e) { Utils.toast(e.message, 'error'); });
  }

  // ---------------- PENCERE ----------------
  function modal(title, body) {
    var m = document.getElementById('gq-modal');
    if (!m) {
      m = document.createElement('div');
      m.id = 'gq-modal';
      m.className = 'modal-backdrop';
      document.body.appendChild(m);
    }
    m.innerHTML = '<div class="modal-card"><div class="modal-header"><h3>' + title + '</h3><button class="btn-icon" onclick="Gonder.close()" aria-label="Kapat">✕</button></div><div class="modal-body">' + body + '</div></div>';
    m.classList.add('open');
  }
  function close() { var m = document.getElementById('gq-modal'); if (m) m.classList.remove('open'); }

  function aptOptions(sel) {
    return (dash().apartments || []).filter(function (d) { return !d.muaf; }).map(function (d) {
      return '<option value="' + d.daire_no + '"' + (Number(sel) === d.daire_no ? ' selected' : '') + '>Daire ' + d.daire_no + ' — ' + esc(d.sakin_adi || 'Boş') + '</option>';
    }).join('');
  }

  // ---------------- SAKİN DEĞİŞTİR ----------------
  function openChange(no) {
    modal('Sakin / Kiracı Değiştir',
      '<form onsubmit="Gonder.saveChange(event)">' +
      '<div class="form-group"><label>Hangi daire?</label><select name="daire_no" class="input-select" required><option value="">Daire seçin…</option>' + aptOptions(no) + '</select></div>' +
      '<div class="form-group"><label>Yeni sakinin adı soyadı (daire boşaldıysa boş bırakın)</label><input name="sakin_adi" class="input-text"></div>' +
      '<div class="form-group"><label>Yeni sakinin telefonu</label><input name="telefon" type="tel" class="input-text" placeholder="05XX XXX XX XX" maxlength="16"></div>' +
      '<label class="gq-check" style="margin-bottom:12px;"><input type="checkbox" name="yeni_kod" checked><span>Yeni şifre ve link üret <small>Eski kişinin girişi kapanır. Ev sahibi linki de yenilenir.</small></span></label>' +
      '<button type="submit" class="btn btn-primary btn-block">Kaydet</button></form>');
  }

  function saveChange(e) {
    e.preventDefault();
    var fd = new FormData(e.target);
    var no = Number(fd.get('daire_no'));
    var d = apt(no);
    var name = String(fd.get('sakin_adi') || '').trim();
    var yeni = fd.get('yeni_kod') === 'on';
    if (!d) return;
    var sorun = Utils.phoneProblem(fd.get('telefon'), {});
    if (sorun) { Utils.toast(sorun, 'error'); return; }
    var phone = Utils.phoneStore(fd.get('telefon'));
    var debt = Number(d.kalan_borc) > 0 ? '\n\nDİKKAT: Bu dairede ' + Utils.formatTL(d.kalan_borc) + ' borç var. Borç daire hesabında kalır.' : '';
    if (!window.confirm('Daire ' + no + ': ' + (d.sakin_adi || 'Boş') + ' → ' + (name || 'Boş daire') + '\nKaydedilsin mi?' + debt)) return;
    var btn = e.target.querySelector('button[type=submit]');
    btn.disabled = true;
    Api.call('admin_update_apartment', { staff_token: token(), daire_no: no, sakin_adi: name, telefon: phone })
      .then(function () { return yeni ? Api.call('admin_regenerate_token', { staff_token: token(), daire_no: no }) : null; })
      .then(function () { return App.refreshAdmin(); })
      .then(function () {
        App.rerender();
        delete st.off['sifre' + no];
        modal('Kaydedildi: Daire ' + no, '<p><strong>' + esc(name || 'Boş daire') + '</strong> kaydedildi.' + (yeni ? ' Eski giriş kapatıldı.' : '') + '</p>' +
          (name && canCodes() ? (phone && canSendCodes() ? '<button class="btn btn-accent btn-block" onclick="Gonder.sendCode(' + no + ')">Şifreyi WhatsApp\'tan Gönder</button>' : '') +
            '<button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Gonder.openCard(' + no + ')">Yeni QR Kartını İndir / Gönder</button>' : ''));
      })
      .catch(function (err) { btn.disabled = false; Utils.toast(err.message, 'error'); });
  }

  function jump(no, mode) {
    close();
    if (!canSend() || (mode === 'sifre' && !canSendCodes())) return;
    st.mode = mode; st.scope = 'tum'; st.queue = null; clearSaved();
    App.setAdminSubTab('gonder');
    if (!rows().some(function (r) { return r.no === no && r.to; })) { Utils.toast('Bu daire için geçerli cep telefonu yok veya borcu yok.', 'error'); return; }
    one(no);
  }
  function sendCode(no) { jump(no, 'sifre'); }
  function sendDebt(no) { jump(no, 'borc'); }

  function setPerm(el) {
    el.disabled = true;
    Api.call('admin_set_message_perm', { staff_token: token(), id: el.getAttribute('data-id'), acik: el.checked }).then(function (res) {
      el.disabled = false;
      (dash().mesajYetkilileri || []).forEach(function (u) { if (u.id === res.id) u.acik = res.acik; });
      Api.clearCache();
      Utils.toast(res.acik ? 'Mesaj yetkisi açıldı.' : 'Mesaj yetkisi kapatıldı.');
    }).catch(function (e) { el.disabled = false; el.checked = !el.checked; Utils.toast(e.message, 'error'); });
  }

  // ---------------- QR KARTI ----------------
  // QR kalıcıdır. Altındaki şifre, kamerası kodu okumayanlar içindir ve ilk girişte değiştirilir.
  var PAGE_W = 1654, PAGE_H = 2339, KOLON = 3, SATIR = 4, KENAR = 40;

  function loadQr(d) {
    return new Promise(function (ok, fail) {
      var img = new Image();
      img.onload = function () { ok(img); };
      img.onerror = function () { fail(new Error('QR resmi oluşturulamadı.')); };
      img.src = Qr.dataUrl(link(d.token) + '&kart=1', d.daire_no);
    });
  }

  function drawCard(g, d, img, x, y, w, h) {
    var cx = x + w / 2, en = w - 30;
    var adres = baseUrl().replace(/^https?:\/\//, '');
    var pin = /^\d{4}$/.test(String(d.pin)) ? String(d.pin) : '';
    g.fillStyle = '#000'; g.textAlign = 'center';
    g.font = '22px Arial'; g.fillText(siteName(), cx, y + 36, en);
    g.font = 'bold 50px Arial'; g.fillText('DAİRE ' + d.daire_no, cx, y + 86);
    var s = Math.min(w - 70, h - 294);
    g.imageSmoothingEnabled = false;
    g.drawImage(img, cx - s / 2, y + 98, s, s);
    g.font = '22px Arial'; g.fillText('Telefon kameranızı kare koda tutun', cx, y + s + 124, en);
    g.fillRect(x + 40, y + h - 160, w - 80, 2);
    g.font = '21px Arial'; g.fillText('Kod okunmazsa internete şunu yazın:', cx, y + h - 133, en);
    g.font = 'bold 25px Arial'; g.fillText(adres, cx, y + h - 106, en);
    g.font = '21px Arial'; g.fillText('sonra “Dairem”e dokunun', cx, y + h - 81, en);
    if (d.sifre_secildi) {
      g.font = 'bold 25px Arial'; g.fillText('Şifre: kendi seçtiğiniz şifre', cx, y + h - 36, en);
    } else if (pin) {
      g.font = 'bold 40px Arial'; g.fillText('Şifre: ' + pin, cx, y + h - 41, en);
      g.font = '19px Arial'; g.fillText('İlk girişte kendi şifrenizi seçin', cx, y + h - 16, en);
    }
  }

  function newCanvas(w, h) {
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var g = c.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
    return c;
  }

  // A4 sayfa başına 12 kart; kesik çizgilerden düz kesilir.
  function cardPages() {
    var list = (dash().apartments || []).filter(function (d) { return !d.muaf; });
    return Promise.all(list.map(loadQr)).then(function (imgs) {
      var w = (PAGE_W - 2 * KENAR) / KOLON, h = (PAGE_H - 2 * KENAR) / SATIR, pages = [], g;
      list.forEach(function (d, i) {
        var k = i % (KOLON * SATIR);
        if (!k) {
          var c = newCanvas(PAGE_W, PAGE_H);
          pages.push(c);
          g = c.getContext('2d');
          g.strokeStyle = '#777'; g.lineWidth = 2; g.setLineDash([14, 10]);
          for (var col = 0; col <= KOLON; col++) { g.beginPath(); g.moveTo(KENAR + col * w, 0); g.lineTo(KENAR + col * w, PAGE_H); g.stroke(); }
          for (var row = 0; row <= SATIR; row++) { g.beginPath(); g.moveTo(0, KENAR + row * h); g.lineTo(PAGE_W, KENAR + row * h); g.stroke(); }
        }
        drawCard(g, d, imgs[i], KENAR + (k % KOLON) * w, KENAR + Math.floor(k / KOLON) * h, w, h);
      });
      return pages;
    });
  }

  // Sayfa resimlerinden A4 PDF (kütüphanesiz).
  function toPdf(pages) {
    var enc = new TextEncoder(), parts = [], size = 0, offsets = [];
    function push(x) { var b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); size += b.length; }
    function obj(n, body, stream) {
      offsets[n] = size;
      push(n + ' 0 obj\n' + body + '\n');
      if (stream) { push('stream\n'); push(stream); push('\nendstream\n'); }
      push('endobj\n');
    }
    push('%PDF-1.4\n');
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
    obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + pages.map(function (_, i) { return (3 + i * 3) + ' 0 R'; }).join(' ') + '] >>');
    pages.forEach(function (c, i) {
      var p = 3 + i * 3;
      var bin = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), jpg = new Uint8Array(bin.length);
      for (var k = 0; k < bin.length; k++) jpg[k] = bin.charCodeAt(k);
      var draw = 'q 595.28 0 0 841.89 0 0 cm /Im Do Q';
      obj(p, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /XObject << /Im ' + (p + 2) + ' 0 R >> >> /Contents ' + (p + 1) + ' 0 R >>');
      obj(p + 1, '<< /Length ' + draw.length + ' >>', draw);
      obj(p + 2, '<< /Type /XObject /Subtype /Image /Width ' + c.width + ' /Height ' + c.height + ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + jpg.length + ' >>', jpg);
    });
    var xref = size, n = 3 + pages.length * 3;
    push('xref\n0 ' + n + '\n0000000000 65535 f \n');
    for (var j = 1; j < n; j++) push(String(offsets[j]).padStart(10, '0') + ' 00000 n \n');
    push('trailer\n<< /Size ' + n + ' /Root 1 0 R >>\nstartxref\n' + xref + '\n%%EOF');
    return new Blob(parts, { type: 'application/pdf' });
  }

  function shareFile(blob, name) {
    var file = new File([blob], name, { type: blob.type });
    if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file] }).catch(function () {});
    else Utils.downloadFile(name, blob, blob.type);
  }

  function downloadCards(share) {
    Utils.toast('Kartlar hazırlanıyor…');
    cardPages().then(function (pages) {
      var blob = toPdf(pages), name = 'daire-qr-kartlari.pdf';
      if (share) shareFile(blob, name); else Utils.downloadFile(name, blob, 'application/pdf');
    }).catch(function (e) { Utils.toast(e.message, 'error'); });
  }

  function printCards() {
    cardPages().then(function (pages) {
      var area = document.getElementById('print-area');
      area.innerHTML = pages.map(function (c) { return '<img class="qr-sheet" src="' + c.toDataURL('image/png') + '" alt="QR kartları">'; }).join('');
      close();
      setTimeout(function () { window.print(); }, 500);
    }).catch(function (e) { Utils.toast(e.message, 'error'); });
  }

  // Tek daire kartı (PNG).
  function oneCard(no) {
    var d = apt(no);
    return loadQr(d).then(function (img) {
      var c = newCanvas(540, 640);
      drawCard(c.getContext('2d'), d, img, 0, 0, 540, 640);
      return c;
    });
  }

  function downloadCard(no, share) {
    oneCard(no).then(function (c) {
      c.toBlob(function (blob) {
        var name = 'daire-' + no + '-qr.png';
        if (share) shareFile(blob, name); else Utils.downloadFile(name, blob, 'image/png');
      });
    }).catch(function (e) { Utils.toast(e.message, 'error'); });
  }

  function openCard(no) {
    var picker = '<div class="form-group"><label>Daire</label><select class="input-select" onchange="Gonder.openCard(this.value)"><option value="">Daire seçin…</option>' + aptOptions(no) + '</select></div>';
    var d = no ? apt(no) : null;
    var all = '<h4 style="margin:16px 0 6px;">Tüm daireler (A4, sayfada 12 kart)</h4>' +
      '<button class="btn btn-primary btn-block" onclick="Gonder.downloadCards()">Tümünü İndir (PDF)</button>' +
      '<div class="btn-group" style="margin-top:8px;"><button class="btn btn-outline btn-sm" onclick="Gonder.downloadCards(true)">PDF\'i WhatsApp\'tan Paylaş</button>' +
      '<button class="btn btn-outline btn-sm" onclick="Gonder.printCards()">Yazdır</button></div>';
    var one = '';
    if (d) {
      var phone = waPhone(d.telefon);
      var msg = 'Merhaba, ' + siteName() + ' Daire ' + d.daire_no + ' uygulama yükleme linkiniz (dokunun ve adımları izleyin):\n' + installLink(d.token) + (d.pin ? '\nGiriş şifreniz: *' + d.pin + '*' : '') + '\nBu linki başkasıyla paylaşmayın.';
      one = '<div style="text-align:center;"><img class="qr-preview" alt="Daire ' + d.daire_no + ' QR kartı"></div>' +
        '<button class="btn btn-accent btn-block" onclick="Gonder.downloadCard(' + d.daire_no + ', true)">Kartı WhatsApp\'tan Paylaş</button>' +
        '<div class="btn-group" style="margin-top:8px;"><button class="btn btn-outline btn-sm" onclick="Gonder.downloadCard(' + d.daire_no + ')">Kartı İndir</button>' +
        (phone ? '<a class="btn btn-outline btn-sm" target="_blank" rel="noopener" href="' + esc(Utils.buildWhatsAppUrl(phone, msg)) + '">Sakine Giriş Linki Gönder</a>' : '') + '</div>';
    }
    modal('Daire QR Kartları', picker + one + all +
      '<p class="help-note-box">Kart dairenin anahtarı gibidir: kapıya asmayın, elden veya zarfla verin. Karttaki şifre ilk giriş içindir; sakin kendi şifresini seçse de kare kod çalışmaya devam eder.</p>');
    if (d) oneCard(d.daire_no).then(function (c) { var i = document.querySelector('#gq-modal .qr-preview'); if (i) i.src = c.toDataURL('image/png'); });
  }

  // QR okutan sakine şifresini gösterir.
  function welcome(d) {
    modal('Hoş geldiniz', '<div style="text-align:center;"><p>Dairenize giriş yapıldı.</p><div class="gq-big">DAİRE ' + d.daire_no + '</div>' +
      (d.pin ? '<p>Şifreniz (PIN):</p><div class="gq-pin">' + esc(d.pin) + '</div><p class="muted small-txt">Şifreyi not edin ya da kendinize kolay bir şifre seçin.</p>' : '') +
      '<button class="btn btn-primary btn-block" onclick="Gonder.close()">Hesabımı Gör</button>' +
      (d.pin ? '<button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="App.openPinChange()">Şifremi Değiştir</button>' : '') +
      '<button class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Gonder.close();App.openInstallGuideModal()">Uygulamayı Ana Ekrana Ekle</button></div>');
  }

  return { render: render, set: set, toggle: toggle, all: all, start: start, one: one, openCurrent: openCurrent, confirmSent: confirmSent, edit: edit,
    skip: skip, back: back, stop: stop, reset: reset, canSend: canSend, canSendCodes: canSendCodes, sendDebt: sendDebt, setPerm: setPerm,
    savePaste: savePaste, parsePhones: parsePhones, waPhone: waPhone, openChange: openChange, saveChange: saveChange, openNewPin: openNewPin, saveNewPin: saveNewPin, pinSent: pinSent, sendCode: sendCode,
    pushSelected: pushSelected, pushAll: pushAll, pushOne: pushOne, setPushText: setPushText, pushReady: pushReady,
    openCard: openCard, printCards: printCards, downloadCards: downloadCards, downloadCard: downloadCard, modal: modal, close: close, welcome: welcome };
})();
