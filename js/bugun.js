/**
 * BUGÜN YAPILACAKLAR kutusu ve AYI TEK TUŞLA AÇMA
 */
var Bugun = (function () {
  var secim = null; // açılacak ay

  function esc(v) { return Utils.escapeHtml(v); }
  function dash() { return App.state.adminData || {}; }
  function can(key) {
    var s = dash().staff;
    return Boolean(s && (s.rol === 'sahip' || (s.rol !== 'denetci' && (s.yetkiler || {})[key])));
  }
  function token() { return localStorage.getItem('aydinci_staff_token_v1'); }

  function nextMonth(donem) {
    var p = String(donem).split('-');
    var t = new Date(Number(p[0]), Number(p[1]), 1);
    return t.getFullYear() + '-' + String(t.getMonth() + 1).padStart(2, '0');
  }

  function itemsOf(donem) {
    return (dash().chargeItems || []).filter(function (k) { return k.donem === donem; });
  }

  // Hedef aydan önceki, kalemi olan son ay
  function sourceFor(target) {
    var months = (dash().chargeItems || []).map(function (k) { return k.donem; })
      .filter(function (d) { return d < target; }).sort();
    return months.length ? months[months.length - 1] : '';
  }

  // Önceki ayda olup hedef ayda henüz bulunmayan kalemler
  function missing(target) {
    var have = itemsOf(target).map(function (k) { return k.kalem_turu; });
    return itemsOf(sourceFor(target)).filter(function (k) { return have.indexOf(k.kalem_turu) === -1; });
  }

  function defaultTarget() {
    var cur = Utils.currentMonthKey();
    return itemsOf(cur).length ? nextMonth(cur) : cur;
  }

  function render(d) {
    if (!d || !d.staff || d.staff.rol === 'denetci') return '';
    var list = [];
    function add(urgent, title, sub, action) { list.push({ urgent: urgent, title: title, sub: sub, action: action }); }

    var cur = Utils.currentMonthKey();
    if (can('tahakkuk_fatura') && !itemsOf(cur).length && sourceFor(cur)) {
      add(true, Utils.formatPeriod(cur) + ' henüz açılmadı', 'Geçen ayın aidatını kopyalayarak açın', 'Bugun.openMonth()');
    }
    var eksik = itemsOf(cur).length ? missing(cur).filter(function (k) { return /fatura/i.test(k.kalem_turu); }) : [];
    if (can('tahakkuk_fatura') && eksik.length) {
      add(false, eksik.length + ' fatura henüz eklenmedi', eksik.map(function (k) { return k.kalem_turu.replace(' Faturası', ''); }).join(', ') + ' · Geldiyse tutarını yazın', "Bugun.openMonth('" + cur + "')");
    }
    var pending = (d.payments || []).filter(function (o) { return o.durum === 'onay_bekliyor'; }).length;
    if (can('odeme_isle') && pending) add(true, pending + ' ödeme onay bekliyor', 'Dekonta bakıp onaylayın', "App.setAdminSubTab('tahsilat')");
    var late = UiAdmin.computeAdminOverdueSummary(d).list;
    if (late.length && can('borc_hatirlat')) {
      var total = late.reduce(function (s, x) { return s + x.overdueSum; }, 0);
      add(false, late.length + ' dairenin ödemesi gecikti', 'Toplam ' + Utils.formatTL(total) + ' · Hatırlatma gönderin', "App.setAdminSubTab('gonder')");
    }
    var open = (d.complaints || []).filter(function (c) { return c.durum !== 'cozuldu'; }).length;
    if (can('ariza_takip') && open) add(false, open + ' açık arıza', 'Yanıtlayın veya çözüldü yapın', "App.setAdminSubTab('arizalar')");
    if (can('telefon_daire')) {
      var noPhone = (d.apartments || []).filter(function (a) { return !a.muaf && a.sakin_adi && !String(a.telefon || a.ev_sahibi_tel || '').trim(); }).length;
      if (noPhone) add(false, noPhone + ' dairenin telefonu eksik', 'Toplu yapıştırarak ekleyin', "App.setAdminSubTab('gonder')");
    }

    var rows = list.map(function (x) {
      return '<button type="button" class="bg-row' + (x.urgent ? ' urgent' : '') + '" onclick="' + x.action + '">' +
        '<span><strong>' + esc(x.title) + '</strong><small>' + esc(x.sub) + '</small></span><span aria-hidden="true">›</span></button>';
    }).join('');

    var openBtn = can('tahakkuk_fatura') && sourceFor(defaultTarget()) && !itemsOf(defaultTarget()).length
      ? '<button type="button" class="btn btn-outline btn-sm" style="margin-top:10px;" onclick="Bugun.openMonth()">Yeni Ayı Aç (' + esc(Utils.formatPeriod(defaultTarget())) + ')</button>' : '';

    return '<div class="card bg-card"><h3>Bugün Yapılacaklar</h3>' +
      (rows || '<p class="muted">Bekleyen iş yok.</p>') + openBtn + '</div>';
  }

  // ---------------- AYI AÇ ----------------
  function close() { Gonder.close(); }

  function openMonth(target) {
    secim = target || defaultTarget();
    var from = sourceFor(secim);
    var opened = itemsOf(secim).length > 0;
    var src = from ? missing(secim) : [];
    var body = '<div class="form-group"><label>Ay</label><input type="month" class="input-text" value="' + esc(secim) + '" onchange="if(this.value)Bugun.openMonth(this.value)"></div>';

    if (!from) {
      body += '<div class="help-note-box">Kopyalanacak önceki ay yok. İlk ayı "Bina Giderleri, Aidat &amp; Ekstre" bölümünden girin.</div>';
    } else if (!src.length) {
      body += '<div class="help-note-box">Bu ayın bütün kalemleri girilmiş. Başka bir fatura için "Bina Giderleri, Aidat &amp; Ekstre" bölümünü kullanın.</div>';
    } else {
      var rows = src.map(function (k, i) {
        var isAidat = String(k.kalem_turu).toLowerCase() === 'aidat';
        var demirbas = /demirba/i.test(k.kalem_turu + ' ' + k.gider_tipi);
        var old = Number(isAidat ? k.daire_basi_tutar : k.toplam_tutar);
        var fatura = /fatura/i.test(k.kalem_turu);
        // Değişken faturalar boş gelir: eski tutar yanlışlıkla yeni aya yazılmasın.
        var value = (fatura || demirbas) ? '' : String(old);
        return '<div class="form-group"><label>' + esc(k.kalem_turu) + (isAidat ? ' (daire başı)' : ' (bina toplamı)') + '</label>' +
          '<input type="text" inputmode="decimal" class="input-text bg-amount" data-id="' + esc(k.id) + '" data-i="' + i + '" value="' + esc(value) + '" placeholder="' + (fatura ? 'Fatura geldiyse yazın' : 'Boş bırakılırsa eklenmez') + '">' +
          '<small class="muted">' + esc(Utils.formatPeriod(from)) + ': ' + Utils.formatTL(old) + '</small></div>';
      }).join('');
      var due = (opened ? itemsOf(secim)[0].son_odeme_gunu : src[0].son_odeme_gunu) || (dash().settings || {}).SON_ODEME_GUNU || 15;
      body += '<form onsubmit="Bugun.save(event)">' + rows +
        '<div class="form-group"><label>Son ödeme günü</label><input name="gun" type="number" min="1" max="31" class="input-text" value="' + esc(due) + '" required></div>' +
        '<p class="muted small-txt">Boş bıraktığınız kalem eklenmez; faturası gelince sonradan ekleyebilirsiniz. Gider kayıtları (kasadan çıkan para) kopyalanmaz.</p>' +
        '<button type="submit" class="btn btn-primary btn-block">' + esc(Utils.formatPeriod(secim)) + ' ' + (opened ? 'Faturalarını Ekle' : 'Ayını Aç') + '</button></form>';
    }
    Gonder.modal(opened ? 'Fatura Ekle' : 'Yeni Ayı Aç', body);
  }

  function save(e) {
    e.preventDefault();
    var items = [], bad = false;
    Array.prototype.forEach.call(e.target.querySelectorAll('.bg-amount'), function (el) {
      if (!el.value.trim()) return;
      var v = Utils.parseTL(el.value);
      if (!isFinite(v) || v <= 0) bad = true;
      else items.push({ id: el.getAttribute('data-id'), tutar: v });
    });
    if (bad) { Utils.toast('Tutarlardan biri okunamadı.', 'error'); return; }
    if (!items.length) { Utils.toast('En az bir tutar yazın.', 'error'); return; }
    var src = itemsOf(sourceFor(secim));
    var lines = items.map(function (it) {
      var k = src.find(function (x) { return x.id === it.id; });
      return k.kalem_turu + ': ' + Utils.formatTL(it.tutar);
    });
    if (!window.confirm(Utils.formatPeriod(secim) + ' ayına şu kalemler eklensin mi?\n\n' + lines.join('\n'))) return;
    var btn = e.target.querySelector('button[type=submit]');
    var month = secim;
    btn.disabled = true;
    Api.call('admin_copy_period', { staff_token: token(), donem: month, son_odeme_gunu: new FormData(e.target).get('gun'), items: items })
      .then(function (res) {
        close();
        Utils.toast(Utils.formatPeriod(month) + ' kaydedildi. Daire başı ' + Utils.formatTL(res.period_total));
        Api.clearCache();
        return App.refreshAdmin();
      })
      .catch(function (err) { btn.disabled = false; Utils.toast(err.message, 'error'); });
  }

  return { render: render, openMonth: openMonth, save: save };
})();
