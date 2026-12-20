window.UiPublic = (function () {
  const BOARD_CATS = {
    tesekkur:     { label: 'Gönüllü Teşekkür',     short: 'Teşekkür',      iconName: 'star',   waIcon: '★', toneCls: 'tone-accent', badgeCls: 'badge-accent' },
    duyuru:       { label: 'Genel Duyuru',         short: 'Duyuru',        iconName: 'notice', waIcon: '•', toneCls: 'tone-navy',   badgeCls: 'badge-navy' },
    taziye:       { label: 'Taziye / Başsağlığı',  short: 'Taziye',        iconName: 'shield', waIcon: '•', toneCls: 'tone-slate',  badgeCls: 'badge-slate' },
    dugun:        { label: 'Düğün / Kutlama',      short: 'Kutlama',       iconName: 'heart',  waIcon: '•', toneCls: 'tone-warm',   badgeCls: 'badge-warm' },
    gecmis_olsun: { label: 'Geçmiş Olsun',         short: 'Geçmiş Olsun',  iconName: 'heart',  waIcon: '•', toneCls: 'tone-sage',   badgeCls: 'badge-sage' }
  };

  function getBoardMeta(cat) {
    return BOARD_CATS[cat] || BOARD_CATS.duyuru;
  }

  function formatBoardWhatsApp(item, siteName) {
    const m = getBoardMeta(item.kategori);
    return (
      '*' + (siteName || 'Aydıncı Sitesi') + ' — ' + m.label + '*\n\n' +
      '*' + item.baslik + '*\n' +
      (item.ilgili_kisi ? 'İlgili: ' + item.ilgili_kisi + '\n' : '') +
      (item.icerik ? '\n' + item.icerik + '\n' : '') +
      '\nTarih: ' + (item.tarih || '')
    );
  }

  function renderBackBar(title, subtitle) {
    return (
      '<header class="subpage-head">' +
      '  <button class="btn-back" onclick="App.switchTab(\'ozet\')">' +
      Utils.icon('back', 'ico-sm') + '<span>Ana Sayfaya Dön</span>' +
      '  </button>' +
      '  <div class="subpage-heading">' +
      '    <h2 class="page-title">' + Utils.escapeHtml(title) + '</h2>' +
      '    <p class="page-subtitle">' + Utils.escapeHtml(subtitle) + '</p>' +
      '  </div>' +
      '</header>'
    );
  }

  function renderBarChart(series) {
    if (!series || !series.length) return '<p class="muted">Grafik için yeterli dönem verisi yok.</p>';
    const maxVal = Math.max(1000, ...series.map(function (s) { return Math.max(s.gelir, s.gider); }));
    const barW = 26;
    const gap = 44;
    const width = Math.max(300, series.length * (barW * 2 + gap) + 48);
    const height = 195;
    const chartH = 132;

    const pal = (window.Themes && Themes.getActive().palette) || { chartIncome: '#163550', chartExpense: '#b86b24' };
    let bars = '';
    series.forEach(function (s, idx) {
      const x = 28 + idx * (barW * 2 + gap);
      const gH = Math.max(4, Math.round((s.gelir / maxVal) * chartH));
      const eH = Math.max(4, Math.round((s.gider / maxVal) * chartH));
      bars +=
        '<g>' +
        '  <rect x="' + x + '" y="' + (chartH - gH + 22) + '" width="' + barW + '" height="' + gH + '" rx="4" fill="' + pal.chartIncome + '">' +
        '    <title>Toplanan Gelir: ' + Utils.formatTL(s.gelir) + '</title></rect>' +
        '  <text x="' + (x + barW / 2) + '" y="' + (chartH - gH + 15) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + pal.chartIncome + '">' + Math.round(s.gelir / 1000) + 'B</text>' +
        '  <rect x="' + (x + barW + 6) + '" y="' + (chartH - eH + 22) + '" width="' + barW + '" height="' + eH + '" rx="4" fill="' + pal.chartExpense + '">' +
        '    <title>Harcanan Gider: ' + Utils.formatTL(s.gider) + '</title></rect>' +
        '  <text x="' + (x + barW + 6 + barW / 2) + '" y="' + (chartH - eH + 15) + '" text-anchor="middle" font-size="10" font-weight="700" fill="' + pal.chartExpense + '">' + Math.round(s.gider / 1000) + 'B</text>' +
        '  <text x="' + (x + barW + 3) + '" y="' + (height - 10) + '" text-anchor="middle" font-size="12" font-weight="600" fill="#475569">' + Utils.escapeHtml(Utils.formatPeriod(s.donem).split(' ')[0]) + '</text>' +
        '</g>';
    });

    return (
      '<div class="chart-scroll">' +
      '<svg viewBox="0 0 ' + width + ' ' + height + '" style="width:100%;max-width:' + width + 'px;height:195px;display:block;">' +
      '  <line x1="12" y1="' + (chartH + 22) + '" x2="' + (width - 12) + '" y2="' + (chartH + 22) + '" stroke="#d5dde6" stroke-width="1"/>' +
      bars +
      '</svg></div>' +
      '<div class="chart-legend">' +
      '  <span><i style="background:' + pal.chartIncome + '"></i>Toplanan Gelir</span>' +
      '  <span><i style="background:' + pal.chartExpense + '"></i>Bina Gideri</span>' +
      '  <span class="muted">(B = Bin TL)</span>' +
      '</div>'
    );
  }

  function renderCategoryBreakdown(catTotals) {
    const entries = Object.keys(catTotals || {}).map(function (k) { return [k, catTotals[k]]; })
      .sort(function (a, b) { return b[1] - a[1]; });
    const sum = entries.reduce(function (s, e) { return s + e[1]; }, 0);
    if (!entries.length || sum <= 0) return '<p class="muted">Henüz gider kaydı bulunmuyor.</p>';

    // Monochromatic tonal navy-slate scale with bronze for top bar
    const tones = (window.Themes && Themes.getActive().palette && Themes.getActive().palette.tones) || ['#0f2537', '#244766', '#3d6382', '#5b7e9c', '#7d9ab3', '#9eb5c9'];
    return entries.map(function (e, idx) {
      const pct = Math.round((e[1] / sum) * 100);
      return (
        '<div class="cat-row">' +
        '  <div class="cat-row-head"><span>' + Utils.escapeHtml(e[0]) + '</span><strong>' + Utils.formatTL(e[1]) + ' <span class="muted">(%' + pct + ')</span></strong></div>' +
        '  <div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;background:' + tones[idx % tones.length] + '"></div></div>' +
        '</div>'
      );
    }).join('');
  }

  function renderOverview(data) {
    const s = data.summary;
    const cfg = data.settings;
    const periodOpts = (data.periods || []).map(function (p) {
      return '<option value="' + Utils.escapeHtml(p.donem) + '"' + (p.donem === data.activeDonem ? ' selected' : '') + '>' + Utils.formatPeriod(p.donem) + '</option>';
    }).join('');

    const latestStmt = (data.bankStatements || [])[0];
    const diff = latestStmt ? (Number(latestStmt.banka_bakiyesi) - Number(s.guncel_kasa)) : null;
    const activePeriodObj = (data.periods || []).find(function (p) { return p.donem === data.activeDonem; });
    const monthExpCount = (data.expenses || []).filter(function (g) { return g.donem === data.activeDonem; }).length;
    const activePollsCount = (data.polls || []).filter(function (a) { return a.durum === 'aktif'; }).length;
    const allNotices = data.announcements || [];
    const tesekkurCount = allNotices.filter(function (a) { return a.kategori === 'tesekkur'; }).length;
    const previewNotices = allNotices.slice(0, 4);
    const res = App.state.residentData;

    const myAptMeta = res
      ? (res.bakiye.kalan_borc > 0
          ? 'Daire ' + res.daire.daire_no + ' · Kalan ' + Utils.formatTL(res.bakiye.kalan_borc)
          : 'Daire ' + res.daire.daire_no + ' · Borç Yok')
      : 'Borç takibi, IBAN ve arıza bildirimi';

    const perTotalApt = activePeriodObj
      ? (Number(activePeriodObj.aidat_tutari || 0) + Number(activePeriodObj.isinma_tutari || 0) + Number(activePeriodObj.demirbas_tutari || 0))
      : 0;

    return (
      '<div class="quick-actions">' +
      '  <button type="button" class="quick-btn quick-primary" onclick="App.switchTab(\'dairem\')"><strong>Borcum / Ödeme</strong><span>' + Utils.escapeHtml(res ? myAptMeta : 'Daireme gir') + '</span></button>' +
      '  <button type="button" class="quick-btn" onclick="App.switchTab(\'dairem\')"><strong>Arıza Bildir</strong><span>Fotoğraf ekleyebilirsiniz</span></button>' +
      (cfg.gorevli_tel ? '  <a class="quick-btn" href="' + Utils.escapeHtml(Utils.telHref(cfg.gorevli_tel)) + '"><strong>Görevliyi Ara</strong><span>' + Utils.escapeHtml(cfg.gorevli_ad || '') + '</span></a>' : '') +
      '</div>' +

      // 1. Sade Duyuru Satırı (varsa)
      (cfg.duyuru_metni ? (
        '<div class="notice-strip">' +
        Utils.icon('notice', 'ico-accent') +
        '  <div><strong>Duyuru:</strong> ' + Utils.escapeHtml(cfg.duyuru_metni) + '</div>' +
        '</div>'
      ) : '') +

      // 2. Sakin, Kurumsal Kasa Özeti (Monokrom Lacivert + Zıt Bronz Sınır Çizgisi)
      '<section class="hero-card">' +
      '  <div class="hero-top">' +
      '    <div>' +
      '      <span class="hero-eyebrow">' + Utils.escapeHtml(cfg.site_adi) + ' · Güncel Bina Kasası</span>' +
      '      <div class="hero-balance">' + Utils.formatTL(s.guncel_kasa) + '</div>' +
      '    </div>' +
      '    <div class="hero-period-box">' +
      '      <label for="pub-period-sel">İncelenen Dönem</label>' +
      '      <select id="pub-period-sel" class="hero-select" onchange="App.changePublicPeriod(this.value)">' + periodOpts + '</select>' +
      '    </div>' +
      '  </div>' +

      '  <div class="hero-divider"></div>' +

      '  <div class="hero-metrics">' +
      '    <div class="hero-metric">' +
      '      <span class="hero-metric-label">Bu Ay Toplanan</span>' +
      '      <strong class="hero-metric-val">' + Utils.formatTL(s.donem_gelir) + '</strong>' +
      '      <small>Hedef: ' + Utils.formatTL(s.beklenen_donem_tahsilat) + '</small>' +
      '    </div>' +
      '    <div class="hero-metric">' +
      '      <span class="hero-metric-label">Bu Ay Harcanan</span>' +
      '      <strong class="hero-metric-val">' + Utils.formatTL(s.donem_gider) + '</strong>' +
      '      <small>' + monthExpCount + ' adet ortak bina faturası</small>' +
      '    </div>' +
      (function () {
        const borclu = (data.paymentMatrix || []).filter(function (r) { return r.devreden > 0; });
        const toplam = borclu.reduce(function (sum, r) { return sum + Number(r.devreden); }, 0);
        return (
          '    <div class="hero-metric">' +
          '      <span class="hero-metric-label">Devreden Borç (Tahsil Edilecek)</span>' +
          '      <strong class="hero-metric-val">' + Utils.formatTL(toplam) + '</strong>' +
          '      <small>' + (borclu.length ? borclu.length + ' dairenin önceki aylardan borcu · kasaya dahil değil' : 'Önceki aylardan borç yok') + '</small>' +
          '    </div>'
        );
      })() +
      '    <div class="hero-metric">' +
      '      <span class="hero-metric-label">Ödeme Yapan Daire</span>' +
      '      <strong class="hero-metric-val">' + s.odeyen_daire + ' / ' + s.toplam_daire + ' Daire <span class="hero-pct">(%' + s.tahsilat_orani + ')</span></strong>' +
      '      <div class="hero-bar-track"><div class="hero-bar-fill" style="width:' + s.tahsilat_orani + '%"></div></div>' +
      '    </div>' +
      '  </div>' +

      '  <div class="hero-footer-bar">' +
      (activePeriodObj ? (
        '    <div class="hero-fee-info">' +
        '      <span><strong>' + Utils.formatPeriod(data.activeDonem) + ' Daire Payı:</strong> ' +
        ((activePeriodObj.kalemler && activePeriodObj.kalemler.length)
          ? activePeriodObj.kalemler.map(function (k) { return Utils.escapeHtml(k.kalem_turu) + ' ' + Utils.formatTL(k.daire_basi_tutar); }).join(' + ')
          : ('Aidat ' + Utils.formatTL(activePeriodObj.aidat_tutari) +
             (Number(activePeriodObj.isinma_tutari) > 0 ? ' + Ortak Fatura ' + Utils.formatTL(activePeriodObj.isinma_tutari) : '') +
             (Number(activePeriodObj.demirbas_tutari) > 0 ? ' + Demirbaş ' + Utils.formatTL(activePeriodObj.demirbas_tutari) : ''))) +
        ' = <strong>' + Utils.formatTL(perTotalApt) + '</strong> · Son gün: Ayın ' + Utils.escapeHtml(activePeriodObj.son_odeme_gunu || cfg.son_odeme_gunu) + '\'i</span>' +
        '    </div>'
      ) : '<div></div>') +
      (latestStmt ? (
        '    <div class="hero-verify-inline">' +
        '      <span class="verify-dot ' + (Math.abs(diff) < 1 ? 'ok' : 'warn') + '"></span>' +
        '      <span>' + (Math.abs(diff) < 1 ? 'Banka ekstresiyle birebir uyumlu' : 'Banka ekstresi: ' + Utils.formatTL(latestStmt.banka_bakiyesi)) + '</span>' +
        (latestStmt.ekstre_url ? '<button class="hero-link-btn" onclick="Utils.openImageModal(\'' + Utils.escapeHtml(latestStmt.ekstre_url) + '\', \'Banka Hesap Ekstresi\')">Ekstreyi Gör</button>' : '') +
        '    </div>'
      ) : '') +
      '  </div>' +
      '</section>' +

      // 2b. GİRİŞ YAPMIŞ SAKİN İÇİN KİŞİSEL ÖDEME DURUMU & YASAL HATIRLATMA ŞERİDİ
      (function () {
        if (!res || res.daire.muaf) return '';
        const st = Utils.analyzeResidentLedger(res.ledger, res.daire.devir_kalan != null ? res.daire.devir_kalan : res.daire.onceki_devir_borc, cfg.son_odeme_gunu, cfg.icra_esik_ay, cfg.gecikme_tazminati_orani, res.daire);
        if (st.legalLevel === 'icra_esigi') {
          return (
            '<div class="resident-alert-strip strip-danger" onclick="App.switchTab(\'dairem\')">' +
            '  <div><strong>Daire ' + res.daire.daire_no + ' — Yasal Takip Eşiği Uyarısı (' + st.overdueCount + ' Dönem Gecikme)</strong>' +
            '  <div class="small-txt">Günü geçen eksik toplam: <strong>' + Utils.formatTL(st.overdueTotal) + '</strong>. 634 sayılı KMK m.20 gereği gecikme tazminatı ve icra takibi başlatma hakkı saklıdır.</div></div>' +
            '  <span class="btn btn-danger btn-sm">Detayı Gör</span>' +
            '</div>'
          );
        }
        if (st.legalLevel === 'uyari') {
          return (
            '<div class="resident-alert-strip strip-warning" onclick="App.switchTab(\'dairem\')">' +
            '  <div><strong>Daire ' + res.daire.daire_no + ' — Günü Geçen Eksik Ödemeniz Var' + (st.overdueCount ? ' (' + st.overdueCount + ' Dönem)' : '') + '</strong>' +
            '  <div class="small-txt">Eksik kalan tutar: <strong>' + Utils.formatTL(st.overdueTotal) + '</strong>' + (st.upcomingTotal > 0 ? ' · Yaklaşan dönem: ' + Utils.formatTL(st.upcomingTotal) : '') + '</div></div>' +
            '  <span class="btn btn-accent btn-sm">Ödeme Bilgileri</span>' +
            '</div>'
          );
        }
        if (st.legalLevel === 'yaklasan') {
          const nextUp = st.upcomingItems[0];
          return (
            '<div class="resident-alert-strip strip-info" onclick="App.switchTab(\'dairem\')">' +
            '  <div><strong>Daire ' + res.daire.daire_no + ' — Yaklaşan Ödeme: ' + Utils.formatTL(st.upcomingTotal) + '</strong>' +
            '  <div class="small-txt">' + Utils.escapeHtml(nextUp.label) + ' son ödeme tarihine <strong>' + nextUp.daysLeft + ' gün</strong> kaldı (' + Utils.escapeHtml(nextUp.dueDate) + ').</div></div>' +
            '  <span class="btn btn-primary btn-sm">IBAN & Öde</span>' +
            '</div>'
          );
        }
        return '';
      })() +

      // 3. ANA İŞLEM MENÜSÜ — Tek Tip Tonlama, Nefes Alan 2x3 Kılavuz Kutuları
      '<section class="page-section">' +
      '  <div class="section-header">' +
      '    <div><h2 class="section-title">Hızlı İşlemler</h2><p class="section-desc">Görmek istediğiniz bölüme dokunun; her işlemin açıklaması altında yer alır.</p></div>' +
      '    <div class="btn-group">' +
      '      <button class="btn-text-link" onclick="App.openHelpModal()">' + Utils.icon('help', 'ico-xs') + ' Yardım</button>' +
      '    </div>' +
      '  </div>' +

      '  <div class="action-grid">' +
      '    <button class="action-tile tile-featured" onclick="App.switchTab(\'dairem\')">' +
      '      <div class="tile-icon icon-featured">' + Utils.icon('key') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Benim Dairem & Ödeme</div>' +
      '        <div class="tile-desc">Kendi borcunuzu görün, IBAN kopyalayın, ödeme veya arıza bildirin.</div>' +
      '        <div class="tile-meta">' + Utils.escapeHtml(myAptMeta) + '</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +

      '    <button class="action-tile" onclick="App.switchTab(\'faturalar\')">' +
      '      <div class="tile-icon">' + Utils.icon('bill') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Bina Faturaları & Giderler</div>' +
      '        <div class="tile-desc">Doğalgaz, elektrik, asansör ve görevli fatura fotoğraflarını inceleyin.</div>' +
      '        <div class="tile-meta">Bu ay ' + monthExpCount + ' fatura · ' + Utils.formatTL(s.donem_gider) + '</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +

      '    <button class="action-tile" onclick="App.switchTab(\'odemeler\')">' +
      '      <div class="tile-icon">' + Utils.icon('check') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Ay Ay Ödeme Tablosu</div>' +
      '        <div class="tile-desc">Hangi dairenin aidat ve ısınma ödemesini yaptığını ay ay görün.</div>' +
      '        <div class="tile-meta">' + s.odeyen_daire + ' ödedi · ' + (s.odemeyen_daire + s.kismi_daire) + ' bekliyor</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +

      '    <button class="action-tile" onclick="App.switchTab(\'pano\')">' +
      '      <div class="tile-icon">' + Utils.icon('star') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Duyuru Panosu & Teşekkürler</div>' +
      '        <div class="tile-desc">Gönüllü emek teşekkürleri, genel duyuru, taziye, düğün ve geçmiş olsun.</div>' +
      '        <div class="tile-meta">' + allNotices.length + ' paylaşım' + (tesekkurCount ? ' · ' + tesekkurCount + ' gönüllü teşekkür' : '') + '</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +

      '    <button class="action-tile" onclick="App.switchTab(\'planlar\')">' +
      '      <div class="tile-icon">' + Utils.icon('plan') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Planlanan İşler, Anket & Karar</div>' +
      '        <div class="tile-desc">Yapılacak tamiratlar, teklifler, oylamalar ve karar defteri arşivi.</div>' +
      '        <div class="tile-meta">' + (data.plannedWorks || []).length + ' planlanan iş' + (activePollsCount ? ' · ' + activePollsCount + ' açık anket' : '') + '</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +

      '    <button class="action-tile" onclick="App.switchTab(\'rehber\')">' +
      '      <div class="tile-icon">' + Utils.icon('phone') + '</div>' +
      '      <div class="tile-body">' +
      '        <div class="tile-title">Acil Telefonlar & Kurallar</div>' +
      '        <div class="tile-desc">Görevli ' + Utils.escapeHtml(cfg.gorevli_ad || '') + ', yönetici ve asansör hattını tek dokunuşla arayın.</div>' +
      '        <div class="tile-meta">Tek dokunuşla arama rehberi</div>' +
      '      </div>' +
      '      <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
      '    </button>' +
      '  </div>' +
      '</section>' +

      // 4. BELİRGİN ZIT SINIRLI HIZLI IBAN ŞERİDİ
      '<section class="page-section">' +
      '  <div class="iban-bar-card">' +
      '    <div class="iban-bar-left">' +
      '      <div class="iban-bar-icon">' + Utils.icon('bank') + '</div>' +
      '      <div>' +
      '        <div class="iban-bar-label">' + Utils.escapeHtml(cfg.banka_adi) + ' · Alıcı: <strong>' + Utils.escapeHtml(cfg.hesap_sahibi) + '</strong></div>' +
      '        <div class="iban-code">' + Utils.escapeHtml(cfg.iban) + '</div>' +
      '      </div>' +
      '    </div>' +
      '    <button class="btn btn-primary" onclick="Utils.copyText(\'' + Utils.escapeJsAttr(cfg.iban) + '\', \'Bina IBAN numarası\')">' + Utils.icon('copy', 'ico-sm') + ' IBAN Kopyala</button>' +
      '  </div>' +
      '</section>' +



      // 5. DENGELİ 2 SÜTUNLU ALT ÖZET (Bina Panosu Listesi + Gelir/Gider Grafiği)
      '<section class="page-section section-bordered">' +
      '  <div class="grid-2">' +
      '    <div class="card">' +
      '      <div class="card-header">' +
      '        <div><h3>Bina Panosu & Teşekkürler</h3><p class="muted small-txt">Son duyurular ve gönüllü teşekkür kayıtları</p></div>' +
      '        <button class="btn-text-link" onclick="App.switchTab(\'pano\')">Tümünü Gör →</button>' +
      '      </div>' +
      (previewNotices.length ? (
        '      <div class="flat-feed">' +
        previewNotices.map(function (item) {
          const m = getBoardMeta(item.kategori);
          return (
            '<div class="flat-feed-row" onclick="App.switchTab(\'pano\')">' +
            '  <div class="flat-feed-meta">' +
            '    <span class="badge ' + m.badgeCls + '">' + m.short + '</span>' +
            (item.sabitli ? '<span class="muted small-txt">· Sabitli</span>' : '') +
            '    <span class="muted small-txt" style="margin-left:auto;">' + Utils.escapeHtml(item.tarih) + '</span>' +
            '  </div>' +
            '  <div class="flat-feed-title">' + Utils.escapeHtml(item.baslik) + '</div>' +
            (item.ilgili_kisi ? '<div class="muted small-txt">' + Utils.escapeHtml(item.ilgili_kisi) + '</div>' : '') +
            '</div>'
          );
        }).join('') +
        '      </div>'
      ) : '<p class="muted">Henüz duyuru eklenmemiş.</p>') +
      '    </div>' +

      '    <div class="card">' +
      '      <div class="card-header">' +
      '        <div><h3>Aylık Gelir / Gider Özeti</h3><p class="muted small-txt">Lacivert sütun tahsilatı, bronz sütun bina giderini gösterir</p></div>' +
      '        <button class="btn-text-link" onclick="App.switchTab(\'faturalar\')">Detaylar →</button>' +
      '      </div>' +
      renderBarChart(data.monthlySeries) +
      '    </div>' +
      '  </div>' +
      '</section>' +

      // 6. YARDIMCI ARAÇLAR, YENİDEN KURULUM & İKİNCİ PLANDA TAKVİM
      '<section class="page-section">' +
      '  <div class="helper-tools-card">' +
      '    <div class="helper-tools-row">' +
      '      <div>' +
      '        <h4>Uygulama Kısayolu</h4>' +
      '        <p class="muted small-txt">Uygulamayı telefonunuzun ana ekranına ekleyin; link aramadan tek dokunuşla açılır.</p>' +
      '      </div>' +
      '      <div class="btn-group">' +
      '        <button class="btn btn-primary btn-sm" onclick="App.openInstallGuideModal()">' + Utils.icon('download', 'ico-xs') + ' Ana Ekrana Ekleme Rehberi</button>' +
      '      </div>' +
      '    </div>' +

      '    <details class="secondary-calendar-accordion">' +
      '      <summary>' + Utils.icon('calendar', 'ico-xs') + ' <span>Yaklaşan Bina Tarihleri</span><span class="muted small-txt" style="margin-left:auto;">Aç / Kapat</span></summary>' +
      '      <div class="secondary-cal-body">' +
      renderUpcomingEventsStrip(data) +
      '        <div class="btn-group" style="margin-top:12px;">' +
      '          <button class="btn btn-outline btn-sm" onclick="App.switchTab(\'takvim\')">Takvimi Aç</button>' +
      '        </div>' +
      '      </div>' +
      '    </details>' +
      '  </div>' +
      '</section>'
    );
  }

  function renderExpenses(data) {
    const periods = ['Tümü'].concat((data.periods || []).map(function (p) { return p.donem; }));
    const activeFilter = App.state.expensePeriodFilter || 'Tümü';
    const items = (data.expenses || []).filter(function (g) {
      return activeFilter === 'Tümü' || g.donem === activeFilter;
    });
    const total = items.reduce(function (s, g) { return s + Number(g.tutar || 0); }, 0);

    const rows = items.map(function (g) {
      const isDemirbas = String(g.gider_tipi || '').toLowerCase().includes('demirbaş');
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">' + Utils.escapeHtml(g.kategori) + ' <span class="badge ' + (isDemirbas ? 'badge-accent' : 'badge-neutral') + '">' + Utils.escapeHtml(g.gider_tipi || 'Ortak Gider') + '</span></div>' +
        '    <div class="list-item-sub">' + Utils.escapeHtml(g.aciklama) + '</div>' +
        '    <div class="list-item-meta">Tarih: ' + Utils.escapeHtml(g.tarih) + ' · Dönem: ' + Utils.formatPeriod(g.donem) + '</div>' +
        '  </div>' +
        '  <div class="list-item-right">' +
        '    <strong class="amount-lg">' + Utils.formatTL(g.tutar) + '</strong>' +
        (g.fatura_url ? '<button class="btn btn-outline btn-sm" onclick="Utils.openImageModal(\'' + Utils.escapeJsAttr(g.fatura_url) + '\', \'' + Utils.escapeJsAttr(g.kategori) + '\')">Faturayı Gör</button>' : '<span class="muted small-txt">Belge eklenmedi</span>') +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      renderBackBar('Bina Faturaları & Ortak Harcamalar', 'Bina adına ödenen tüm ortak faturaları, belgeleri ve harcama kalemlerinin dağılımını inceleyebilirsiniz.') +
      '<div class="toolbar-strip">' +
      '  <div class="period-picker"><label>Dönem Filtresi:</label><select class="input-select" onchange="App.setExpenseFilter(this.value)">' +
      periods.map(function (p) {
        return '<option value="' + p + '"' + (p === activeFilter ? ' selected' : '') + '>' + (p === 'Tümü' ? 'Tüm Aylar' : Utils.formatPeriod(p)) + '</option>';
      }).join('') +
      '  </select></div>' +
      '  <div class="summary-inline">Kayıt: <strong>' + items.length + '</strong> · Toplam: <strong>' + Utils.formatTL(total) + '</strong></div>' +
      '</div>' +
      '<div class="grid-expenses">' +
      '  <div class="card list-card">' + (rows || '<p class="muted pad">Seçilen dönem için fatura kaydı bulunmuyor.</p>') + '</div>' +
      '  <div class="card"><div class="card-header"><h3>Harcama Dağılımı</h3></div>' + renderCategoryBreakdown(data.categoryTotals) + '</div>' +
      '</div>'
    );
  }

  function renderPaymentMatrix(data) {
    const cfg = data.settings;
    const mode = cfg.genel_odeme_gorunum;
    const periodOpts = (data.periods || []).map(function (p) {
      return '<option value="' + Utils.escapeHtml(p.donem) + '"' + (p.donem === data.activeDonem ? ' selected' : '') + '>' + Utils.formatPeriod(p.donem) + '</option>';
    }).join('');

    const filterStatus = App.state.matrixFilter || 'tumu';
    const searchQ = (App.state.matrixSearch || '').toLowerCase();

    if (mode === 'kapali') {
      return (
        renderBackBar('Ay Ay Ödeme Tablosu', 'Seçtiğiniz ayda binada kaç dairenin ödeme yaptığını özet olarak görebilirsiniz.') +
        '<div class="card">' +
        '  <div class="toolbar-row">' +
        '    <h3>' + Utils.formatPeriod(data.activeDonem) + ' Genel Tahsilat Özeti</h3>' +
        '    <div class="period-picker"><label>Dönem:</label><select class="input-select" onchange="App.changePublicPeriod(this.value)">' + periodOpts + '</select></div>' +
        '  </div>' +
        '  <p class="muted" style="margin-bottom:16px;">Gizlilik ayarı gereği daire bazlı liste ortak ekranda kapalıdır. Kendi dairenizin geçmişini <strong>Benim Dairem</strong> bölümünden görebilirsiniz.</p>' +
        '  <div class="kpi-grid">' +
        '    <div class="kpi-card"><span class="kpi-label">Tam Ödeyen</span><strong class="kpi-value text-success">' + data.summary.odeyen_daire + ' Daire</strong></div>' +
        '    <div class="kpi-card"><span class="kpi-label">Kısmi Ödeyen</span><strong class="kpi-value text-warning">' + data.summary.kismi_daire + ' Daire</strong></div>' +
        '    <div class="kpi-card"><span class="kpi-label">Ödeme Bekleyen</span><strong class="kpi-value text-danger">' + data.summary.odemeyen_daire + ' Daire</strong></div>' +
        '  </div>' +
        '</div>'
      );
    }

    const filtered = (data.paymentMatrix || []).filter(function (row) {
      if (filterStatus !== 'tumu' && row.durum !== filterStatus) return false;
      if (searchQ) {
        const hay = (String(row.daire_no || '') + ' ' + row.etiket).toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });

    const rowsHtml = filtered.map(function (r) {
      const badge = r.durum === 'odedi'
        ? '<span class="badge badge-success">Ödedi</span>'
        : r.durum === 'kismi'
          ? '<span class="badge badge-warning">Kısmi</span>'
          : '<span class="badge badge-danger">Ödemedi</span>';
      return (
        '<tr>' +
        (cfg.genel_daire_no_goster ? '<td><strong>Daire ' + r.daire_no + '</strong><div class="muted small-txt">' + Utils.escapeHtml(r.kat) + '</div></td>' : '') +
        '  <td>' + Utils.escapeHtml(r.etiket) + '</td>' +
        '  <td class="text-right">' + (r.devreden > 0 ? '<strong class="text-danger">' + Utils.formatTL(r.devreden) + '</strong>' : '<span class="muted">0 ₺</span>') + '</td>' +
        '  <td class="text-right">' + Utils.formatTL(r.odenen) + '</td>' +
        '  <td class="text-right">' + (r.kalan > 0 ? '<strong class="text-danger">' + Utils.formatTL(r.kalan) + '</strong>' : '<span class="muted">0 ₺</span>') + '</td>' +
        '  <td class="text-center">' + badge + '</td>' +
        '</tr>'
      );
    }).join('');

    return (
      renderBackBar('Ay Ay Ödeme Tablosu', 'İstediğiniz ayı seçerek dairelerin ödeme durumunu inceleyebilir, aşağıdaki sekmelerle listeyi daraltabilirsiniz. (Görevli dairesi muaftır.)') +

      '<div class="toolbar-strip">' +
      '  <div class="period-picker"><label>Dönem:</label><select class="input-select" onchange="App.changePublicPeriod(this.value)">' + periodOpts + '</select></div>' +
      '  <input type="search" class="input-text" style="max-width:250px;" placeholder="Daire no veya isim ara..." value="' + Utils.escapeHtml(App.state.matrixSearch || '') + '" oninput="App.setMatrixSearch(this.value)">' +
      '</div>' +

      '<div class="chip-group" style="margin-bottom:14px;">' +
      '  <button class="chip ' + (filterStatus === 'tumu' ? 'active' : '') + '" onclick="App.setMatrixFilter(\'tumu\')">Tümü (' + (data.paymentMatrix || []).length + ')</button>' +
      '  <button class="chip ' + (filterStatus === 'odedi' ? 'active' : '') + '" onclick="App.setMatrixFilter(\'odedi\')">Ödeyen (' + data.summary.odeyen_daire + ')</button>' +
      '  <button class="chip ' + (filterStatus === 'kismi' ? 'active' : '') + '" onclick="App.setMatrixFilter(\'kismi\')">Kısmi (' + data.summary.kismi_daire + ')</button>' +
      '  <button class="chip ' + (filterStatus === 'odemedi' ? 'active' : '') + '" onclick="App.setMatrixFilter(\'odemedi\')">Ödemeyen (' + data.summary.odemeyen_daire + ')</button>' +
      '</div>' +

      '<div class="card table-card desktop-only-table"><div class="table-wrap"><table class="data-table"><thead><tr>' +
      (cfg.genel_daire_no_goster ? '<th>Daire</th>' : '') +
      '<th>Sakin</th><th class="text-right">Devreden Borç</th><th class="text-right">Bu Ay Ödenen</th><th class="text-right">Bu Ay Kalan</th><th class="text-center">Durum</th></tr></thead><tbody>' +
      (rowsHtml || '<tr><td colspan="6" class="text-center muted">Aramanıza uygun kayıt bulunamadı.</td></tr>') +
      '</tbody></table></div></div>' +
      '<div class="mobile-only-cards">' +
      (filtered.length ? filtered.map(function (r) {
        const badge = r.durum === 'odedi'
          ? '<span class="badge badge-success">Ödedi</span>'
          : r.durum === 'kismi'
            ? '<span class="badge badge-warning">Kısmi</span>'
            : '<span class="badge badge-danger">Ödemedi</span>';
        return (
          '<div class="m-card">' +
          '  <div class="m-card-top">' +
          '    <div>' + (cfg.genel_daire_no_goster ? '<strong>Daire ' + r.daire_no + '</strong> · ' : '') + '<span>' + Utils.escapeHtml(r.etiket) + '</span></div>' +
          badge +
          '  </div>' +
          '  <div class="m-card-nums">' +
          '    <span>Devreden: <strong class="' + (r.devreden > 0 ? 'text-danger' : 'muted') + '">' + Utils.formatTL(r.devreden || 0) + '</strong></span>' +
          '    <span>Ödenen: <strong>' + Utils.formatTL(r.odenen) + '</strong></span>' +
          '    <span>Kalan: <strong class="' + (r.kalan > 0 ? 'text-danger' : 'muted') + '">' + Utils.formatTL(r.kalan) + '</strong></span>' +
          '  </div>' +
          '</div>'
        );
      }).join('') : '<div class="card text-center muted">Aramanıza uygun kayıt bulunamadı.</div>') +
      '</div>'
    );
  }

  function renderBoard(data) {
    const items = data.announcements || [];
    const activeCat = App.state.boardFilter || 'tumu';

    const counts = {
      tumu: items.length,
      tesekkur: items.filter(function (a) { return a.kategori === 'tesekkur'; }).length,
      duyuru: items.filter(function (a) { return a.kategori === 'duyuru'; }).length,
      taziye: items.filter(function (a) { return a.kategori === 'taziye'; }).length,
      dugun: items.filter(function (a) { return a.kategori === 'dugun'; }).length,
      gecmis_olsun: items.filter(function (a) { return a.kategori === 'gecmis_olsun'; }).length
    };

    const tesekkurItems = items.filter(function (a) { return a.kategori === 'tesekkur'; });
    const showHonorBlock = (activeCat === 'tumu' || activeCat === 'tesekkur') && tesekkurItems.length > 0;

    const listItems = activeCat === 'tumu'
      ? items.filter(function (a) { return a.kategori !== 'tesekkur'; })
      : (activeCat === 'tesekkur' ? [] : items.filter(function (a) { return a.kategori === activeCat; }));

    const honorHtml = showHonorBlock ? (
      '<section class="honor-panel">' +
      '  <div class="honor-head">' +
      '    <div class="honor-icon">' + Utils.icon('star') + '</div>' +
      '    <div>' +
      '      <h3>Gönüllü Emek & Teşekkür Köşesi</h3>' +
      '      <p class="muted small-txt">Binamızın düzeni ve güzelliği için gönüllü katkı sağlayan komşularımıza teşekkür ederiz.</p>' +
      '    </div>' +
      '  </div>' +
      '  <div class="honor-list">' +
      tesekkurItems.map(function (it) {
        return (
          '<article class="honor-item">' +
          '  <div class="honor-item-meta">' +
          '    <span class="badge badge-accent">Gönüllü Teşekkür</span>' +
          (it.sabitli ? '<span class="muted small-txt">· Sabitli</span>' : '') +
          '    <span class="muted small-txt" style="margin-left:auto;">' + Utils.escapeHtml(it.tarih) + '</span>' +
          '  </div>' +
          '  <h4>' + Utils.escapeHtml(it.baslik) + '</h4>' +
          (it.ilgili_kisi ? '<div class="honor-person">' + Utils.escapeHtml(it.ilgili_kisi) + '</div>' : '') +
          '  <p>' + Utils.escapeHtml(it.icerik) + '</p>' +
          '</article>'
        );
      }).join('') +
      '  </div>' +
      '</section>'
    ) : '';

    const noticesHtml = listItems.map(function (it) {
      const m = getBoardMeta(it.kategori);
      return (
        '<article class="board-row">' +
        '  <div class="board-row-top">' +
        '    <span class="badge ' + m.badgeCls + '">' + m.label + '</span>' +
        (it.sabitli ? '<span class="muted small-txt">· Üstte Sabitli</span>' : '') +
        '    <span class="muted small-txt" style="margin-left:auto;">' + Utils.escapeHtml(it.tarih) + '</span>' +
        '  </div>' +
        '  <h3 class="board-row-title">' + Utils.escapeHtml(it.baslik) + '</h3>' +
        (it.ilgili_kisi ? '<div class="board-row-person">' + Utils.escapeHtml(it.ilgili_kisi) + '</div>' : '') +
        '  <p class="board-row-body">' + Utils.escapeHtml(it.icerik) + '</p>' +
        '</article>'
      );
    }).join('');

    return (
      renderBackBar('Duyuru Panosu & Gönüllü Teşekkür Köşesi', 'Gönüllü emek teşekkürleri, bina duyuruları ile taziye, düğün ve geçmiş olsun paylaşımları.') +

      '<div class="chip-group" style="margin-bottom:18px;">' +
      '  <button class="chip ' + (activeCat === 'tumu' ? 'active' : '') + '" onclick="App.setBoardFilter(\'tumu\')">Tümü (' + counts.tumu + ')</button>' +
      '  <button class="chip ' + (activeCat === 'tesekkur' ? 'active' : '') + '" onclick="App.setBoardFilter(\'tesekkur\')">Teşekkür (' + counts.tesekkur + ')</button>' +
      '  <button class="chip ' + (activeCat === 'duyuru' ? 'active' : '') + '" onclick="App.setBoardFilter(\'duyuru\')">Genel Duyuru (' + counts.duyuru + ')</button>' +
      '  <button class="chip ' + (activeCat === 'taziye' ? 'active' : '') + '" onclick="App.setBoardFilter(\'taziye\')">Taziye (' + counts.taziye + ')</button>' +
      '  <button class="chip ' + (activeCat === 'dugun' ? 'active' : '') + '" onclick="App.setBoardFilter(\'dugun\')">Düğün / Kutlama (' + counts.dugun + ')</button>' +
      '  <button class="chip ' + (activeCat === 'gecmis_olsun' ? 'active' : '') + '" onclick="App.setBoardFilter(\'gecmis_olsun\')">Geçmiş Olsun (' + counts.gecmis_olsun + ')</button>' +
      '</div>' +

      honorHtml +

      (activeCat !== 'tesekkur' ? (
        (listItems.length ? '<div class="card board-feed-card">' + noticesHtml + '</div>' : (!showHonorBlock ? '<div class="card"><p class="muted">Bu kategoride henüz paylaşım bulunmuyor.</p></div>' : ''))
      ) : (!showHonorBlock ? '<div class="card"><p class="muted">Henüz gönüllü teşekkür paylaşımı eklenmemiş.</p></div>' : '')) +

      '<div class="board-footnote">' +
      '  <span>Duyuru, taziye, kutlama veya gönüllü teşekkür paylaşımı ekletmek için yönetimle iletişime geçebilirsiniz.</span>' +
      '  <button class="btn-text-link" onclick="App.switchTab(\'rehber\')">İletişim Bilgileri →</button>' +
      '</div>'
    );
  }

  function renderPlansAndPolls(data) {
    const plansHtml = (data.plannedWorks || []).map(function (pl) {
      const cls = pl.durum === 'Tamamlandı' ? 'badge-success' : pl.durum === 'Devam Ediyor' ? 'badge-navy' : 'badge-warning';
      return (
        '<div class="list-item-block">' +
        '  <div class="card-header" style="margin-bottom:8px;"><h3>' + Utils.escapeHtml(pl.baslik) + '</h3><span class="badge ' + cls + '">' + Utils.escapeHtml(pl.durum) + '</span></div>' +
        '  <p class="muted" style="margin-bottom:12px;">' + Utils.escapeHtml(pl.aciklama) + '</p>' +
        '  <div class="meta-inline">' +
        '    <span>Tahmini Maliyet: <strong>' + Utils.formatTL(pl.tahmini_maliyet) + '</strong></span>' +
        '    <span>Hedef Tarih: <strong>' + Utils.escapeHtml(pl.hedef_tarih || '-') + '</strong></span>' +
        '    <span>Gider Türü: <strong>' + Utils.escapeHtml(pl.gider_tipi || 'Demirbaş') + '</strong></span>' +
        '  </div>' +
        (pl.teklifler ? '<div class="quote-line"><strong>Teklifler:</strong> ' + Utils.escapeHtml(pl.teklifler) + '</div>' : '') +
        '</div>'
      );
    }).join('');

    const myVotes = (App.state.residentData && App.state.residentData.myVotes) || [];
    const pollsHtml = (data.polls || []).map(function (an) {
      const voted = myVotes.find(function (v) { return String(v.anket_id) === String(an.id); });
      const optsHtml = (an.secenekler || []).map(function (opt, idx) {
        const cnt = (an.oylar && an.oylar[idx]) || 0;
        const pct = an.toplam_oy > 0 ? Math.round((cnt / an.toplam_oy) * 100) : 0;
        const canVote = App.state.residentData && an.durum === 'aktif' && !voted;
        return (
          '<div class="poll-option">' +
          '  <div class="poll-option-head"><span>' + Utils.escapeHtml(opt) + '</span><strong>' + cnt + ' oy (%' + pct + ')</strong></div>' +
          '  <div class="progress-track"><div class="progress-fill" style="width:' + pct + '%;background:' + (voted && Number(voted.secenek_index) === idx ? '#b86b24' : '#163550') + '"></div></div>' +
          (canVote ? '<button class="btn btn-outline btn-sm" style="margin-top:8px;" onclick="App.votePoll(\'' + Utils.escapeHtml(an.id) + '\', ' + idx + ')">Bu Seçeneğe Oy Ver</button>' : '') +
          '</div>'
        );
      }).join('');

      return (
        '<div class="card">' +
        '  <div class="card-header"><h3>' + Utils.escapeHtml(an.soru) + '</h3><span class="badge ' + (an.durum === 'aktif' ? 'badge-success' : 'badge-neutral') + '">' + (an.durum === 'aktif' ? 'Oylama Açık' : 'Kapandı') + '</span></div>' +
        optsHtml +
        '  <div class="muted small-txt" style="margin-top:12px;">Toplam Katılım: <strong>' + an.toplam_oy + ' Daire</strong>' + (an.son_tarih ? ' · Son Tarih: ' + Utils.escapeHtml(an.son_tarih) : '') +
        (voted ? ' · <strong class="text-success">Daireniz oy kullandı.</strong>' : (!App.state.residentData && an.durum === 'aktif' ? ' · <button class="btn-text-link" onclick="App.switchTab(\'dairem\')">Oy vermek için Benim Dairem\'e girin →</button>' : '')) + '</div>' +
        '</div>'
      );
    }).join('');

    const docsHtml = (data.documents || []).map(function (doc) {
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">' + Utils.escapeHtml(doc.baslik) + ' <span class="badge badge-neutral">' + Utils.escapeHtml(doc.kategori) + '</span></div>' +
        '    <div class="list-item-sub">' + Utils.escapeHtml(doc.ozet) + '</div>' +
        '    <div class="list-item-meta">' + Utils.escapeHtml(doc.tarih) + '</div>' +
        '  </div>' +
        '  <div class="list-item-right">' +
        (doc.belge_url ? '<button class="btn btn-outline btn-sm" onclick="Utils.openImageModal(\'' + Utils.escapeJsAttr(doc.belge_url) + '\', \'' + Utils.escapeJsAttr(doc.baslik) + '\')">Belgeyi Aç</button>' : '') +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      renderBackBar('Planlanan İşler, Anketler & Karar Defteri', 'Planlanan bakım-onarım çalışmaları, alınan teklifler, bina oylamaları ve karar defteri arşivi.') +
      '<h3 class="group-heading">Planlanan İşler & Maliyet Teklifleri</h3>' +
      '<div class="card list-card">' + (plansHtml || '<p class="muted pad">Şu an planlanan iş kaydı bulunmuyor.</p>') + '</div>' +
      '<h3 class="group-heading">Bina Anketleri</h3>' +
      (pollsHtml || '<div class="card"><p class="muted">Aktif anket bulunmuyor.</p></div>') +
      '<h3 class="group-heading">Karar Defteri & Resmi Belgeler</h3>' +
      '<div class="card list-card">' + (docsHtml || '<p class="muted pad">Henüz karar/belge eklenmedi.</p>') + '</div>'
    );
  }

  function renderDirectory(data) {
    const cfg = data.settings;
    const baseUrl = Utils.getBaseUrl();
    return (
      renderBackBar('Acil Telefonlar & Bina Kuralları', 'Arama düğmelerine dokunarak görevli, yönetici veya acil hatları numara tuşlamadan arayabilirsiniz.') +
      '<div class="grid-2">' +
      '  <div class="card list-card">' +
      '    <div class="card-header"><h3>İletişim Rehberi</h3></div>' +
      '    <div class="list-item"><div><strong>Bina Görevlisi</strong><div class="muted small-txt">' + Utils.escapeHtml(cfg.gorevli_ad) + '</div></div>' + (cfg.gorevli_tel ? '<a class="btn btn-primary btn-sm" href="tel:' + Utils.escapeHtml(cfg.gorevli_tel.replace(/\s/g, '')) + '">Ara: ' + Utils.escapeHtml(cfg.gorevli_tel) + '</a>' : '<span class="muted">-</span>') + '</div>' +
      '    <div class="list-item"><div><strong>Bina Yönetimi</strong><div class="muted small-txt">' + Utils.escapeHtml(cfg.yonetici_ad) + '</div></div>' + (cfg.yonetici_tel ? '<a class="btn btn-primary btn-sm" href="tel:' + Utils.escapeHtml(cfg.yonetici_tel.replace(/\s/g, '')) + '">Ara: ' + Utils.escapeHtml(cfg.yonetici_tel) + '</a>' : '<span class="muted small-txt">Girilmedi</span>') + '</div>' +
      '    <div class="list-item"><div><strong>Asansör Acil Servis</strong><div class="muted small-txt">7/24 Arıza Hattı</div></div>' + (cfg.asansor_tel ? '<a class="btn btn-danger btn-sm" href="tel:' + Utils.escapeHtml(cfg.asansor_tel.replace(/\s/g, '')) + '">Ara: ' + Utils.escapeHtml(cfg.asansor_tel) + '</a>' : '<span class="muted small-txt">Girilmedi</span>') + '</div>' +
      '    <div class="list-item"><div><strong>Acil Çağrı (112)</strong><div class="muted small-txt">İtfaiye · Polis · Ambulans</div></div><a class="btn btn-outline btn-sm" href="tel:112">112 Ara</a></div>' +
      '    <div class="list-item"><div><strong>Doğalgaz / Elektrik / Su Arıza</strong><div class="muted small-txt">187 Doğalgaz · 186 Elektrik · 185 Su</div></div><a class="btn btn-outline btn-sm" href="tel:187">187 Ara</a></div>' +
      '  </div>' +
      '  <div class="card">' +
      '    <div class="card-header"><h3>Bina Kuralları & Ortak QR Kod</h3></div>' +
      '    <p style="line-height:1.7;margin-bottom:12px;">' + Utils.escapeHtml(cfg.bina_kurallari) + '</p>' +
      (cfg.vergi_no ? '<div class="muted small-txt">Bina Vergi No: <strong>' + Utils.escapeHtml(cfg.vergi_no) + '</strong></div>' : '') +
      '    <hr class="sep">' +
      '    <div class="text-center">' +
      '      <div class="muted small-txt" style="margin-bottom:10px;">Ortak Alan QR Kodu (Asansör Panosu)</div>' +
      '      <img src="' + Utils.qrImageUrl(baseUrl, 165) + '" alt="Ortak QR" style="border-radius:10px;border:1px solid #dfe5ec;padding:6px;background:#fff;">' +
      '    </div>' +
      '  </div>' +
      '</div>'
    );
  }


  // Kayıt numarasındaki zaman damgasından ('AN-1700000000000') eklenme anı.
  function eklenmeAni(id, yedek) {
    const m = String(id || '').match(/-(\d{13})$/);
    if (!m) return String(yedek || '');
    const d = new Date(Number(m[1])), iki = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + iki(d.getMonth() + 1) + '-' + iki(d.getDate()) + ' ' + iki(d.getHours()) + ':' + iki(d.getMinutes()) + ':' + iki(d.getSeconds());
  }

  function buildNotificationItems(pub, res) {
    const items = [];
    (pub.documents || []).slice(0, 6).forEach(function (b) {
      items.push({ id: 'doc-' + b.id, date: eklenmeAni(b.id, b.tarih), tag: b.kategori || 'Karar Defteri', title: b.baslik, desc: b.ozet || '', tab: 'planlar' });
    });
    (pub.plannedWorks || []).slice(-6).forEach(function (p) {
      items.push({ id: 'plan-' + p.id, date: p.olusturma_tarihi || eklenmeAni(p.id, ''), tag: 'Planlanan İş', title: p.baslik, desc: p.durum || '', tab: 'planlar' });
    });
    (pub.bankStatements || []).slice(0, 3).forEach(function (e) {
      items.push({ id: 'stm-' + e.id, date: e.olusturma_tarihi || '', tag: 'Banka Bakiyesi', title: Utils.formatPeriod(e.donem) + ' bakiyesi yayınlandı', desc: e.notlar || '', tab: 'ozet' });
    });
    (pub.expenses || []).slice(0, 6).forEach(function (g) {
      items.push({
        id: 'exp-' + g.id,
        date: g.olusturma_tarihi || g.tarih || '',
        tag: 'Yeni Fatura',
        title: g.kategori + ' — ' + Utils.formatTL(g.tutar),
        desc: g.aciklama || '',
        tab: 'faturalar'
      });
    });
    (pub.announcements || []).slice(0, 6).forEach(function (a) {
      const m = getBoardMeta(a.kategori);
      items.push({
        id: 'ann-' + a.id,
        date: a.olusturma_tarihi || a.tarih || '',
        tag: m.short,
        title: a.baslik,
        desc: a.ilgili_kisi || '',
        tab: 'pano'
      });
    });
    (pub.polls || []).filter(function (a) { return a.durum === 'aktif'; }).forEach(function (a) {
      items.push({
        id: 'poll-' + a.id,
        date: eklenmeAni(a.id, a.son_tarih),
        tag: 'Aktif Anket',
        title: a.soru,
        desc: 'Oylamaya katılabilirsiniz',
        tab: 'planlar'
      });
    });
    if (res && res.bakiye && res.bakiye.kalan_borc > 0) {
      items.unshift({
        id: 'debt-' + (pub.activeDonem || ''),
        date: Utils.todayStr(),
        tag: 'Daire Bakiyesi',
        title: 'Daire ' + res.daire.daire_no + ' kalan bakiye: ' + Utils.formatTL(res.bakiye.kalan_borc),
        desc: 'IBAN bilgisi ve ödeme bildirimi için dokunun',
        tab: 'dairem'
      });
    }
    const mine = Bildir.items(res);
    return mine.concat(items.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); }).slice(0, 40));
  }


  function collectCalendarEvents(data) {
    const events = [];
    const defDue = (data.settings && data.settings.son_odeme_gunu) || 15;

    // 1. Dönem Son Ödeme Günleri
    (data.periods || []).forEach(function (per) {
      const dateStr = Utils.buildDueDate(per.donem, per.son_odeme_gunu || defDue);
      if (!dateStr) return;
      const tot = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
      events.push({
        date: dateStr,
        type: 'odeme',
        tag: 'Son Ödeme',
        title: Utils.formatPeriod(per.donem) + ' Aidat & Isınma Son Ödeme Günü',
        desc: 'Daire başı toplam ' + Utils.formatTL(tot) + ' (Aidat: ' + Utils.formatTL(per.aidat_tutari) + ', Isınma: ' + Utils.formatTL(per.isinma_tutari) + (Number(per.demirbas_tutari) > 0 ? ', Ek: ' + Utils.formatTL(per.demirbas_tutari) : '') + ').'
      });
    });

    // 2. Planlanan İşler / Bakımlar
    (data.plannedWorks || []).forEach(function (pl) {
      if (pl.hedef_tarih && /^\d{4}-\d{2}-\d{2}$/.test(String(pl.hedef_tarih))) {
        events.push({
          date: String(pl.hedef_tarih),
          type: 'bakim',
          tag: 'Planlanan İş',
          title: pl.baslik,
          desc: (pl.aciklama || '') + ' · Tahmini: ' + Utils.formatTL(pl.tahmini_maliyet) + ' (' + (pl.durum || '') + ')'
        });
      }
    });

    // 3. Anket Son Günleri
    (data.polls || []).forEach(function (an) {
      if (an.son_tarih && /^\d{4}-\d{2}-\d{2}$/.test(String(an.son_tarih))) {
        events.push({
          date: String(an.son_tarih),
          type: 'anket',
          tag: 'Anket Son Günü',
          title: an.soru,
          desc: 'Durum: ' + (an.durum === 'aktif' ? 'Oylama Açık' : 'Kapandı') + ' · Katılım: ' + an.toplam_oy + ' daire'
        });
      }
    });

    // 4. Tarihli Pano Duyuruları
    (data.announcements || []).forEach(function (a) {
      if (a.tarih && /^\d{4}-\d{2}-\d{2}$/.test(String(a.tarih))) {
        const m = getBoardMeta(a.kategori);
        events.push({
          date: String(a.tarih),
          type: 'duyuru',
          tag: m.short,
          title: a.baslik,
          desc: a.icerik || ''
        });
      }
    });

    return events.sort(function (a, b) { return a.date.localeCompare(b.date); });
  }

  function renderUpcomingEventsStrip(data) {
    const today = Utils.todayStr();
    const events = collectCalendarEvents(data);
    const upcoming = events.filter(function (ev) { return ev.date >= today; }).slice(0, 4);
    const list = upcoming.length ? upcoming : events.slice(-3).reverse();
    if (!list.length) return '<p class="muted small-txt">Henüz takvim etkinliği eklenmedi.</p>';

    return '<div class="cal-upcoming-strip">' + list.map(function (ev) {
      const diff = Utils.diffDaysFromToday(ev.date);
      const whenTxt = diff === 0 ? 'Bugün' : (diff > 0 ? diff + ' gün kaldı' : Math.abs(diff) + ' gün önce');
      const badgeCls = ev.type === 'odeme' ? 'badge-accent' : (ev.type === 'bakim' ? 'badge-navy' : 'badge-neutral');
      return (
        '<div class="cal-up-item" onclick="App.switchTab(\'takvim\')">' +
        '  <div class="cal-up-top"><span class="badge ' + badgeCls + '">' + Utils.escapeHtml(ev.tag) + '</span><span class="muted small-txt">' + Utils.escapeHtml(whenTxt) + '</span></div>' +
        '  <div class="cal-up-title">' + Utils.escapeHtml(ev.title) + '</div>' +
        '  <div class="muted small-txt">' + Utils.escapeHtml(ev.date) + '</div>' +
        '</div>'
      );
    }).join('') + '</div>';
  }

  function renderCalendarTab(data) {
    const cfg = data.settings || {};
    const events = collectCalendarEvents(data);
    const ym = App.state.calendarMonth || Utils.currentMonthKey();
    const parts = ym.split('-');
    const year = Number(parts[0]);
    const month = Number(parts[1]); // 1-12
    const firstDay = new Date(year, month - 1, 1);
    const daysInMonth = new Date(year, month, 0).getDate();
    // Monday-first offset (0=Mon .. 6=Sun)
    const startOffset = (firstDay.getDay() + 6) % 7;
    const today = Utils.todayStr();
    const selectedDate = App.state.calendarSelectedDate || '';
    const viewMode = App.state.calendarViewMode || 'yerel'; // yerel | google

    const monthEvents = events.filter(function (ev) { return ev.date.startsWith(ym); });
    const eventMap = {};
    monthEvents.forEach(function (ev) {
      if (!eventMap[ev.date]) eventMap[ev.date] = [];
      eventMap[ev.date].push(ev);
    });

    const cells = [];
    for (let i = 0; i < startOffset; i++) {
      cells.push('<div class="cal-cell cal-empty"></div>');
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const iso = ym + '-' + String(d).padStart(2, '0');
      const dayEvs = eventMap[iso] || [];
      const isToday = iso === today;
      const isSel = iso === selectedDate;
      const dots = dayEvs.slice(0, 3).map(function (ev) {
        return '<span class="cal-pill cal-pill-' + ev.type + '" title="' + Utils.escapeHtml(ev.title) + '">' + Utils.escapeHtml(ev.tag) + '</span>';
      }).join('');
      cells.push(
        '<button type="button" class="cal-cell' + (isToday ? ' cal-today' : '') + (isSel ? ' cal-selected' : '') + (dayEvs.length ? ' cal-has-ev' : '') + '" onclick="App.selectCalendarDate(\'' + iso + '\')">' +
        '  <span class="cal-day-num">' + d + '</span>' +
        '  <div class="cal-pills">' + dots + '</div>' +
        '</button>'
      );
    }

    const detailEvents = selectedDate
      ? (eventMap[selectedDate] || [])
      : monthEvents;
    const detailHeading = selectedDate
      ? (selectedDate + ' Tarihli Etkinlikler')
      : (Utils.formatPeriod(ym) + ' Ayındaki Tüm Etkinlikler (' + monthEvents.length + ')');


    return (
      renderBackBar('Bina Takvimi', 'Son ödeme günleri, bakım/onarım tarihleri, anket son günleri ve bina duyurularını bu takvimden takip edebilirsiniz.') +

      '<div class="toolbar-strip">' +
      '  <div class="btn-group">' +
      '    <button class="btn btn-outline btn-sm" onclick="App.shiftCalendarMonth(-1)">‹ Önceki Ay</button>' +
      '    <strong style="padding:6px 10px;color:var(--navy-900);">' + Utils.formatPeriod(ym) + '</strong>' +
      '    <button class="btn btn-outline btn-sm" onclick="App.shiftCalendarMonth(1)">Sonraki Ay ›</button>' +
      '    <button class="btn btn-outline btn-sm" onclick="App.resetCalendarToday()">Bugün</button>' +
      '  </div>' +
      '</div>' +

      (
        '<div class="grid-expenses">' +
        '  <div class="card">' +
        '    <div class="cal-weekdays"><span>Pzt</span><span>Sal</span><span>Çar</span><span>Per</span><span>Cum</span><span>Cmt</span><span>Paz</span></div>' +
        '    <div class="cal-grid">' + cells.join('') + '</div>' +
        '    <div class="chart-legend" style="margin-top:14px;">' +
        '      <span><i style="background:var(--accent)"></i>Son Ödeme Günü</span>' +
        '      <span><i style="background:var(--navy-800)"></i>Planlanan İş / Bakım</span>' +
        '      <span><i style="background:var(--navy-400)"></i>Duyuru / Anket</span>' +
        '    </div>' +
        '  </div>' +

        '  <div class="card list-card">' +
        '    <div class="card-header"><div><h3>' + Utils.escapeHtml(detailHeading) + '</h3></div>' +
        (selectedDate ? '<button class="btn-text-link" onclick="App.selectCalendarDate(\'\')">Tüm Ayı Göster</button>' : '') +
        '    </div>' +
        (detailEvents.length ? detailEvents.map(function (ev) {
          const bCls = ev.type === 'odeme' ? 'badge-accent' : (ev.type === 'bakim' ? 'badge-navy' : 'badge-neutral');
          return (
            '<div class="list-item">' +
            '  <div class="list-item-main">' +
            '    <div class="list-item-title"><span class="badge ' + bCls + '">' + Utils.escapeHtml(ev.tag) + '</span><span>' + Utils.escapeHtml(ev.title) + '</span></div>' +
            (ev.desc ? '<div class="list-item-sub">' + Utils.escapeHtml(ev.desc) + '</div>' : '') +
            '    <div class="list-item-meta">Tarih: ' + Utils.escapeHtml(ev.date) + '</div>' +
            '  </div>' +
            '</div>'
          );
        }).join('') : '<p class="muted pad">Bu tarihte kayıtlı etkinlik bulunmuyor.</p>') +
        '  </div>' +
        '</div>'
      )
    );
  }

  const BRAND_SVGS = {
    android: '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M17.6 9.48l1.84-3.18c.16-.31.04-.69-.26-.85a.637.637 0 00-.83.22l-1.88 3.24a11.463 11.463 0 00-8.94 0L5.65 5.67a.643.643 0 00-.87-.2c-.28.18-.37.54-.22.83L6.4 9.48A10.78 10.78 0 001 18h22a10.78 10.78 0 00-5.4-8.52zM7 15.25a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5zm10 0a1.25 1.25 0 110-2.5 1.25 1.25 0 010 2.5z"/></svg>',
    apple:   '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.33c.64-.78 1.08-1.86.96-2.94-.93.04-2.06.62-2.72 1.4-.58.68-1.1 1.79-.96 2.84 1.04.08 2.09-.52 2.72-1.3z"/></svg>',
    shareIos:'<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8"/><polyline points="16 6 12 2 8 6"/><line x1="12" y1="2" x2="12" y2="15"/></svg>'
  };

  function renderInstallGuideModal(pub) {
    const cfg = (pub && pub.settings) || {};
    const siteName = cfg.site_adi || 'Aydıncı Sitesi';
    const guideOs = App.state.installGuideOs || (Utils.detectOS() === 'android' ? 'android' : 'ios');
    const step = Number(App.state.iosGuideStep || 1);
    const hasNativePrompt = Boolean(App.state.deferredInstallPrompt);
    const logoSmall = Themes.getLogoHtml(cfg.logo_kodu, cfg.tema_kodu, cfg.ozel_logo_url, 36);

    const osSwitcher =
      '<div class="chip-group" style="margin-bottom:16px;justify-content:center;">' +
      '  <button type="button" class="chip ' + (guideOs === 'ios' ? 'active' : '') + '" onclick="App.setInstallGuideOs(\'ios\')">iPhone / iPad (iOS)</button>' +
      '  <button type="button" class="chip ' + (guideOs === 'android' ? 'active' : '') + '" onclick="App.setInstallGuideOs(\'android\')">Android Telefon</button>' +
      '</div>';

    if (guideOs === 'android') {
      return (
        osSwitcher +
        (hasNativePrompt ? (
          '<div class="install-native-box">' +
          '  <div class="store-ico store-ico-android" style="margin:0 auto 10px;">' + BRAND_SVGS.android + '</div>' +
          '  <h4>Android Tek Dokunuşla Otomatik Kurulum Hazır!</h4>' +
          '  <p class="muted small-txt" style="margin:6px 0 14px;">Aşağıdaki düğmeye bastığınızda telefonunuzun kendi "Yükle" penceresi açılır ve <strong>' + Utils.escapeHtml(siteName) + '</strong> ana ekranınıza gerçek bir uygulama gibi yerleşir.</p>' +
          '  <button type="button" class="btn btn-primary btn-lg btn-block" onclick="App.triggerAndroidInstall()">Ana Ekrana Otomatik Ekle</button>' +
          '</div>'
        ) : (
          '<div class="ios-walkthrough-wrap">' +
          '  <p class="muted small-txt" style="text-align:center;margin-bottom:12px;">Tarayıcınız otomatik yükleme penceresi göstermediyse <strong>Chrome</strong> üzerinden 2 saniyede ekleyebilirsiniz:</p>' +
          '  <div class="onboard-steps" style="margin-bottom:0;">' +
          '    <div class="onboard-step"><span class="step-badge">1</span><div><strong>Sağ Üstteki Üç Noktaya (⋮) Dokunun</strong><p class="muted small-txt">Chrome tarayıcısının sağ üst köşesindeki <strong>⋮</strong> menü simgesine basın.</p></div></div>' +
          '    <div class="onboard-step"><span class="step-badge">2</span><div><strong>"Ana ekrana ekle" veya "Uygulamayı yükle" Seçin</strong><p class="muted small-txt">Açılan listeden <strong>Uygulamayı yükle / Ana ekrana ekle</strong> satırına dokunup <strong>Yükle</strong> deyin.</p></div></div>' +
          '  </div>' +
          '</div>'
        ))
      );
    }

    const notSafariWarn = (Utils.detectOS() === 'ios' && !Utils.isIosSafari())
      ? '<div class="inapp-warning-box" style="margin-bottom:12px;">' + Utils.icon('warning', 'ico-sm') + '<div><strong>Önemli:</strong> iPhone\'da ana ekrana eklemek için bu sayfayı önce <strong>Safari</strong> tarayıcısında açın.</div></div>'
      : '';

    let screenMockup = '';
    if (step === 1) {
      screenMockup =
        '<div class="ios-mock-screen">' +
        '  <div class="ios-mock-topbar"><span>9:41</span><span>Safari · aydincisitesi</span></div>' +
        '  <div class="ios-mock-content">' +
        '    <div class="ios-mock-card">' + logoSmall + '<div><strong>' + Utils.escapeHtml(siteName) + '</strong><span>Şeffaf Apartman Portalı</span></div></div>' +
        '    <div class="ios-mock-lines"><i></i><i style="width:70%;"></i></div>' +
        '    <div class="ios-callout-pill">Alttaki <strong>Paylaş (↑)</strong> simgesine dokunun</div>' +
        '  </div>' +
        '  <div class="ios-safari-bar">' +
        '    <span>‹</span><span>›</span>' +
        '    <span class="ios-pulse-target">' + BRAND_SVGS.shareIos + '<em class="ios-tap-ring"></em></span>' +
        '    <span>📖</span><span>❐</span>' +
        '  </div>' +
        '</div>';
    } else if (step === 2) {
      screenMockup =
        '<div class="ios-mock-screen">' +
        '  <div class="ios-mock-topbar"><span>9:41</span><span>Paylaşım Menüsü</span></div>' +
        '  <div class="ios-share-sheet">' +
        '    <div class="ios-sheet-head">' + logoSmall + '<div><strong>' + Utils.escapeHtml(siteName) + '</strong><span>Paylaşım seçenekleri</span></div></div>' +
        '    <div class="ios-sheet-row muted"><span>Kopyala</span><span>❐</span></div>' +
        '    <div class="ios-sheet-row muted"><span>Yer İşareti Ekle</span><span>☆</span></div>' +
        '    <div class="ios-sheet-row ios-sheet-highlight"><strong>Ana Ekrana Ekle</strong><span class="ios-plus-box">+<em class="ios-tap-ring"></em></span></div>' +
        '  </div>' +
        '</div>';
    } else {
      screenMockup =
        '<div class="ios-mock-screen">' +
        '  <div class="ios-mock-topbar"><span>9:41</span><span>Son Adım</span></div>' +
        '  <div class="ios-confirm-sheet">' +
        '    <div class="ios-confirm-bar"><span class="muted">Vazgeç</span><strong>Ana Ekrana Ekle</strong><span class="ios-add-btn ios-pulse-target">Ekle<em class="ios-tap-ring"></em></span></div>' +
        '    <div class="ios-confirm-card">' + logoSmall + '<div><strong>' + Utils.escapeHtml(siteName) + '</strong><span>Ana ekranınızda simge olarak yer alır</span></div></div>' +
        '    <div class="ios-callout-pill" style="margin-top:14px;">Sağ üstteki mavi <strong>"Ekle"</strong> yazısına dokunun — Hazır!</div>' +
        '  </div>' +
        '</div>';
    }

    const stepLabels = [
      'Safari\'nin alt çubuğundaki Paylaş (↑) simgesine dokunun. Paylaş simgesi görünmüyorsa önce sağ alttaki ••• düğmesine, sonra Paylaş\'a basın.',
      'Açılan menüyü hafifçe yukarı kaydırıp "Ana Ekrana Ekle (+)" seçeneğine basın. Görünmüyorsa "Daha Fazla" satırına bakın.',
      'Sağ üstteki mavi "Ekle" düğmesine dokunun ("Web Uygulaması Olarak Aç" seçeneği varsa açık kalsın); simge ana ekranınıza yerleşir. Bildirimler için uygulamayı bu simgeden açın.'
    ];

    return (
      osSwitcher +
      notSafariWarn +
      '<div class="ios-walkthrough-wrap">' +
      '  <div class="ios-phone-frame">' + screenMockup + '</div>' +
      '  <div class="ios-step-tabs">' +
      '    <button type="button" class="ios-step-btn ' + (step === 1 ? 'active' : '') + '" onclick="App.setIosGuideStep(1)">1. Paylaş (↑)</button>' +
      '    <button type="button" class="ios-step-btn ' + (step === 2 ? 'active' : '') + '" onclick="App.setIosGuideStep(2)">2. Ana Ekrana Ekle</button>' +
      '    <button type="button" class="ios-step-btn ' + (step === 3 ? 'active' : '') + '" onclick="App.setIosGuideStep(3)">3. Ekle\'ye Bas</button>' +
      '  </div>' +
      '  <div class="ios-step-caption"><strong>Adım ' + step + ' / 3:</strong> ' + stepLabels[step - 1] + '</div>' +
      '</div>'
    );
  }

  return { getBoardMeta, formatBoardWhatsApp, collectCalendarEvents, renderCalendarTab, renderInstallGuideModal, buildNotificationItems, renderBackBar, renderOverview, renderExpenses, renderPaymentMatrix, renderBoard, renderPlansAndPolls, renderDirectory };
})();
