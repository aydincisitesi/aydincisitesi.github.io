window.UiResident = (function () {
  function renderLoginCard() {
    const opts = ['<option value="">Dairenizi seçiniz...</option>'];
    for (let i = 1; i <= 51; i++) {
      opts.push('<option value="' + i + '">Daire ' + i + '</option>');
    }
    opts.push('<option value="0">Daire 0 (Görevli)</option>');

    return (
      UiPublic.renderBackBar('Benim Dairem', 'Kendi aidat/ısınma bakiyenizi görmek, ödeme bildirmek veya arıza kaydı açmak için giriş yapın.') +
      '<div class="auth-wrap">' +
      '  <div class="card auth-card">' +
      '    <h3 style="margin-bottom:6px;">Daire Hesabına Giriş</h3>' +
      '    <p class="muted small-txt" style="margin-bottom:18px;">WhatsApp\'tan gelen kişisel linke tıkladıysanız otomatik giriş yapılır. Linkiniz yoksa 2 adımda giriş yapabilirsiniz:</p>' +
      '    <form onsubmit="App.handleResidentLogin(event)">' +
      '      <div class="step-input-group">' +
      '        <span class="step-badge">1</span>' +
      '        <div class="form-group" style="margin-bottom:0;"><label>Daire Numaranızı Seçin</label><select id="res-daire-no" class="input-select input-lg" required>' + opts.join('') + '</select></div>' +
      '      </div>' +
      '      <div class="step-input-group">' +
      '        <span class="step-badge">2</span>' +
      '        <div class="form-group" style="margin-bottom:0;"><label>4 Haneli Daire Şifreniz (PIN)</label><input id="res-pin" type="password" inputmode="numeric" maxlength="6" class="input-text input-lg" placeholder="Örn: 1028" required></div>' +
      '      </div>' +
      '      <button type="submit" class="btn btn-primary btn-lg btn-block">Daireme Giriş Yap</button>' +
      '      <button type="button" class="btn btn-outline btn-block" style="margin-top:10px;" onclick="App.forgotPin()">Şifremi Unuttum</button>' +
      '    </form>' +
      '    <div class="help-note-box">QR kartınız veya WhatsApp giriş linkiniz varsa ona dokunmanız yeterli, şifre gerekmez.</div>' +
      (Api.isDemo() ? '<div class="demo-hint"><strong>Test (Demo) Şifreleri:</strong> Daire 28 (<code>1028</code> — yaklaşan), Daire 14 (<code>1014</code> — eksik/gecikmiş), Daire 44 (<code>1044</code> — 3 ay gecikme / icra eşiği).</div>' : '') +
      '  </div>' +
      '</div>'
    );
  }

  function renderKvkkBanner(res) {
    if (res.daire.kvkk_onayli) return '';
    return (
      '<div class="card kvkk-box">' +
      '  <div class="card-header" style="margin-bottom:8px;"><h3>KVKK Aydınlatma Metni Onayı</h3></div>' +
      '  <p class="muted" style="margin-bottom:12px;">Ad-soyad, daire numarası ve aidat/ısınma ödeme bilgileriniz yalnızca <strong>Aydıncı Sitesi Yönetimi</strong> tarafından bina gelir-gider ve bakım takibi amacıyla işlenmekte olup üçüncü taraflarla paylaşılmaz.</p>' +
      '  <button class="btn btn-primary btn-sm" onclick="App.acceptKvkk()">Okudum, Onaylıyorum</button>' +
      '</div>'
    );
  }

  function renderResidentView(res, pub) {
    if (!res) return renderLoginCard();
    const d = res.daire;
    const b = res.bakiye;
    const cfg = (pub && pub.settings) || {};
    const activePeriod = (pub && pub.activeDonem) || Utils.currentMonthKey();
    const bankDesc = 'Daire ' + d.daire_no + ' - ' + Utils.formatPeriod(activePeriod) + ' Aidat ve Isinma';

    const ledgerRows = (res.ledger || []).map(function (l) {
      const kalemHtml = (l.kalemler && l.kalemler.length)
        ? ('<div class="muted small-txt" style="margin-top:3px;">' + l.kalemler.map(function (k) {
            return Utils.escapeHtml(k.kalem_turu) + ': <strong>' + Utils.formatTL(k.daire_basi_tutar) + '</strong>' + (k.aciklama ? ' (' + Utils.escapeHtml(k.aciklama) + ')' : '');
          }).join(' · ') + '</div>')
        : (l.demirbas_aciklama ? '<div class="muted small-txt">' + Utils.escapeHtml(l.demirbas_aciklama) + '</div>' : '');
      return (
        '<tr>' +
        '  <td><strong>' + Utils.formatPeriod(l.donem) + '</strong>' + kalemHtml + '</td>' +
        '  <td class="text-right">' + Utils.formatTL(l.aidat) + '</td>' +
        '  <td class="text-right">' + Utils.formatTL(l.isinma) + '</td>' +
        '  <td class="text-right">' + Utils.formatTL(l.demirbas) + '</td>' +
        '  <td class="text-right text-success"><strong>' + Utils.formatTL(l.odenen) + '</strong></td>' +
        '  <td class="text-right">' + (l.kalan > 0 ? '<strong class="text-danger">' + Utils.formatTL(l.kalan) + '</strong>' : '<span class="badge badge-success">Ödendi</span>') + '</td>' +
        '</tr>'
      );
    }).join('');

    const paysHtml = (res.payments || []).map(function (o) {
      const badge = o.durum === 'onaylandi'
        ? '<span class="badge badge-success">Onaylandı</span>'
        : o.durum === 'reddedildi'
          ? '<span class="badge badge-danger">Reddedildi</span>'
          : '<span class="badge badge-warning">Onay Bekliyor</span>';
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">' + Utils.formatPeriod(o.donem) + ' — ' + Utils.escapeHtml(o.tur) + ' ' + badge + '</div>' +
        '    <div class="list-item-meta">' + Utils.escapeHtml(o.odeme_tarihi) + ' · ' + Utils.escapeHtml(o.yontem) + (o.aciklama ? ' · ' + Utils.escapeHtml(o.aciklama) : '') + '</div>' +
        '  </div>' +
        '  <div class="list-item-right"><strong>' + Utils.formatTL(o.tutar) + '</strong>' +
        (o.dekont_url ? '<button class="btn btn-outline btn-sm" onclick="App.openDekont(\'' + Utils.escapeJsAttr(o.id) + '\')">Dekont</button>' : '') +
        '  </div>' +
        '</div>'
      );
    }).join('');

    const compHtml = (res.complaints || []).map(function (c) {
      const cls = c.durum === 'cozuldu' ? 'badge-success' : c.durum === 'inceleniyor' ? 'badge-warning' : 'badge-neutral';
      const lbl = c.durum === 'cozuldu' ? 'Çözüldü' : c.durum === 'inceleniyor' ? 'İnceleniyor' : 'İletildi';
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">' + Utils.escapeHtml(c.baslik) + ' <span class="badge ' + cls + '">' + lbl + '</span></div>' +
        '    <div class="list-item-sub">' + Utils.escapeHtml(c.aciklama) + '</div>' +
        (c.yanit ? '<div class="reply-box"><strong>Yanıt (' + Utils.escapeHtml(c.yanitlayan || 'Yönetim') + '):</strong> ' + Utils.escapeHtml(c.yanit) + '</div>' : '') +
        '    <div class="list-item-meta">' + Utils.escapeHtml(c.kategori) + ' · ' + Utils.escapeHtml(c.olusturma_tarihi) + '</div>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    const periodOpts = ((pub && pub.periods) || []).map(function (p) {
      return '<option value="' + Utils.escapeHtml(p.donem) + '">' + Utils.formatPeriod(p.donem) + '</option>';
    }).join('') || ('<option value="' + activePeriod + '">' + Utils.formatPeriod(activePeriod) + '</option>');

    return (
      UiPublic.renderBackBar('Daire ' + d.daire_no + ' — ' + d.sakin_adi, d.kat + (d.sub_role === 'ev_sahibi' ? ' · Ev Sahibi Görünümü' : '') + ' · Bu bilgiler yalnızca dairenize özeldir.') +

      renderKvkkBanner(res) +

      (function () {
        if (d.muaf) {
          return (
            '<div class="resident-summary-card no-debt">' +
            '  <div><span class="kpi-label">Daire Durumu</span><div class="res-hero-amount">Aidat & Isınma Muaf</div><div class="muted small-txt">Bina görevli dairesi olarak tanımlıdır.</div></div>' +
            '  <button class="btn btn-outline btn-sm" onclick="App.logoutResident()">Çıkış</button>' +
            '</div>'
          );
        }
        const st = Utils.analyzeResidentLedger(res.ledger, d.devir_kalan != null ? d.devir_kalan : d.onceki_devir_borc, cfg.son_odeme_gunu, cfg.icra_esik_ay, cfg.gecikme_tazminati_orani, d);
        const cardCls = st.overdueTotal > 0 ? 'has-debt' : 'no-debt';

        // Günü Geçen & Eksik Ödemeler listesi
        const overdueHtml = st.overdueItems.length ? (
          '<div class="card payment-status-card status-overdue">' +
          '  <div class="card-header" style="margin-bottom:10px;">' +
          '    <div><h3>Günü Geçen & Eksik Ödemeler' + (st.overdueCount ? ' (' + st.overdueCount + ' Dönem)' : '') + '</h3><p class="muted small-txt">Son ödeme tarihi geçmiş, ödenmemiş veya kısmen eksik kalmış tutarlarınız</p></div>' +
          '    <strong class="text-danger" style="font-size:1.22rem;">' + Utils.formatTL(st.overdueTotal) + '</strong>' +
          '  </div>' +
          '  <div class="flat-feed">' +
          st.overdueItems.map(function (it) {
            return (
              '<div class="flat-feed-row" style="cursor:default;">' +
              '  <div class="flat-feed-meta">' +
              '    <strong>' + Utils.escapeHtml(it.label) + '</strong>' +
              (it.isPartial ? '<span class="badge badge-warning">Eksik Ödeme</span>' : '<span class="badge badge-danger">Ödenmedi</span>') +
              (it.daysOverdue > 0 ? '<span class="muted small-txt" style="margin-left:auto;">' + it.daysOverdue + ' gün gecikme (Son gün: ' + Utils.escapeHtml(it.dueDate) + ')</span>' : '') +
              '  </div>' +
              '  <div class="small-txt">Dönem Tutarı: ' + Utils.formatTL(it.toplam_borc) + ' · Ödenen: ' + Utils.formatTL(it.odenen) + ' · <strong class="text-danger">Eksik Kalan: ' + Utils.formatTL(it.kalan) + '</strong></div>' +
              '</div>'
            );
          }).join('') +
          '  </div>' +
          '</div>'
        ) : '';

        // Yaklaşan Ödemeler listesi
        const upcomingHtml = st.upcomingItems.length ? (
          '<div class="card payment-status-card status-upcoming">' +
          '  <div class="card-header" style="margin-bottom:10px;">' +
          '    <div><h3>Yaklaşan Ödemeler</h3><p class="muted small-txt">Son ödeme tarihi henüz geçmemiş güncel dönem paylarınız</p></div>' +
          '    <strong style="font-size:1.18rem;color:var(--navy-900);">' + Utils.formatTL(st.upcomingTotal) + '</strong>' +
          '  </div>' +
          '  <div class="flat-feed">' +
          st.upcomingItems.map(function (it) {
            return (
              '<div class="flat-feed-row" style="cursor:default;">' +
              '  <div class="flat-feed-meta">' +
              '    <strong>' + Utils.escapeHtml(it.label) + '</strong>' +
              '    <span class="badge badge-navy">' + (it.daysLeft === 0 ? 'Son Gün Bugün' : it.daysLeft + ' gün kaldı') + '</span>' +
              '    <span class="muted small-txt" style="margin-left:auto;">Son ödeme: ' + Utils.escapeHtml(it.dueDate) + '</span>' +
              '  </div>' +
              '  <div class="small-txt">Dönem Tutarı: ' + Utils.formatTL(it.toplam_borc) + (it.odenen > 0 ? ' · Ödenen: ' + Utils.formatTL(it.odenen) : '') + ' · <strong>Ödenecek Kalan: ' + Utils.formatTL(it.kalan) + '</strong></div>' +
              '</div>'
            );
          }).join('') +
          '  </div>' +
          '</div>'
        ) : '';

        // Yasal Hatırlatma & İcra Takibi Eşiği (KMK m. 20)
        const legalBoxCls = st.legalLevel === 'icra_esigi' ? 'legal-box legal-critical' : (st.legalLevel === 'uyari' ? 'legal-box legal-warn' : 'legal-box legal-calm');
        const legalTitle = st.legalLevel === 'icra_esigi'
          ? ('Yasal Takip Eşiği Uyarısı (' + st.overdueCount + ' / ' + st.threshold + ' Dönem Gecikme)')
          : (st.legalLevel === 'uyari'
            ? ('Ödeme Hatırlatması ve Yasal Bilgilendirme' + (st.overdueCount ? ' (' + st.overdueCount + ' / ' + st.threshold + ' Dönem Gecikme)' : ''))
            : 'Yasal Bilgilendirme ve Düzenli Ödeme Teşekkürü');

        const legalBody = st.legalLevel === 'icra_esigi'
          ? ('Dairenizde <strong>' + st.overdueCount + ' dönem</strong> günü geçmiş toplam <strong>' + Utils.formatTL(st.overdueTotal) + '</strong> eksik ödeme bulunmaktadır. Yönetimimizin <strong>' + st.threshold + ' dönem</strong> yasal takip eşiğine ulaşılmıştır. ' + Utils.escapeHtml(cfg.yasal_uyari_metni || '') + (st.estimatedDelayFee > 0 ? '<div class="small-txt" style="margin-top:6px;">Bilgilendirme: Geciken günler için KMK m.20 aylık %' + st.rate + ' oranıyla yaklaşık yasal gecikme tazminatı hakkı: <strong>~' + Utils.formatTL(st.estimatedDelayFee) + '</strong> (Tahsilat ve yasal işlem hakkı saklıdır).</div>' : ''))
          : (st.legalLevel === 'uyari'
            ? ('Günü geçmiş <strong>' + Utils.formatTL(st.overdueTotal) + '</strong> eksik ödemeniz bulunmaktadır. ' + st.threshold + ' dönem gecikmede başlatılabilecek yasal icra takibi ve KMK m.20 kapsamındaki aylık %' + st.rate + ' gecikme tazminatı sürecine girilmemesi için ödemenizi en kısa sürede tamamlamanız rica olunur. <em>Yönetimin tüm yasal hakları saklıdır.</em>')
            : ('Günü geçmiş borcunuz bulunmamaktadır; düzenli ödemeleriniz için teşekkür ederiz. <span class="muted">(' + Utils.escapeHtml(cfg.yasal_uyari_metni || '') + ')</span>'));

        const lastDonem = (res.ledger[0] && res.ledger[0].donem) || '';
        const devreden = res.ledger.reduce(function (sum, x) { return x.donem < lastDonem ? sum + Number(x.kalan || 0) : sum; },
          Number(d.devir_kalan != null ? d.devir_kalan : (d.onceki_devir_borc || 0)));
        return (
          '<div class="resident-summary-card ' + cardCls + '">' +
          '  <div>' +
          '    <span class="kpi-label">' + (st.overdueTotal > 0 ? 'Günü Geçen Eksik Borç' : (st.upcomingTotal > 0 ? 'Yaklaşan Dönem Ödemesi' : 'Güncel Borç Durumu')) + '</span>' +
          '    <div class="res-hero-amount">' + Utils.formatTL(st.overdueTotal > 0 ? st.overdueTotal : b.kalan_borc) + '</div>' +
          '    <div class="res-devreden">Önceki aylardan devreden borç: <strong class="' + (devreden > 0 ? 'text-danger' : 'text-success') + '">' + Utils.formatTL(devreden) + '</strong></div>' +
          '    <div class="muted small-txt">Toplam Kalan (Geciken + Yaklaşan): <strong>' + Utils.formatTL(b.kalan_borc) + '</strong> · Şimdiye Kadar Ödenen: ' + Utils.formatTL(b.toplam_odenen) + '</div>' +
          '  </div>' +
          '  <div class="btn-group">' +
          '    <button class="btn btn-primary btn-sm" onclick="document.getElementById(\'sec-odeme-bildir\').scrollIntoView({behavior:\'smooth\'})">Ödeme Bildir</button>' +
          '    <button class="btn btn-outline btn-sm" onclick="document.getElementById(\'sec-ariza\').scrollIntoView({behavior:\'smooth\'})">Arıza Yaz</button>' +
          '    <button class="btn btn-outline btn-sm" onclick="App.logoutResident()">Çıkış</button>' +
          '  </div>' +
          '</div>' +
          overdueHtml +
          upcomingHtml +
          '<div class="' + legalBoxCls + '"><strong>' + legalTitle + '</strong><p style="margin-top:5px;">' + legalBody + '</p></div>'
        );
      })() +

      (d.sub_role !== 'sakin' ? '' :
        '<p class="small-txt" style="margin:0 0 14px;"><button class="btn btn-outline btn-sm" onclick="App.openPinChange()">Şifremi Değiştir</button></p>') +

      '<div id="sec-iban" class="iban-bar-card" style="margin-bottom:18px;">' +
      '  <div class="iban-bar-left">' +
      '    <div class="iban-bar-icon">' + Utils.icon('bank') + '</div>' +
      '    <div>' +
      '      <div class="iban-bar-label">' + Utils.escapeHtml(cfg.banka_adi || '') + ' · Alıcı: <strong>' + Utils.escapeHtml(cfg.hesap_sahibi || '') + '</strong></div>' +
      '      <div class="iban-code">' + Utils.escapeHtml(cfg.iban || '') + '</div>' +
      '      <div class="muted small-txt" style="margin-top:3px;">Hazır açıklama: <code>' + Utils.escapeHtml(bankDesc) + '</code></div>' +
      '    </div>' +
      '  </div>' +
      '  <div class="btn-group">' +
      '    <button class="btn btn-primary btn-sm" onclick="Utils.copyText(\'' + Utils.escapeJsAttr(cfg.iban || '') + '\', \'Bina IBAN\')">IBAN Kopyala</button>' +
      '    <button class="btn btn-outline btn-sm" onclick="Utils.copyText(\'' + Utils.escapeJsAttr(bankDesc) + '\', \'Banka Açıklaması\')">Açıklama Kopyala</button>' +
      '  </div>' +
      '</div>' +

      '<div class="card table-card desktop-only-table">' +
      '  <div class="card-header"><h3>Ay Ay Daire Hesap Dökümü</h3></div>' +
      '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Dönem & Kalemler</th><th class="text-right">Aidat</th><th class="text-right">Faturalar</th><th class="text-right">Demirbaş</th><th class="text-right">Ödenen</th><th class="text-right">Kalan</th></tr></thead><tbody>' +
      (ledgerRows || '<tr><td colspan="6" class="text-center muted">Henüz aylık kayıt bulunmuyor.</td></tr>') +
      '  </tbody></table></div>' +
      '</div>' +
      '<div class="mobile-only-cards" style="margin-bottom:16px;">' +
      '  <h3 class="group-heading" style="margin-top:4px;">Ay Ay Daire Hesap Dökümü</h3>' +
      ((res.ledger && res.ledger.length) ? res.ledger.map(function (l) {
        return (
          '<div class="m-card">' +
          '  <div class="m-card-top"><strong>' + Utils.formatPeriod(l.donem) + '</strong>' +
          (l.kalan > 0 ? '<span class="badge badge-danger">Kalan: ' + Utils.formatTL(l.kalan) + '</span>' : '<span class="badge badge-success">Ödendi</span>') + '</div>' +
          '  <div class="m-card-nums">' +
          ((l.kalemler && l.kalemler.length)
            ? l.kalemler.map(function (k) { return '<span>' + Utils.escapeHtml(k.kalem_turu) + ': ' + Utils.formatTL(k.daire_basi_tutar) + '</span>'; }).join('')
            : ('<span>Aidat: ' + Utils.formatTL(l.aidat) + '</span><span>Faturalar: ' + Utils.formatTL(l.isinma) + '</span>' + (l.demirbas > 0 ? '<span>Demirbaş: ' + Utils.formatTL(l.demirbas) + '</span>' : ''))) +
          '    <span>Ödenen: <strong class="text-success">' + Utils.formatTL(l.odenen) + '</strong></span>' +
          '  </div>' +
          '</div>'
        );
      }).join('') : '<div class="card text-center muted">Henüz aylık kayıt bulunmuyor.</div>') +
      '</div>' +

      '<div class="grid-2">' +
      '  <div id="sec-odeme-bildir" class="card">' +
      '    <h3>Ödeme Bildir / Dekont Gönder</h3>' +
      '    <p class="muted small-txt" style="margin:4px 0 14px;">Havale/EFT sonrası buradan bildirirseniz yönetici tek tıkla onaylar.</p>' +
      '    <form onsubmit="App.handleResidentPaymentSubmit(event)">' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Dönem</label><select name="donem" class="input-select">' + periodOpts + '</select></div>' +
      '        <div class="form-group"><label>Tutar (TL)</label><input name="tutar" type="text" inputmode="decimal" data-money class="input-text" value="' + (b.kalan_borc > 0 ? b.kalan_borc : '') + '" required></div>' +
      '      </div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Ödeme Türü</label><select name="tur" class="input-select"><option>Aidat + Isınma</option><option>Sadece Aidat</option><option>Sadece Isınma</option><option>Demirbaş / Ek Gider</option></select></div>' +
      '        <div class="form-group"><label>Tarih</label><input name="odeme_tarihi" type="date" class="input-text" value="' + Utils.todayStr() + '"></div>' +
      '      </div>' +
      '      <div class="form-group"><label>Açıklama (Opsiyonel)</label><input name="aciklama" type="text" class="input-text" placeholder="Örn: Bankadan gönderildi"></div>' +
      '      <div class="form-group"><label>Dekont / Makbuz (PDF, JPG, PNG — Opsiyonel)</label><input name="foto" type="file" accept=".pdf,application/pdf,image/jpeg,image/png,image/webp,image/*" class="input-file"></div>' +
      '      <button type="submit" class="btn btn-primary btn-block">Ödeme Bildirimini Gönder</button>' +
      '    </form>' +
      '  </div>' +

      '  <div id="sec-ariza" class="card">' +
      '    <h3>Arıza veya Şikayet Bildir</h3>' +
      '    <p class="muted small-txt" style="margin:4px 0 14px;">Ortak alan arızalarını veya önerilerinizi yönetici ve görevliye iletin.</p>' +
      '    <form onsubmit="App.handleResidentComplaintSubmit(event)">' +
      '      <div class="form-group"><label>Kategori</label><select name="kategori" class="input-select"><option>Ortak Alan / Aydınlatma</option><option>Asansör</option><option>Isınma / Kazan</option><option>Temizlik</option><option>Su / Tesisat</option><option>Öneri / Şikayet</option></select></div>' +
      '      <div class="form-group"><label>Konu Başlığı</label><input name="baslik" type="text" class="input-text" placeholder="Örn: 5. kat merdiven lambası yanmıyor" required></div>' +
      '      <div class="form-group"><label>Açıklama</label><textarea name="aciklama" rows="3" class="input-text" placeholder="Detaylı bilgi..."></textarea></div>' +
      '      <div class="form-group"><label>Fotoğraf veya Belge (JPG, PNG, PDF — Opsiyonel)</label><input name="foto" type="file" accept=".pdf,application/pdf,image/jpeg,image/png,image/webp,image/*" class="input-file"></div>' +
      '      <button type="submit" class="btn btn-accent btn-block">Bildirimi Gönder</button>' +
      '    </form>' +
      '  </div>' +
      '</div>' +

      '<div class="grid-2">' +
      '  <div class="card list-card"><div class="card-header"><h3>Ödeme Geçmişim</h3></div>' + (paysHtml || '<p class="muted pad">Kayıt yok.</p>') + '</div>' +
      '  <div class="card list-card"><div class="card-header"><h3>Gönderdiğim Bildirimler</h3></div>' + (compHtml || '<p class="muted pad">Bildirim yok.</p>') + '</div>' +
      '</div>'
    );
  }

  return { renderResidentView };
})();
