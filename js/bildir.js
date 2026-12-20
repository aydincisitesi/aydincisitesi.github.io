/**
 * BİLDİRİMLER
 * 1) Zil: giriş yapmış dairenin ödeme onayı, arıza yanıtı ve yeni borç kayıtları.
 * 2) Yönetim: onay veya arıza güncellemesinden sonra "WhatsApp'tan bildir" penceresi.
 * Sunucuda onay tarihi tutulmadığı için "yeni" bilgisi bu cihazda saklanır.
 */
var Bildir = (function () {
  var KEY = 'aydinci_bildirim_v1';
  var DURUM = { acik: 'Açık', inceleniyor: 'İnceleniyor', cozuldu: 'Çözüldü' };

  function load() {
    try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { return {}; }
  }
  function save(store) {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* depolama kapalıysa bildirim yeni sayılmaz */ }
  }

  function events(res) {
    var list = [];
    (res.payments || []).forEach(function (o) {
      if (o.durum !== 'onaylandi' && o.durum !== 'reddedildi') return;
      var ok = o.durum === 'onaylandi';
      list.push({
        key: 'pay:' + o.id + ':' + o.durum,
        date: String(o.odeme_tarihi || o.olusturma_tarihi || '').slice(0, 10),
        tag: ok ? 'Ödeme Onaylandı' : 'Ödeme Reddedildi',
        title: Utils.formatTL(o.tutar) + (ok ? ' ödemeniz onaylandı' : ' ödeme bildiriminiz onaylanmadı'),
        desc: ok ? Utils.formatPeriod(o.donem) : 'Dekontu kontrol edin veya yönetime ulaşın'
      });
    });
    (res.complaints || []).forEach(function (c) {
      if ((c.durum || 'acik') === 'acik' && !c.yanit) return;
      list.push({
        key: 'cmp:' + c.id + ':' + c.durum + ':' + String(c.yanit || ''),
        date: String(c.guncelleme_tarihi || c.olusturma_tarihi || '').slice(0, 10),
        tag: c.durum === 'cozuldu' ? 'Arıza Çözüldü' : 'Arıza Yanıtı',
        title: c.baslik + ' — ' + (DURUM[c.durum] || c.durum),
        desc: c.yanit || ''
      });
    });
    (res.ledger || []).forEach(function (l) {
      if (!(Number(l.toplam_borc) > 0)) return;
      if (l.kalemler && l.kalemler.length) {
        l.kalemler.forEach(function (k) {
          list.push({
            key: 'kal:' + k.id,
            date: String(k.olusturma_tarihi || (l.donem + '-01')).slice(0, 10),
            tag: 'Yeni Borç',
            title: k.kalem_turu + ': ' + Utils.formatTL(k.daire_basi_tutar),
            desc: Utils.formatPeriod(l.donem)
          });
        });
        return;
      }
      list.push({
        key: 'chg:' + l.donem + ':' + l.toplam_borc,
        date: String(l.donem) + '-01',
        tag: 'Yeni Borç',
        title: Utils.formatPeriod(l.donem) + ' borcu eklendi: ' + Utils.formatTL(l.toplam_borc),
        desc: l.kalan > 0 ? 'Kalan: ' + Utils.formatTL(l.kalan) : 'Ödendi'
      });
    });
    (res.gecikme || []).forEach(function (z) {
      list.push({ key: 'gz:' + z.id, date: String(z.tarih || '').slice(0, 10), tag: 'Gecikme Zammı', title: 'Gecikme zammı: ' + Utils.formatTL(z.tutar), desc: Utils.formatPeriod(z.donem) });
    });
    return list;
  }

  /** Zilde gösterilecek daire kayıtları. İlk açılışta eski kayıtlar okunmuş sayılır. */
  function items(res) {
    if (!res || !res.daire) return [];
    var store = load(), no = String(res.daire.daire_no), first = !store[no], known = store[no] || {}, changed = first;
    // Borç satırları kalem kalem tutulmaya yeni geçti: ilk seferde eskiler "yeni" sayılmaz.
    var kalemIlk = !Object.keys(known).some(function (k) { return k.indexOf('kal:') === 0; }) && Object.keys(known).some(function (k) { return k.indexOf('chg:') === 0; });
    var list = events(res).map(function (ev) {
      if (!known[ev.key]) {
        var eski = first || (kalemIlk && ev.key.indexOf('kal:') === 0);
        known[ev.key] = { r: eski, d: eski ? ev.date : Utils.todayStr() };
        changed = true;
      }
      return { id: ev.key, date: known[ev.key].d, tag: ev.tag, title: ev.title, desc: ev.desc, tab: 'dairem', unread: !known[ev.key].r, personal: true };
    });
    if (changed) { store[no] = known; save(store); }
    list.sort(function (a, b) { return (b.unread - a.unread) || String(b.date).localeCompare(String(a.date)); });
    var unread = list.filter(function (x) { return x.unread; }).length;
    return list.slice(0, Math.max(unread, 4));
  }

  function markRead(res) {
    if (!res || !res.daire) return;
    var store = load(), known = store[String(res.daire.daire_no)];
    if (!known) return;
    Object.keys(known).forEach(function (k) { known[k].r = true; });
    save(store);
  }

  /** Yöneticiye hazır mesajlı WhatsApp düğmesi (tarayıcı engellemesin diye dokunuşla açılır). */
  function ask(daireNo, phone, heading, text) {
    var old = document.getElementById('bildir-modal');
    if (old) old.remove();
    var el = document.createElement('div');
    el.id = 'bildir-modal';
    el.className = 'modal-backdrop open';
    el.innerHTML =
      '<div class="modal-card">' +
      '  <div class="modal-header"><h3>' + Utils.escapeHtml('Daire ' + daireNo + ' · ' + heading) + '</h3><button class="btn-icon" data-kapat aria-label="Kapat">✕</button></div>' +
      '  <div class="modal-body">' +
      '    <p class="bildir-metin">' + Utils.escapeHtml(text) + '</p>' +
      (phone ? '' : '<p class="muted small-txt">Telefon kayıtlı değil; kişiyi WhatsApp\'ta siz seçin.</p>') +
      '    <a class="btn btn-accent btn-block" target="_blank" rel="noopener" data-kapat href="' + Utils.escapeHtml(Utils.buildWhatsAppUrl(phone, text)) + '">WhatsApp\'tan bildir</a>' +
      '    <button class="btn btn-outline btn-block" data-kapat style="margin-top:8px;">Gerek yok</button>' +
      '  </div>' +
      '</div>';
    el.addEventListener('click', function (e) {
      if (e.target === el || e.target.closest('[data-kapat]')) setTimeout(function () { el.remove(); }, 50);
    });
    document.body.appendChild(el);
  }

  function phoneOf(data, daireNo) {
    var d = ((data && data.apartments) || []).find(function (x) { return Number(x.daire_no) === Number(daireNo); });
    var tel = d ? String(d.telefon || '') : '';
    return tel.indexOf('*') >= 0 ? '' : tel;
  }

  function footer() { return '\n\nAyrıntı: ' + Utils.getBaseUrl(); }

  function payment(data, daireNo, tutar, durum) {
    var t = Utils.formatTL(tutar), body, heading;
    if (durum === 'onaylandi') { heading = 'Ödeme onaylandı'; body = 'Daire ' + daireNo + ' için ' + t + ' ödemeniz onaylandı. Teşekkür ederiz.'; }
    else if (durum === 'reddedildi') { heading = 'Ödeme reddedildi'; body = 'Daire ' + daireNo + ' için ' + t + ' ödeme bildiriminiz onaylanamadı. Lütfen dekontunuzu kontrol edin veya yönetime ulaşın.'; }
    else return;
    ask(daireNo, phoneOf(data, daireNo), heading, 'Aydıncı Sitesi: ' + body + footer());
  }

  function complaint(data, c, durum, yanit) {
    if (!c || (durum === c.durum && String(yanit || '') === String(c.yanit || ''))) return;
    var text = 'Aydıncı Sitesi: "' + c.baslik + '" bildiriminiz: ' + (DURUM[durum] || durum) + '.' + (yanit ? '\nYanıt: ' + yanit : '') + footer();
    ask(c.daire_no, phoneOf(data, c.daire_no), durum === 'cozuldu' ? 'Arıza çözüldü' : 'Arıza güncellendi', text);
  }

  return { items: items, markRead: markRead, payment: payment, complaint: complaint };
})();
