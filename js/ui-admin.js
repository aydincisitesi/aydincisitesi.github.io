window.UiAdmin = (function () {

  function hasPerm(dash, key) {
    if (!dash || !dash.staff) return false;
    const role = dash.staff.rol;
    if (role === 'sahip') return true;
    if (role === 'denetci') return false;
    const perms = dash.staff.yetkiler || {};
    return Boolean(perms[key]);
  }

  function renderFileDropzone(inputName, labelText, idPrefix) {
    const inpId = idPrefix + '-file-inp';
    const prevId = idPrefix + '-file-prev';
    return (
      '<div class="form-group">' +
      '  <label>' + Utils.escapeHtml(labelText) + '</label>' +
      '  <label class="file-dropzone" for="' + inpId + '">' +
      '    <input id="' + inpId + '" name="' + inputName + '" type="file" accept=".pdf,application/pdf,image/jpeg,image/png,image/webp,image/*" class="file-dropzone-input" onchange="App.onFileInputPreview(this, \'' + prevId + '\')">' +
      '    <span class="file-dz-ico">' + Utils.icon('upload', 'ico-sm') + '</span>' +
      '    <div class="file-dz-text"><strong>Dosya Seç (PDF, JPG, JPEG, PNG, WEBP)</strong><span class="muted small-txt">Fotoğraflar otomatik küçültülür · PDF en fazla 4 MB</span></div>' +
      '  </label>' +
      '  <div id="' + prevId + '" class="file-preview-pill hidden"></div>' +
      '</div>'
    );
  }


  // Son aydan önceki ödenmemiş tutar
  function devirNote(dash, d) {
    if (d.muaf) return '';
    const periods = dash.periods || [];
    const last = periods.length ? periods[0].donem : '';
    const sum = periods.reduce(function (s, per) {
      if (!(per.donem < last)) return s;
      const charge = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
      return s + Math.max(0, charge - ((d.donem_odemeleri && d.donem_odemeleri[per.donem]) || 0));
    }, Number(d.devir_kalan != null ? d.devir_kalan : (d.onceki_devir_borc || 0)));
    return sum > 0 ? '<div class="small-txt text-danger">Devreden: ' + Utils.formatTL(sum) + '</div>' : '';
  }

  function computeAdminOverdueSummary(dash) {
    const st = dash.settings || {};
    const defDue = Number(st.SON_ODEME_GUNU || 15);
    const threshold = Math.max(1, Number(st.ICRA_ESIK_AY || 3));
    const todayIso = Utils.todayStr();
    const periods = dash.periods || [];
    const list = [];

    (dash.apartments || []).forEach(function (d) {
      if (d.muaf) return;
      let overdueSum = Number(d.devir_kalan != null ? d.devir_kalan : (d.onceki_devir_borc || 0));
      let overdueMonths = overdueSum > 0 ? 1 : 0;
      periods.forEach(function (per) {
        const dueStr = Utils.buildDueDate(per.donem, per.son_odeme_gunu || defDue);
        if (dueStr && dueStr < todayIso) {
          const expected = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
          const paid = (d.donem_odemeleri && d.donem_odemeleri[per.donem]) || 0;
          const missing = Math.max(0, expected - paid);
          if (missing > 0) {
            overdueSum += missing;
            overdueMonths++;
          }
        }
      });
      // Gecikme zammı ay sayısını artırmaz, gecikmiş tutara eklenir.
      overdueSum += Number(d.ceza_kalan || 0);
      if (overdueSum > 0) {
        list.push({
          daire_no: d.daire_no,
          sakin_adi: d.sakin_adi || 'Boş Daire',
          telefon: d.telefon || '',
          overdueSum: overdueSum,
          overdueMonths: overdueMonths,
          atThreshold: overdueMonths >= threshold
        });
      }
    });

    list.sort(function (a, b) { return b.overdueMonths - a.overdueMonths || b.overdueSum - a.overdueSum; });
    return {
      list: list,
      threshold: threshold,
      totalOverdue: list.reduce(function (s, x) { return s + x.overdueSum; }, 0),
      atThresholdCount: list.filter(function (x) { return x.atThreshold; }).length
    };
  }

  function buildAutoGroupWaMessage(dash, pub, selectedDonem) {
    const st = dash.settings || {};
    const s = (pub && pub.summary) || {};
    const donem = selectedDonem || (pub && pub.activeDonem) || ((dash.periods && dash.periods[0] && dash.periods[0].donem) || Utils.currentMonthKey());
    const perObj = (dash.periods || []).find(function (p) { return p.donem === donem; }) || null;
    const dueDay = (perObj && perObj.son_odeme_gunu) || st.SON_ODEME_GUNU || '15';
    const dueIso = Utils.buildDueDate(donem, dueDay);
    const totalApt = perObj
      ? (Number(perObj.aidat_tutari || 0) + Number(perObj.isinma_tutari || 0) + Number(perObj.demirbas_tutari || 0))
      : 0;
    const nonExempt = (dash.apartments || []).filter(function (d) { return !d.muaf; });
    let paidCount = 0;
    nonExempt.forEach(function (d) {
      const paid = (d.donem_odemeleri && d.donem_odemeleri[donem]) || 0;
      if (totalApt > 0 && paid >= totalApt) paidCount++;
    });

    const tpl = (st.WA_ORTAK_SABLON && String(st.WA_ORTAK_SABLON).trim()) ? st.WA_ORTAK_SABLON : Utils.DEFAULT_WA_GROUP_TEMPLATE;
    const legal = (st.WA_HUKUKI_NOT && String(st.WA_HUKUKI_NOT).trim()) ? st.WA_HUKUKI_NOT : Utils.DEFAULT_WA_LEGAL_NOTE;

    return Utils.renderMessageTemplate(tpl, {
      SITE_ADI: st.SITE_ADI || 'Aydıncı Sitesi',
      DONEM: Utils.formatPeriod(donem),
      TARIH: Utils.formatDateTR(Utils.todayStr()),
      SON_ODEME_TARIHI: Utils.formatDateTR(dueIso),
      KALEMLER: Utils.buildPeriodBreakdownLines(perObj),
      DAIRE_BASI_TOPLAM: Utils.formatTL(totalApt),
      TOPLAM_KASA: Utils.formatTL(s.guncel_kasa || 0),
      ODEYEN_SAYISI: String(paidCount),
      TOPLAM_DAIRE: String(nonExempt.length || 51),
      IBAN: st.IBAN || '',
      HESAP_SAHIBI: st.HESAP_SAHIBI || '',
      BANKA_ADI: st.BANKA_ADI || '',
      SITE_LINK: st.PWA_URL || Utils.getBaseUrl(),
      HUKUKI_NOT: legal
    });
  }

  function buildAutoPersonalWaMessage(dash, aptObj, selectedDonem) {
    const st = dash.settings || {};
    const baseUrl = st.PWA_URL || Utils.getBaseUrl();
    const donem = selectedDonem || ((dash.periods && dash.periods[0] && dash.periods[0].donem) || Utils.currentMonthKey());
    const perObj = (dash.periods || []).find(function (p) { return p.donem === donem; }) || null;
    const dueDay = (perObj && perObj.son_odeme_gunu) || st.SON_ODEME_GUNU || '15';
    const dueIso = Utils.buildDueDate(donem, dueDay);
    const totalApt = perObj
      ? (Number(perObj.aidat_tutari || 0) + Number(perObj.isinma_tutari || 0) + Number(perObj.demirbas_tutari || 0))
      : 0;

    const ov = computeAdminOverdueSummary(dash);
    const ovRec = ov.list.find(function (x) { return Number(x.daire_no) === Number(aptObj.daire_no); });
    const magicLink = baseUrl.replace(/\/$/, '') + '?t=' + encodeURIComponent(aptObj.token || '');

    const tpl = (st.WA_KISISEL_SABLON && String(st.WA_KISISEL_SABLON).trim()) ? st.WA_KISISEL_SABLON : Utils.DEFAULT_WA_PERSONAL_TEMPLATE;
    const legal = (st.WA_HUKUKI_NOT && String(st.WA_HUKUKI_NOT).trim()) ? st.WA_HUKUKI_NOT : Utils.DEFAULT_WA_LEGAL_NOTE;

    return Utils.renderMessageTemplate(tpl, {
      SITE_ADI: st.SITE_ADI || 'Aydıncı Sitesi',
      SAKIN_ADI: aptObj.sakin_adi || ('Daire ' + aptObj.daire_no),
      DAIRE_NO: String(aptObj.daire_no),
      DONEM: Utils.formatPeriod(donem),
      TARIH: Utils.formatDateTR(Utils.todayStr()),
      SON_ODEME_TARIHI: Utils.formatDateTR(dueIso),
      KALEMLER: Utils.buildPeriodBreakdownLines(perObj),
      DAIRE_BASI_TOPLAM: Utils.formatTL(totalApt),
      KALAN_BORC: Utils.formatTL(aptObj.kalan_borc || 0),
      GECIKEN_BORC: Utils.formatTL(ovRec ? ovRec.overdueSum : 0),
      GECIKEN_DONEM_SAYISI: String(ovRec ? ovRec.overdueMonths : 0),
      IBAN: st.IBAN || '',
      HESAP_SAHIBI: st.HESAP_SAHIBI || '',
      BANKA_ADI: st.BANKA_ADI || '',
      KISISEL_LINK: magicLink,
      PIN: String(aptObj.pin || ''),
      HUKUKI_NOT: legal
    });
  }


  function renderStaffLogin() {
    return (
      UiPublic.renderBackBar('Yönetim, Denetçi & Görevli Girişi', 'Bu bölüm sadece bina yöneticisi, görevli, denetçi ve sistem sahibi içindir. Sakinlerin girmesine gerek yoktur.') +
      '<div class="auth-wrap">' +
      '  <div class="card auth-card">' +
      '    <h2>Yönetim / Denetçi / Görevli Girişi</h2>' +
      '    <p class="muted" style="margin:6px 0 18px;">Yetkili PIN kodunuzu girin veya size verilen kişisel yetkili linki kullanın.</p>' +
      '    <form onsubmit="App.handleStaffLogin(event)">' +
      '      <div class="form-group"><label>Yetkili PIN Kodu</label><input id="staff-pin" type="password" inputmode="numeric" class="input-text" placeholder="4 haneli yetkili PIN" required></div>' +
      '      <button type="submit" class="btn btn-primary btn-block">Yetkili Paneline Gir</button>' +
      '    </form>' +
      (Api.isDemo() ? (
        '<div class="demo-hint"><strong>Demo Yetkili PIN Kodları:</strong><br>' +
        'Sistem Sahibi (Siz): <code>1111</code> · Yönetici: <code>2222</code> · Denetçi: <code>4444</code> · Görevli: <code>5555</code></div>'
      ) : '') +
      '  </div>' +
      '</div>'
    );
  }

  function renderComplaintsManager(complaints) {
    if (!complaints || !complaints.length) return '<div class="card"><p class="muted">Açık veya geçmiş arıza/şikayet bulunmuyor.</p></div>';
    return complaints.map(function (c) {
      const cls = c.durum === 'cozuldu' ? 'badge-success' : c.durum === 'inceleniyor' ? 'badge-warning' : 'badge-danger';
      return (
        '<div class="card">' +
        '  <div class="card-header"><h3>Daire ' + c.daire_no + ' — ' + Utils.escapeHtml(c.baslik) + '</h3><span class="badge ' + cls + '">' + Utils.escapeHtml(c.durum.toUpperCase()) + '</span></div>' +
        '  <p style="margin-bottom:8px;">' + Utils.escapeHtml(c.aciklama) + '</p>' +
        '  <div class="muted small-txt" style="margin-bottom:10px;">' + Utils.escapeHtml(c.kategori) + ' · ' + Utils.escapeHtml(c.olusturma_tarihi) +
        (c.foto_url ? ' · <button class="btn-link" onclick="Utils.openImageModal(\'' + Utils.escapeHtml(c.foto_url) + '\', \'Arıza Fotoğrafı\')">Fotoğrafı Gör</button>' : '') + '</div>' +
        '  <form class="inline-form" onsubmit="App.handleUpdateComplaint(event, \'' + Utils.escapeHtml(c.id) + '\')">' +
        '    <select name="durum" class="input-select" style="max-width:150px;">' +
        '      <option value="acik"' + (c.durum === 'acik' ? ' selected' : '') + '>Açık</option>' +
        '      <option value="inceleniyor"' + (c.durum === 'inceleniyor' ? ' selected' : '') + '>İnceleniyor</option>' +
        '      <option value="cozuldu"' + (c.durum === 'cozuldu' ? ' selected' : '') + '>Çözüldü</option>' +
        '    </select>' +
        '    <input name="yanit" type="text" class="input-text" placeholder="Sakin için yanıt/not..." value="' + Utils.escapeHtml(c.yanit || '') + '">' +
        '    <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>' +
        '  </form>' +
        '</div>'
      );
    }).join('');
  }

  function renderAdminDashboard(dash, pub) {
    if (!dash || !dash.staff) return renderStaffLogin();
    const role = dash.staff.rol;
    const isOwner = role === 'sahip';
    const isAuditor = role === 'denetci';
    const roleLabels = { sahip: 'Sistem Sahibi', yonetici: 'Bina Yöneticisi', denetci: 'Denetçi (Salt Okunur)', gorevli: 'Bina Görevlisi' };

    const openComplaints = (dash.complaints || []).filter(function (c) { return c.durum !== 'cozuldu'; }).length;
    const pendingPays = (dash.payments || []).filter(function (o) { return o.durum === 'onay_bekliyor'; }).length;
    const ov = computeAdminOverdueSummary(dash);

    // Görevli yalnızca arıza yetkisine sahipse doğrudan sade görevli ekranı açılır
    const enabledKeys = (Utils.STAFF_PERMS || []).filter(function (pm) { return hasPerm(dash, pm.key); }).map(function (pm) { return pm.key; });
    if (role === 'gorevli' && enabledKeys.length && enabledKeys.every(function (k) { return k === 'ariza_takip' || k === 'borc_hatirlat'; })) {
      return (
        UiPublic.renderBackBar('Görevli Paneli', 'Borç hatırlatma gönderebilir ve arıza bildirimlerini takip edebilirsiniz. Yalnızca size açılan bölümler görünür.') +
        '<div class="toolbar-row">' +
        '  <div class="muted small-txt">Görevli: <strong>' + Utils.escapeHtml(dash.staff.ad_soyad) + '</strong> · Açık Arıza: <strong>' + openComplaints + '</strong></div>' +
        '  <button class="btn btn-outline btn-sm" onclick="App.logoutStaff()">Çıkış Yap</button>' +
        '</div>' +
        (enabledKeys.indexOf('borc_hatirlat') !== -1 ? '<h3 class="group-heading">Borç Hatırlatma</h3>' + Gonder.render() : '') +
        (enabledKeys.indexOf('ariza_takip') !== -1 ? '<h3 class="group-heading">Arıza Bildirimleri</h3>' + renderComplaintsManager(dash.complaints) : '')
      );
    }

    const sections = [];
    if (role !== 'denetci' && (hasPerm(dash, 'borc_hatirlat') || hasPerm(dash, 'telefon_daire'))) {
      sections.push({
        id: 'gonder', group: 'sik', icon: 'chat',
        title: 'Borç Hatırlat & Şifre Gönder',
        desc: 'Borçlular otomatik seçilir; kişiye özel WhatsApp mesajı. Sakin değiştirme ve daire QR kartları.',
        badge: ov.list.length ? ov.list.length + ' Geciken Daire' : 'Gecikme Yok',
        badgeCls: ov.list.length ? 'badge-danger' : 'badge-success'
      });
    }
    if (hasPerm(dash, 'odeme_isle')) {
      sections.push({
        id: 'tahsilat', group: 'sik', icon: 'check',
        title: 'Ödeme İşle & Onay',
        desc: 'Sakin ödemelerini onaylayın, havale veya elden ödeme girin.',
        badge: pendingPays > 0 ? (pendingPays + ' Onay Bekliyor') : (ov.list.length > 0 ? (ov.list.length + ' Geciken Daire') : 'Güncel'),
        badgeCls: pendingPays > 0 ? 'badge-warning' : (ov.list.length > 0 ? 'badge-danger' : 'badge-success')
      });
    }
    if (hasPerm(dash, 'tahakkuk_fatura')) {
      sections.push({
        id: 'giderler', group: 'sik', icon: 'bill',
        title: 'Bina Giderleri, Aidat & Ekstre',
        desc: 'Fatura ve gider kaydedin, aidatı dairelere borç yazın, ay sonu banka ekstresini girin.',
        badge: (dash.expenses || []).length + ' Fatura Kaydı',
        badgeCls: 'badge-navy'
      });
    }
    if (hasPerm(dash, 'wp_yazdir')) {
      sections.push({
        id: 'duyuru_cikti', group: 'sik', icon: 'chat',
        title: 'Bina WhatsApp Grubu & A4 Çıktı',
        desc: 'Tarih/tutar otomatik güncellenen ortak grup mesajı, sıralı kişisel hatırlatma kuyruğu ve A4/QR kartlar.',
        badge: 'Ortak Grup + Sıralı WA',
        badgeCls: 'badge-accent'
      });
    }
    if (isAuditor || hasPerm(dash, 'ariza_takip')) {
      sections.push({
        id: 'arizalar', group: 'sik', icon: 'plan',
        title: 'Arıza & Şikayet Takibi',
        desc: 'Sakinlerden gelen arıza bildirimlerini inceleyin, yanıt yazın ve çözüldü olarak işaretleyin.',
        badge: openComplaints > 0 ? (openComplaints + ' Açık Arıza') : 'Açık Arıza Yok',
        badgeCls: openComplaints > 0 ? 'badge-warning' : 'badge-success'
      });
    }

    if (isAuditor || hasPerm(dash, 'telefon_daire')) {
      const savedPhones = (dash.apartments || []).filter(function (d) { return Boolean(String(d.telefon || '').trim()); }).length;
      sections.push({
        id: 'daireler', group: 'diger', icon: 'users',
        title: isAuditor ? '52 Daire Ödeme Defteri' : '52 Daire, Telefon Rehberi & Linkler',
        desc: isAuditor ? 'Tüm dairelerin ay ay ödeme ve bakiye durumunu salt okunur inceleyin.' : 'Enter ile hızlı telefon rehberi, borç takibi ve tek tıkla kişisel WhatsApp giriş linkleri.',
        badge: isAuditor ? 'Salt Okunur' : (savedPhones + ' / ' + (dash.apartments || []).length + ' Tel Kayıtlı'),
        badgeCls: 'badge-neutral'
      });
    }
    if (hasPerm(dash, 'pano_duyuru')) {
      sections.push({
        id: 'pano_yonet', group: 'diger', icon: 'star',
        title: 'Duyuru, Teşekkür & Taziye Panosu',
        desc: 'Gönüllü emek teşekkürleri, bina duyuruları, taziye, düğün ve geçmiş olsun paylaşımları.',
        badge: (dash.announcements || []).length + ' İlan',
        badgeCls: 'badge-neutral'
      });
    }
    if (hasPerm(dash, 'plan_anket')) {
      sections.push({
        id: 'planlar', group: 'diger', icon: 'bill',
        title: 'Planlanan İşler, Anket & Karar Defteri',
        desc: 'Tamirat teklifleri, bina oylamaları ve karar defteri PDF/fotoğraf arşivi.',
        badge: (dash.plannedWorks || []).length + ' Plan · ' + (dash.polls || []).length + ' Anket',
        badgeCls: 'badge-neutral'
      });
    }
    if (isOwner) {
      sections.push({
        id: 'yetki_ayar', group: 'diger', icon: 'sliders',
        title: 'Yetki Switch Yönetimi & Bina Ayarları',
        desc: 'Yönetici, görevli ve denetçi için 10 yetki switch\'ini açıp kapatın; IBAN ve gizlilik ayarlarını düzenleyin.',
        badge: (dash.staffList || []).length + ' Yetkili',
        badgeCls: 'badge-accent'
      });
    } else if (hasPerm(dash, 'kurulum_tema')) {
      sections.push({
        id: 'yetki_ayar', group: 'diger', icon: 'settings',
        title: 'Bina Ayarları & Gizlilik',
        desc: 'IBAN, açılış kasası, telefon rehberi ve ortak QR gizlilik ayarlarını düzenleyin.',
        badge: 'Ayarlar',
        badgeCls: 'badge-neutral'
      });
    }
    if (hasPerm(dash, 'kurulum_tema')) {
      sections.push({
        id: 'gorunum_bildirim', group: 'diger', icon: 'palette',
        title: 'Tema, Logo, Aidat & Bildirim Ayarları',
        desc: 'Tema ve logo, telefon bildirimlerinin ne zaman gideceği, otomatik aidat ve KMK m.20 icra eşiği ayarları.',
        badge: 'Görünüm & Aidat',
        badgeCls: 'badge-neutral'
      });
    }
    if (isOwner || isAuditor || hasPerm(dash, 'kurulum_tema')) {
      const pwaCnt = (dash.usageLogs || []).filter(function (x) { return Boolean(x.pwa_kurulu); }).length;
      sections.push({
        id: 'denetim', group: 'diger', icon: 'shield',
        title: isAuditor ? 'Kayıt Geçmişi & Mali Yedek' : 'Kurulum Logu, Kayıtlar & Yedek',
        desc: isAuditor ? 'Değişiklik günlüğünü inceleyin ve mali arşivi indirin.' : 'Hangi sakinlerin uygulamayı kurduğunu görün, denetim günlüğünü inceleyin ve tam yedek alın.',
        badge: isAuditor ? 'Denetim' : (pwaCnt + ' Kurulu Cihaz'),
        badgeCls: 'badge-neutral'
      });
    }

    const validIds = sections.map(function (s) { return s.id; });
    const subTab = (App.state.adminSubTab && validIds.indexOf(App.state.adminSubTab) !== -1) ? App.state.adminSubTab : 'menu';

    const shareStrip = App.state.lastShareMessage ? (
      '<div class="iban-bar-card" style="margin-bottom:16px;">' +
      '  <div><strong>Kayıt Tamamlandı — Bina WhatsApp Grubunda Paylaşın</strong><div class="muted small-txt">' + Utils.escapeHtml(App.state.lastShareMessage.slice(0, 120)) + '...</div></div>' +
      '  <div class="btn-group">' +
      '    <button class="btn btn-primary btn-sm" onclick="App.copyLastShareMessage()">Mesajı Kopyala</button>' +
      '    <a class="btn btn-accent btn-sm" target="_blank" rel="noopener" href="' + Utils.escapeHtml(Utils.buildWhatsAppUrl('', App.state.lastShareMessage)) + '">WhatsApp\'ta Aç</a>' +
      '    <button class="btn btn-outline btn-sm" onclick="App.clearLastShareMessage()">Kapat</button>' +
      '  </div>' +
      '</div>'
    ) : '';

    if (subTab === 'menu') {
      const freqCards = sections.filter(function (s) { return s.group === 'sik'; });
      const otherCards = sections.filter(function (s) { return s.group === 'diger'; });

      function renderCardsGrid(list, isFeaturedGroup) {
        return '<div class="action-grid">' + list.map(function (sec) {
          return (
            '<button class="action-tile' + (isFeaturedGroup ? ' tile-featured' : '') + '" onclick="App.setAdminSubTab(\'' + sec.id + '\')">' +
            '  <div class="tile-icon' + (isFeaturedGroup ? ' icon-featured' : '') + '">' + Utils.icon(sec.icon) + '</div>' +
            '  <div class="tile-body">' +
            '    <div class="tile-title">' + Utils.escapeHtml(sec.title) + '</div>' +
            '    <div class="tile-desc">' + Utils.escapeHtml(sec.desc) + '</div>' +
            '    <div style="margin-top:7px;"><span class="badge ' + sec.badgeCls + '">' + Utils.escapeHtml(sec.badge) + '</span></div>' +
            '  </div>' +
            '  <span class="tile-arrow">' + Utils.icon('arrow', 'ico-sm') + '</span>' +
            '</button>'
          );
        }).join('') + '</div>';
      }

      return (
        UiPublic.renderBackBar((roleLabels[role] || role) + ' Paneli', dash.staff.ad_soyad + (dash.staff.bitis_tarihi ? ' · Yetki Bitiş: ' + dash.staff.bitis_tarihi : '') + ' · Yapmak istediğiniz işlemi seçin.') +
        '<div class="toolbar-row" style="margin-top:-6px;">' +
        '  <div class="muted small-txt">Yalnızca yetkiniz açık olan bölümler gösterilir.</div>' +
        '  <div class="btn-group"><button class="btn btn-outline btn-sm" onclick="App.refreshAdmin()">Yenile</button><button class="btn btn-outline btn-sm" onclick="App.logoutStaff()">Çıkış</button></div>' +
        '</div>' +
        shareStrip +
        (window.Bildirim ? Bildirim.adminKutu(dash) : '') +
        Bugun.render(dash) +
        (freqCards.length ? '<h3 class="group-heading" style="margin-top:8px;">Sık Kullanılan İşlemler</h3>' + renderCardsGrid(freqCards, true) : '') +
        (otherCards.length ? '<h3 class="group-heading">Diğer Yönetim Araçları</h3>' + renderCardsGrid(otherCards, false) : '') +
        (!sections.length ? '<div class="card"><p class="muted">Hesabınız için aktif bir yönetim modülü atanmamış. Sistem sahibi ile iletişime geçiniz.</p></div>' : '')
      );
    }

    const curSec = sections.find(function (s) { return s.id === subTab; }) || { title: 'Yönetim', desc: '' };
    let bodyHtml = '';
    if (subTab === 'gonder') bodyHtml = Gonder.render();
    else if (subTab === 'tahsilat') bodyHtml = renderPaymentsAndAccrual(dash);
    else if (subTab === 'daireler') bodyHtml = renderApartmentsTab(dash, role);
    else if (subTab === 'giderler') bodyHtml = renderExpensesAdminTab(dash);
    else if (subTab === 'pano_yonet') bodyHtml = renderBoardAdminTab(dash);
    else if (subTab === 'planlar') bodyHtml = renderPlansPollsDocsAdmin(dash);
    else if (subTab === 'arizalar') bodyHtml = renderComplaintsManager(dash.complaints, isAuditor);
    else if (subTab === 'duyuru_cikti') bodyHtml = renderWhatsAppAndPrintTab(dash, pub);
    else if (subTab === 'gorunum_bildirim') bodyHtml = renderThemeAndNotificationsTab(dash);
    else if (subTab === 'yetki_ayar') bodyHtml = renderOwnerSettingsAndStaffTab(dash, role);
    else if (subTab === 'denetim') bodyHtml = renderAuditAndBackupTab(dash, role);

    return (
      '<header class="subpage-head">' +
      '  <div class="toolbar-row" style="margin-bottom:10px;">' +
      '    <button class="btn-back" style="margin-bottom:0;" onclick="App.setAdminSubTab(\'menu\')">' + Utils.icon('back', 'ico-sm') + '<span>Yönetim Menüsüne Dön</span></button>' +
      '    <div class="btn-group"><button class="btn btn-outline btn-sm" onclick="App.refreshAdmin()">Yenile</button><button class="btn btn-outline btn-sm" onclick="App.logoutStaff()">Çıkış</button></div>' +
      '  </div>' +
      '  <div class="subpage-heading">' +
      '    <h2 class="page-title">' + Utils.escapeHtml(curSec.title) + '</h2>' +
      '    <p class="page-subtitle">' + Utils.escapeHtml(curSec.desc) + '</p>' +
      '  </div>' +
      '</header>' +
      shareStrip +
      bodyHtml
    );
  }

  function renderPaymentsAndAccrual(dash) {
    const pending = (dash.payments || []).filter(function (o) { return o.durum === 'onay_bekliyor'; });
    const periodOpts = (dash.periods || []).map(function (p) {
      return '<option value="' + Utils.escapeHtml(p.donem) + '">' + Utils.formatPeriod(p.donem) + '</option>';
    }).join('') || ('<option value="' + Utils.currentMonthKey() + '">' + Utils.formatPeriod(Utils.currentMonthKey()) + '</option>');

    const aptOpts = (dash.apartments || []).filter(function (d) { return !d.muaf; }).map(function (d) {
      return '<option value="' + d.daire_no + '">Daire ' + d.daire_no + ' - ' + Utils.escapeHtml(d.sakin_adi || 'Boş') + (d.kalan_borc > 0 ? ' (Kalan: ' + Utils.formatTL(d.kalan_borc) + ')' : '') + '</option>';
    }).join('');

    const pendingHtml = pending.map(function (o) {
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">Daire ' + o.daire_no + ' — ' + Utils.formatTL(o.tutar) + ' <span class="badge badge-warning">Onay Bekliyor</span></div>' +
        '    <div class="list-item-meta">' + Utils.formatPeriod(o.donem) + ' · ' + Utils.escapeHtml(o.tur) + ' · ' + Utils.escapeHtml(o.odeme_tarihi) + (o.aciklama ? ' · ' + Utils.escapeHtml(o.aciklama) : '') + '</div>' +
        '  </div>' +
        '  <div class="btn-group">' +
        (o.dekont_url ? '<button class="btn btn-outline btn-sm" onclick="App.openDekont(\'' + Utils.escapeJsAttr(o.id) + '\', true, \'Daire ' + Number(o.daire_no) + ' Dekontu\')">Dekont</button>' : '') +
        '    <button class="btn btn-primary btn-sm" onclick="App.handlePaymentStatus(\'' + Utils.escapeHtml(o.id) + '\', \'onaylandi\')">Onayla</button>' +
        '    <button class="btn btn-danger btn-sm" onclick="App.handlePaymentStatus(\'' + Utils.escapeHtml(o.id) + '\', \'reddedildi\')">Reddet</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    const ov = computeAdminOverdueSummary(dash);
    const overduePanelHtml =
      '<div class="card">' +
      '  <div class="card-header">' +
      '    <div><h3>Günü Geçen & Eksik Ödemeler · Hatırlatma Merkezi</h3>' +
      '    <p class="muted small-txt">Toplam <strong>' + ov.list.length + ' dairede</strong> günü geçen <strong>' + Utils.formatTL(ov.totalOverdue) + '</strong> eksik ödeme var' +
      (ov.atThresholdCount > 0 ? ' · <strong class="text-danger">' + ov.atThresholdCount + ' daire yasal takip eşiğinde (' + ov.threshold + '+ dönem)</strong>' : '') + '</p></div>' +
      '    <div class="btn-group">' +
      '      <button class="btn btn-accent btn-sm" onclick="App.shareGeneralReminder()">WhatsApp Grubuna Genel Hatırlatma</button>' +
      (Gonder.canSend() && Gonder.pushReady() ? '      <button class="btn btn-warning btn-sm" onclick="Gonder.pushAll()">Tüm Borçlulara Uygulama Bildirimi</button>' : '') +
      '    </div>' +
      '  </div>' +
      (ov.list.length ? (
        '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin</th><th class="text-center">Geciken Dönem</th><th class="text-right">Eksik Tutar</th><th class="text-right">Hızlı Hatırlatma</th></tr></thead><tbody>' +
        ov.list.slice(0, 12).map(function (x) {
          return (
            '<tr>' +
            '  <td><strong>Daire ' + x.daire_no + '</strong></td>' +
            '  <td>' + Utils.escapeHtml(x.sakin_adi) + '</td>' +
            '  <td class="text-center">' + (x.atThreshold ? '<span class="badge badge-danger">' + x.overdueMonths + ' Dönem · İcra Eşiği</span>' : '<span class="badge badge-warning">' + (x.overdueMonths ? x.overdueMonths + ' Dönem' : 'Gecikme Zammı') + '</span>') + '</td>' +
            '  <td class="text-right"><strong class="text-danger">' + Utils.formatTL(x.overdueSum) + '</strong></td>' +
            '  <td class="text-right"><div class="btn-group-wrap" style="justify-content:flex-end;">' +
            (x.telefon ? '<a class="btn btn-outline btn-xs" href="' + Utils.escapeHtml(Utils.telHref(x.telefon)) + '">Ara</a>' : '') +
            (Gonder.canSend() ? '<button class="btn btn-outline btn-xs" onclick="Gonder.sendDebt(' + x.daire_no + ')">WA Mesaj</button>' : '') +
            '  </div></td>' +
            '</tr>'
          );
        }).join('') +
        '  </tbody></table></div>'
      ) : '<p class="muted small-txt">Günü geçmiş eksik ödeme bulunmuyor.</p>') +
      '</div>';

    return (
      overduePanelHtml +
      (pending.length ? '<div class="card list-card"><div class="card-header"><h3>Onay Bekleyen Sakin Ödeme Bildirimleri (' + pending.length + ')</h3></div>' + pendingHtml + '</div>' : '') +
      '  <div class="card">' +
      '    <h3>Yeni Ödeme İşle (Havale / Elden)</h3>' +
      '    <p class="muted small-txt" style="margin-bottom:12px;">Ödemeler en eski borçtan başlayarak düşülür; fazla ödeme sonraki aylara sayılır.</p>' +
      '    <form onsubmit="App.handleAdminRecordPayment(event)">' +
      '      <div class="form-group"><label>Daire</label><select name="daire_no" class="input-select" required>' + aptOpts + '</select></div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Dönem</label><select name="donem" class="input-select">' + periodOpts + '</select></div>' +
      '        <div class="form-group"><label>Tutar (TL)</label><input name="tutar" type="text" inputmode="decimal" data-money class="input-text" required></div>' +
      '      </div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Kalem</label><select name="tur" class="input-select"><option>Aidat + Isınma</option><option>Aidat</option><option>Isınma</option><option>Demirbaş / Ek Gider</option><option>Devreden Borç</option></select></div>' +
      '        <div class="form-group"><label>Yöntem</label><select name="yontem" class="input-select"><option>Havale/EFT</option><option>Elden Makbuz</option></select></div>' +
      '      </div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Paranın Ödendiği Gün</label><input name="odeme_tarihi" type="date" class="input-text" value="' + Utils.todayStr() + '"></div>' +
      '        <div class="form-group"><label>Açıklama</label><input name="aciklama" type="text" class="input-text" placeholder="Banka ref / not"></div>' +
      '      </div>' +
      renderFileDropzone('foto', 'Makbuz / Dekont Belgesi (PDF, JPG, PNG — Opsiyonel)', 'pay-adm') +
      '      <button type="submit" class="btn btn-primary btn-block">Ödemeyi Onaylı Kaydet</button>' +
      '    </form>' +
      '  </div>' +

      '<div class="card table-card">' +
      '  <div class="card-header"><div><h3>Son İşlenen Ödemeler (Son 20 Kayıt)</h3><p class="muted small-txt">Hatalı girilen bir ödeme varsa yanındaki Sil tuşuyla kaldırabilirsiniz (işlem günlüğüne kaydedilir).</p></div></div>' +
      '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Tarih</th><th>Daire</th><th>Dönem / Tür</th><th class="text-right">Tutar</th><th>Durum</th><th class="text-right">İşlem</th></tr></thead><tbody>' +
      ((dash.payments || []).slice(0, 20).map(function (o) {
        const bCls = o.durum === 'onaylandi' ? 'badge-success' : (o.durum === 'reddedildi' ? 'badge-danger' : 'badge-warning');
        const bLbl = o.durum === 'onaylandi' ? 'Onaylı' : (o.durum === 'reddedildi' ? 'Reddedildi' : 'Bekliyor');
        return (
          '<tr>' +
          '  <td class="small-txt">' + Utils.escapeHtml(o.odeme_tarihi || '') + '</td>' +
          '  <td><strong>Daire ' + o.daire_no + '</strong></td>' +
          '  <td>' + Utils.escapeHtml(o.donem) + '<div class="muted small-txt">' + Utils.escapeHtml(o.tur || '') + ' · ' + Utils.escapeHtml(o.yontem || '') + '</div></td>' +
          '  <td class="text-right"><strong>' + Utils.formatTL(o.tutar) + '</strong></td>' +
          '  <td><span class="badge ' + bCls + '">' + bLbl + '</span></td>' +
          '  <td class="text-right">' + (o.dekont_url ? '<button class="btn btn-outline btn-xs" onclick="App.openDekont(\'' + Utils.escapeJsAttr(o.id) + '\', true)">Belge</button> ' : '') + (hasPerm(dash, 'odeme_sil') ? '<button class="btn btn-danger btn-xs" onclick="App.handleDeletePayment(\'' + Utils.escapeJsAttr(o.id) + '\')">Sil</button>' : '<span class="muted small-txt">Yetki Kapalı</span>') + '</td>' +
          '</tr>'
        );
      }).join('') || '<tr><td colspan="6" class="text-center muted">Henüz ödeme kaydı yok.</td></tr>') +
      '  </tbody></table></div>' +
      '</div>'
    );
  }

  function renderApartmentsTab(dash, role) {
    const baseUrl = Utils.getBaseUrl();
    const isReadOnly = role === 'denetci';
    const periods = (dash.periods || []).slice(0, 4);
    const viewMode = (!isReadOnly && App.state.aptViewMode === 'telefonlar') ? 'telefonlar' : 'defter';
    const searchQ = (App.state.aptSearch || '').toLowerCase().trim();
    const onlyMissingPhone = Boolean(App.state.aptMissingPhoneOnly);

    const allApts = dash.apartments || [];
    const savedPhoneCount = allApts.filter(function (d) { return Boolean(String(d.telefon || '').trim()); }).length;

    const filtered = allApts.filter(function (d) {
      if (onlyMissingPhone && String(d.telefon || '').trim() !== '') return false;
      if (searchQ) {
        const hay = ('daire ' + d.daire_no + ' ' + d.kat + ' ' + (d.sakin_adi || '') + ' ' + (d.ev_sahibi_adi || '') + ' ' + (d.telefon || '') + ' ' + (d.ev_sahibi_tel || '')).toLowerCase();
        if (!hay.includes(searchQ)) return false;
      }
      return true;
    });

    const headerToolbar =
      '<div class="toolbar-strip">' +
      '  <div class="btn-group">' +
      '    <button class="btn ' + (viewMode === 'defter' ? 'btn-primary' : 'btn-outline') + ' btn-sm" onclick="App.setAptViewMode(\'defter\')">Ödeme Defteri & Linkler</button>' +
      (!isReadOnly ? '<button class="btn ' + (viewMode === 'telefonlar' ? 'btn-primary' : 'btn-outline') + ' btn-sm" onclick="App.setAptViewMode(\'telefonlar\')">Telefon Rehberi & Toplu Kayıt (' + savedPhoneCount + '/' + allApts.length + ')</button>' : '') +
      '  </div>' +
      '  <div class="btn-group" style="align-items:center;">' +
      '    <input type="search" class="input-text" style="width:220px;" placeholder="Daire, isim veya telefon ara..." value="' + Utils.escapeHtml(App.state.aptSearch || '') + '" oninput="App.setAptSearch(this.value)">' +
      (!isReadOnly ? '<button class="btn ' + (onlyMissingPhone ? 'btn-accent' : 'btn-outline') + ' btn-sm" onclick="App.toggleAptMissingPhone()">' + (onlyMissingPhone ? 'Tümü' : 'Telefonu Eksikler (' + (allApts.length - savedPhoneCount) + ')') + '</button>' : '') +
      (!isReadOnly ? '<button class="btn btn-outline btn-sm" onclick="App.exportPhonesCsv()">Rehber CSV</button>' : '') +
      '  </div>' +
      '</div>';

    // MODE 2: HIZLI TELEFON REHBERİ (TOPLU KAYIT)
    if (viewMode === 'telefonlar' && !isReadOnly) {
      const phoneRows = filtered.map(function (d) {
        const fmtTel = Utils.formatPhone(d.telefon);
        const fmtOwnerTel = Utils.formatPhone(d.ev_sahibi_tel);
        return (
          '<tr>' +
          '  <td><strong>Daire ' + d.daire_no + '</strong><div class="muted small-txt">' + Utils.escapeHtml(d.kat) + '</div></td>' +
          '  <td><strong>' + Utils.escapeHtml(d.sakin_adi || '(Boş Daire)') + '</strong>' +
          (d.ev_sahibi_adi ? '<div class="muted small-txt">Ev Sahibi: ' + Utils.escapeHtml(d.ev_sahibi_adi) + '</div>' : '') + '</td>' +
          '  <td><input type="tel" class="input-text input-tel-cell" data-daire="' + d.daire_no + '" data-field="telefon" maxlength="16" onkeydown="App.handlePhoneEnterKey(event, this)" placeholder="05XX XXX XX XX" value="' + Utils.escapeHtml(fmtTel) + '"></td>' +
          '  <td><input type="tel" class="input-text input-tel-cell" data-daire="' + d.daire_no + '" data-field="ev_sahibi_tel" maxlength="16" onkeydown="App.handlePhoneEnterKey(event, this)" placeholder="Kiracı varsa ev sahibi tel" value="' + Utils.escapeHtml(fmtOwnerTel) + '"></td>' +
          '  <td class="text-right"><div class="btn-group-wrap" style="justify-content:flex-end;">' +
          (fmtTel ? '<a class="btn btn-outline btn-xs" href="' + Utils.escapeHtml(Utils.telHref(d.telefon)) + '">Ara</a>' : '') +
          (fmtTel && Gonder.canSend() ? '<a class="btn btn-outline btn-xs" target="_blank" rel="noopener" href="' + Utils.escapeHtml(Utils.buildWhatsAppUrl(d.telefon, 'Merhaba ' + (d.sakin_adi || '') + ', Aydıncı Sitesi yönetimi adına ulaşıyorum.')) + '">WA</a>' : '') +
          '    <button type="button" class="btn btn-outline btn-xs" onclick="App.openEditApartmentModal(' + d.daire_no + ')">Detay</button>' +
          '  </div></td>' +
          '</tr>'
        );
      }).join('');

      return (
        headerToolbar +
        '<form onsubmit="App.handleBulkSavePhones(event)">' +
        '  <div class="card table-card">' +
        '    <div class="card-header">' +
        '      <div><h3>Sakin & Ev Sahibi Telefon Rehberi (Yalnızca Yönetim Görür)</h3><p class="muted small-txt">Hızlı giriş: Numarayı yazıp <strong>Enter</strong> tuşuna basınca otomatik alt daireye geçer (Shift+Enter yukarı çıkar); bitince <strong>Tüm Telefonları Kaydet</strong> düğmesine basın. KVKK gereği telefon numaraları sakinlere ve ortak ekrana kesinlikle gösterilmez.</p></div>' +
        '      <button type="submit" class="btn btn-primary btn-sm">Tüm Telefonları Kaydet</button>' +
        '    </div>' +
        '    <div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin / Ev Sahibi</th><th>Sakin Telefonu</th><th>Ev Sahibi Telefonu (Opsiyonel)</th><th class="text-right">Hızlı İletişim</th></tr></thead><tbody>' +
        (phoneRows || '<tr><td colspan="5" class="text-center muted">Filtreye uygun daire bulunamadı.</td></tr>') +
        '    </tbody></table></div>' +
        '    <div style="padding:14px 20px;border-top:1px solid var(--border);display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px;">' +
        '      <span class="muted small-txt">Kayıtlı telefon: <strong>' + savedPhoneCount + ' / ' + allApts.length + '</strong> daire</span>' +
        '      <button type="submit" class="btn btn-primary">Tüm Telefonları Kaydet</button>' +
        '    </div>' +
        '  </div>' +
        '</form>'
      );
    }

    // MODE 1: ÖDEME DEFTERİ & LİNKLER (ARTIK TELEFON SÜTUNU İLE)
    const rows = filtered.map(function (d) {
      // Sakine gönderilen bağlantı yükleme sayfasıdır.
      const indirUrl = baseUrl.replace(/\/$/, '') + '/indir.html?t=';
      const magicLink = indirUrl + encodeURIComponent(d.token || '');
      const ownerLink = indirUrl + encodeURIComponent(d.ev_sahibi_token || '');
      const waMsg = 'Merhaba ' + (d.sakin_adi || ('Daire ' + d.daire_no)) + ', Aydıncı Sitesi şeffaf gelir-gider ve aidat takip uygulamanıza aşağıdaki kişisel linkten yükleyebilirsiniz (linke dokunup adımları izleyin):\n' + magicLink + '\n(Yedek PIN kodunuz: ' + d.pin + ')';
      const remindMsg = buildAutoPersonalWaMessage(dash, d);
      const fmtTel = Utils.formatPhone(d.telefon);
      const fmtOwnerTel = Utils.formatPhone(d.ev_sahibi_tel);

      const perCols = periods.map(function (per) {
        if (d.muaf) return '<td class="text-center muted">Muaf</td>';
        const expected = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
        const paid = (d.donem_odemeleri && d.donem_odemeleri[per.donem]) || 0;
        const cls = paid >= expected && expected > 0 ? 'text-success' : paid > 0 ? 'text-warning' : 'text-danger';
        return '<td class="text-right ' + cls + '">' + Utils.formatTL(paid) + '</td>';
      }).join('');

      const phoneCell = isReadOnly ? '' : (
        '  <td class="phone-cell">' +
        (fmtTel
          ? '<a class="phone-link" href="' + Utils.escapeHtml(Utils.telHref(d.telefon)) + '">' + Utils.escapeHtml(fmtTel) + '</a>'
          : '<button class="btn-text-link small-txt" onclick="App.openEditApartmentModal(' + d.daire_no + ')">+ Tel Ekle</button>') +
        (fmtOwnerTel ? '<div class="muted small-txt">Malik: <a class="phone-link" href="' + Utils.escapeHtml(Utils.telHref(d.ev_sahibi_tel)) + '">' + Utils.escapeHtml(fmtOwnerTel) + '</a></div>' : '') +
        '  </td>'
      );

      return (
        '<tr>' +
        '  <td><strong>Daire ' + d.daire_no + '</strong><div class="muted small-txt">' + Utils.escapeHtml(d.kat) + '</div></td>' +
        '  <td>' + Utils.escapeHtml(d.sakin_adi || '(Boş)') +
        (d.ev_sahibi_adi ? '<div class="muted small-txt">Malik: ' + Utils.escapeHtml(d.ev_sahibi_adi) + '</div>' : '') +
        (d.kvkk_onay_tarihi ? '<div class="text-success small-txt">KVKK Onaylı</div>' : '') + '</td>' +
        phoneCell +
        perCols +
        '  <td class="text-right">' + devirNote(dash, d) + (d.ceza_kalan > 0 ? '<div class="small-txt text-danger">Zam: ' + Utils.formatTL(d.ceza_kalan) + '</div>' : '') + (d.kalan_borc > 0 ? '<strong class="text-danger">' + Utils.formatTL(d.kalan_borc) + '</strong>' : '<span class="badge badge-success">Borç Yok</span>') + '</td>' +
        (!isReadOnly ? (
          '  <td><div class="btn-group-wrap">' +
          '    <button class="btn btn-outline btn-xs" onclick="Utils.copyText(\'' + Utils.escapeHtml(magicLink) + '\', \'Daire ' + d.daire_no + ' Giriş Linki\')">Link</button>' +
          (Gonder.canSendCodes() ? '<button class="btn btn-outline btn-xs" onclick="Gonder.sendCode(' + d.daire_no + ')">WA Giriş</button>' : '') +
          (d.kalan_borc > 0 && Gonder.canSend() ? '<button class="btn btn-warning btn-xs" onclick="Gonder.sendDebt(' + d.daire_no + ')">Hatırlat</button>' : '') +
          '    <button class="btn btn-outline btn-xs" onclick="App.openEditApartmentModal(' + d.daire_no + ')">Düzenle</button>' +
          '    <button class="btn btn-outline btn-xs" title="Taşınmada eski QR/Linki iptal eder" onclick="App.handleRegenToken(' + d.daire_no + ')">Kod Yenile</button>' +
          '    <button class="btn btn-outline btn-xs" title="Ev sahibine ayrı erişim linki" onclick="Utils.copyText(\'' + Utils.escapeHtml(ownerLink) + '\', \'Ev Sahibi Linki\')">Malik Linki</button>' +
          '  </div></td>'
        ) : '') +
        '</tr>'
      );
    }).join('');

    return (
      headerToolbar +
      '<div class="card table-card">' +
      '  <div class="card-header"><h3>51+1 Daire Ödeme Defteri, Telefonlar & Giriş Linkleri</h3>' +
      (!isReadOnly ? '<span class="muted small-txt">Kayıtlı telefon: <strong>' + savedPhoneCount + '/' + allApts.length + '</strong> · Numaraları hızlı girmek için üstten <strong>Telefon Rehberi</strong>ne geçin.</span>' : '<span class="badge badge-neutral">Denetçi Salt Okunur</span>') +
      '  </div>' +
      '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin / Malik</th>' + (!isReadOnly ? '<th>Telefon</th>' : '') +
      periods.map(function (per) { return '<th class="text-right">' + Utils.escapeHtml(per.donem) + '</th>'; }).join('') +
      '<th class="text-right">Toplam Kalan</th>' + (!isReadOnly ? '<th>İşlemler</th>' : '') +
      '</tr></thead><tbody>' + (rows || '<tr><td colspan="9" class="text-center muted">Aramanıza uygun daire bulunamadı.</td></tr>') + '</tbody></table></div>' +
      '</div>'
    );
  }

  function renderChargeItems(dash) {
    return (function () {
        const allItems = dash.chargeItems || [];
        const selFilter = App.state.chargePeriodFilter || 'Tümü';
        const periodSet = ['Tümü'].concat((dash.periods || []).map(function (p) { return p.donem; }));
        const shown = allItems.filter(function (ci) { return selFilter === 'Tümü' || ci.donem === selFilter; });
        const sumPerFlat = shown.reduce(function (s, x) { return s + Number(x.daire_basi_tutar || 0); }, 0);
        const rowsHtml = shown.map(function (ci) {
          const isDem = String(ci.gider_tipi || '').toLowerCase().indexOf('demirba') !== -1;
          return (
            '<tr>' +
            '  <td><strong>' + Utils.formatPeriod(ci.donem) + '</strong><div class="muted small-txt">Son gün: Ayın ' + Utils.escapeHtml(ci.son_odeme_gunu || '15') + '\'i</div></td>' +
            '  <td><strong>' + Utils.escapeHtml(ci.kalem_turu) + '</strong> <span class="badge ' + (isDem ? 'badge-accent' : 'badge-neutral') + '">' + (isDem ? 'Demirbaş' : 'İşletme') + '</span>' +
            (ci.aciklama ? '<div class="muted small-txt">' + Utils.escapeHtml(ci.aciklama) + '</div>' : '') + '</td>' +
            '  <td class="text-right">' + Utils.formatTL(ci.toplam_tutar) + '</td>' +
            '  <td class="text-right"><strong>' + Utils.formatTL(ci.daire_basi_tutar) + '</strong><div class="muted small-txt">÷ ' + (ci.bolunen_daire || 51) + ' daire</div></td>' +
            '  <td class="text-right"><button class="btn btn-danger btn-xs" onclick="App.handleDeleteChargeItem(\'' + Utils.escapeJsAttr(ci.id) + '\')">Sil</button></td>' +
            '</tr>'
          );
        }).join('');

        return (
          '<div class="card table-card">' +
          '  <div class="card-header">' +
          '    <div><h3>Dairelere Yazılan Borçlar</h3>' +
          '    <p class="muted small-txt">' + (selFilter !== 'Tümü' ? (Utils.formatPeriod(selFilter) + ' daire başı toplamı: <strong>' + Utils.formatTL(sumPerFlat) + '</strong>') : ('Toplam ' + shown.length + ' kalem tanımlı')) + '</p></div>' +
          '    <select class="input-select" style="width:185px;" onchange="App.setChargePeriodFilter(this.value)">' +
          periodSet.map(function (p) { return '<option value="' + p + '"' + (p === selFilter ? ' selected' : '') + '>' + (p === 'Tümü' ? 'Tüm Dönemler' : Utils.formatPeriod(p)) + '</option>'; }).join('') +
          '    </select>' +
          '  </div>' +
          '  <div class="table-wrap"><table class="data-table"><thead><tr><th>Dönem</th><th>Kalem & Açıklama</th><th class="text-right">Toplam Tutar</th><th class="text-right">Daire Başı (Yukarı)</th><th class="text-right">İşlem</th></tr></thead><tbody>' +
          (rowsHtml || '<tr><td colspan="5" class="text-center muted">Henüz borç yazılmamış.</td></tr>') +
          '  </tbody></table></div>' +
          '</div>'
        );
      })();
  }

  // "Fatura geldi, daha ödenmedi" denen faturalar: ödenince tek düğmeyle gider listesine geçer.
  function renderPendingBills(dash) {
    const list = (dash.chargeItems || []).filter(function (c) { return c.fatura_durumu === 'odenecek'; });
    if (!list.length) return '';
    return '<div class="card"><h3>Ödenecek Faturalar (' + list.length + ')</h3>' +
      '<p class="muted small-txt" style="margin-bottom:10px;">Faturayı ödediğiniz gün <strong>Ödedim</strong> düğmesine basın. Dairelere ikinci kez borç yazılmaz.</p>' +
      list.map(function (c) {
        return '<form class="bekleyen-fatura" onsubmit="App.handlePayBill(event, \'' + Utils.escapeJsAttr(c.id) + '\')">' +
          '<p><strong>' + Utils.escapeHtml(c.kalem_turu) + ' · ' + Utils.formatTL(c.toplam_tutar) + '</strong><br><span class="muted small-txt">' + Utils.formatPeriod(c.donem) + (c.aciklama ? ' · ' + Utils.escapeHtml(c.aciklama) : '') + '</span></p>' +
          '<div class="form-group"><label>Hangi gün ödendi?</label><input name="tarih" type="date" class="input-text" value="' + Utils.todayStr() + '" required></div>' +
          renderFileDropzone('foto', 'Fatura veya makbuz fotoğrafı (varsa)', 'bill-' + c.id) +
          '<button type="submit" class="btn btn-primary btn-block">Ödedim</button>' +
          '</form>';
      }).join('') +
      '</div>';
  }

  function renderLateFee(dash) {
    const st = dash.settings || {};
    let html = '';
    if (hasPerm(dash, 'kurulum_tema')) {
      const acik = st.GECIKME_AKTIF === 'evet';
      const tl = st.GECIKME_TIPI === 'tl';
      html += '<div class="card"><h3>Gecikme Zammı ' + (acik ? '<span class="badge badge-success">Açık</span>' : '<span class="badge badge-neutral">Kapalı</span>') + '</h3>' +
        '<p class="muted small-txt" style="margin-bottom:10px;">Açıkken, parasını geç ödeyenin borcuna kendiliğinden eklenir ve telefonuna bildirim gider. Açtığınız günden önceki borçlara işlemez.</p>' +
        '<form onsubmit="App.handleSaveLateFee(event)">' +
        '<label class="secim-satiri"><input type="checkbox" name="aktif"' + (acik ? ' checked' : '') + '> <strong>Gecikme zammı uygulansın</strong></label>' +
        '<div class="form-group"><label>Son ödeme gününden kaç gün sonra eklensin?</label><input name="gun" type="number" min="1" max="60" class="input-text" value="' + Utils.escapeHtml(st.GECIKME_GUN || '3') + '" required></div>' +
        '<div class="form-row">' +
        '<div class="form-group"><label>Nasıl eklensin?</label><select name="tip" class="input-select"><option value="yuzde"' + (tl ? '' : ' selected') + '>Borcun yüzdesi (%)</option><option value="tl"' + (tl ? ' selected' : '') + '>Sabit para (TL)</option></select></div>' +
        '<div class="form-group"><label>Kaç?</label><input name="deger" type="text" inputmode="decimal" class="input-text" value="' + Utils.escapeHtml(String(st.GECIKME_DEGER || '5').replace('.', ',')) + '" required></div>' +
        '</div>' +
        '<label class="secim-satiri"><input type="checkbox" name="tekrar"' + (st.GECIKME_TEKRAR === 'evet' ? ' checked' : '') + '> Ödenmezse her 30 günde bir yeniden eklensin</label>' +
        '<div class="help-note-box">Kanun (Kat Mülkiyeti m.20) gecikilen günler için aylık en çok %5’e izin verir. Daha yüksek oran veya sabit para itiraza uğrayabilir.</div>' +
        '<button type="submit" class="btn btn-primary btn-block">Zam Ayarını Kaydet</button>' +
        '</form></div>';
    }
    const zamlar = (dash.lateFees || []).slice().sort(function (a, b) { return String(b.tarih).localeCompare(String(a.tarih)) || a.daire_no - b.daire_no; });
    if (zamlar.length) {
      html += '<div class="card table-card"><div class="card-header"><h3>Eklenen Gecikme Zamları (' + zamlar.length + ')</h3></div>' +
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Ay</th><th class="text-right">Zam</th><th class="text-right">İşlem</th></tr></thead><tbody>' +
        zamlar.slice(0, 100).map(function (z) {
          return '<tr><td><strong>Daire ' + Number(z.daire_no) + '</strong></td><td>' + Utils.formatPeriod(z.donem) + '</td><td class="text-right">' + Utils.formatTL(z.tutar) + '</td>' +
            '<td class="text-right">' + (hasPerm(dash, 'odeme_sil') ? '<button type="button" class="btn btn-danger btn-xs" onclick="App.handleDeleteLateFee(\'' + Utils.escapeJsAttr(z.id) + '\')">Sil</button>' : '') + '</td></tr>';
        }).join('') +
        '</tbody></table></div></div>';
    }
    return html;
  }

  function renderExpensesAdminTab(dash) {
    const expRows = (dash.expenses || []).map(function (g) {
      return (
        '<tr>' +
        '  <td>' + Utils.escapeHtml(g.tarih) + '<div class="muted small-txt">' + Utils.escapeHtml(g.donem) + '</div></td>' +
        '  <td><strong>' + Utils.escapeHtml(g.kategori) + '</strong><div class="muted small-txt">' + Utils.escapeHtml(g.gider_tipi) + '</div></td>' +
        '  <td>' + Utils.escapeHtml(g.aciklama) + '</td>' +
        '  <td class="text-right"><strong>' + Utils.formatTL(g.tutar) + '</strong></td>' +
        '  <td class="text-right">' +
        (g.fatura_url ? '<button class="btn btn-outline btn-xs" onclick="Utils.openImageModal(\'' + Utils.escapeHtml(g.fatura_url) + '\', \'Fatura\')">Gör</button> ' : '') +
        '    <button class="btn btn-danger btn-xs" onclick="App.handleDeleteExpense(\'' + Utils.escapeHtml(g.id) + '\')">Sil</button>' +
        '  </td>' +
        '</tr>'
      );
    }).join('');

    return (
      renderPendingBills(dash) +
      '<div class="card">' +
      '    <h3>Para İşlemi Ekle</h3>' +
      '    <form id="charge-item-form" onsubmit="App.handleAddChargeItem(event)">' +
      '      <p class="islem-soru">Ne yapmak istiyorsunuz?</p>' +
      '      <div class="islem-secim">' +
      [['borc', '💰', 'Aidat isteyeceğim', 'Her daireye borç yazılır.'],
       ['odenecek', '⏳', 'Fatura geldi, daha ödenmedi', 'Dairelerden para toplanacak, fatura sonra ödenecek.'],
       ['ikisi', '🧾', 'Fatura ödendi, parası dairelerden toplanacak', 'Tutar dairelere bölünür. Örnek: ortak elektrik faturası.'],
       ['gider', '👛', 'Kasadaki paradan ödendi', 'Dairelerden para istenmez. Örnek: görevli maaşı, ampul.']
      ].map(function (x) {
        return '<label><input type="radio" name="islem" value="' + x[0] + '" onchange="App.onIslemChange(this.value)" required>' +
          '<span aria-hidden="true">' + x[1] + '</span><div><strong>' + x[2] + '</strong><small>' + x[3] + '</small></div></label>';
      }).join('') +
      '      </div>' +
      '      <div id="ci-alanlar" class="hidden">' +
      '      <div class="form-group"><label id="ci-tur-label">Ne için?</label><select name="kalem_turu" id="ci-tur" class="input-select" onchange="App.onChargeTypeChange(this)"></select></div>' +
      '      <div id="ci-ozel-tur-wrap" class="hidden">' +
      '        <div class="form-group"><label>Adını yazın</label><input name="ozel_tur" type="text" class="input-text" placeholder="Örn: Çatı tamiri"></div>' +
      '        <div class="form-group"><label>Bunu kim öder?</label><select name="gider_tipi" id="ci-gider-tipi" class="input-select"><option value="İşletme (Kiracı/Sakin)">Dairede oturan</option><option value="Demirbaş (Ev Sahibi)">Ev sahibi</option></select></div>' +
      '      </div>' +
      '      <div class="form-group ci-bolme"><label id="ci-tutar-label">Kaç TL?</label><input id="ci-toplam" name="toplam_tutar" type="text" inputmode="decimal" data-money class="input-text" oninput="App.recalcChargeSplit(\'toplam\')"></div>' +
      '      <div class="form-group ci-aidat"><label>Her daire kaç TL ödeyecek?</label><input id="ci-daire-basi" name="daire_basi_tutar" type="text" inputmode="decimal" data-money class="input-text" placeholder="Örn: 750" oninput="App.recalcChargeSplit(\'daire_basi\')"></div>' +
      '      <input type="hidden" id="ci-giris-modu" name="giris_modu" value="daire_basi">' +
      '      <div id="ci-split-preview" class="split-preview-box ci-borc"></div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Hangi ay için?</label><input name="donem" type="month" class="input-text" value="' + Utils.currentMonthKey() + '" required></div>' +
      '        <div class="form-group ci-borc"><label>Ayın kaçına kadar ödensin?</label><input name="son_odeme_gunu" type="number" min="1" max="28" class="input-text" value="' + Utils.escapeHtml((dash.settings && dash.settings.SON_ODEME_GUNU) || '15') + '"></div>' +
      '        <div class="form-group ci-gider"><label>Hangi gün ödendi?</label><input name="fatura_tarihi" type="date" class="input-text" value="' + Utils.todayStr() + '"></div>' +
      '      </div>' +
      '      <div class="ci-gider">' + renderFileDropzone('foto', 'Fatura veya fişin fotoğrafı (varsa)', 'ci-doc') + '</div>' +
      '      <div class="form-group"><label>Not (yazmasanız da olur)</label><input name="aciklama" type="text" class="input-text"></div>' +
      '      <button type="submit" class="btn btn-primary btn-lg btn-block">Kaydet</button>' +
      '      </div>' +
      '    </form>' +
      '</div>' +

      '  <div class="card">' +
      '    <h3>Aylık Banka Ekstresi Doğrulaması Ekle</h3>' +
      '    <p class="muted small-txt" style="margin-bottom:10px;">Ay sonunda bina banka hesabının gerçek bakiyesini ve ekran görüntüsünü paylaşarak tam güven sağlayın.</p>' +
      '    <form onsubmit="App.handleAddBankStatement(event)">' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Dönem</label><input name="donem" type="month" class="input-text" value="' + Utils.currentMonthKey() + '" required></div>' +
      '        <div class="form-group"><label>Banka Bakiyesi (TL)</label><input name="banka_bakiyesi" type="text" inputmode="decimal" data-money class="input-text" required></div>' +
      '      </div>' +
      '      <div class="form-group"><label>Açıklama / Not</label><input name="notlar" type="text" class="input-text" placeholder="Örn: Ziraat Bankası ay sonu kapanış ekstresi"></div>' +
      renderFileDropzone('foto', 'Banka Ekstresi Belgesi (PDF, JPG, PNG, WEBP)', 'stmt-doc') +
      '      <button type="submit" class="btn btn-accent btn-block">Ekstreyi Yayınla</button>' +
      '    </form>' +
      '  </div>' +

      renderLateFee(dash) +

      renderChargeItems(dash) +

      '<div class="card table-card"><div class="card-header"><h3>Ödenen Faturalar ve Giderler</h3></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Tarih</th><th>Kategori</th><th>Açıklama</th><th class="text-right">Tutar</th><th class="text-right">İşlem</th></tr></thead><tbody>' +
      (expRows || '<tr><td colspan="5" class="text-center muted">Kayıt yok.</td></tr>') +
      '</tbody></table></div></div>'
    );
  }

  function renderPlansPollsDocsAdmin(dash) {
    return (
      '<div class="grid-2">' +
      '  <div class="card">' +
      '    <h3>Planlanan İş & Tahmini Maliyet Ekle</h3>' +
      '    <form onsubmit="App.handleSavePlan(event)">' +
      '      <div class="form-group"><label>İşin Başlığı</label><input name="baslik" type="text" class="input-text" required></div>' +
      '      <div class="form-group"><label>Açıklama</label><textarea name="aciklama" rows="2" class="input-text"></textarea></div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Tahmini Maliyet (TL)</label><input name="tahmini_maliyet" type="text" inputmode="decimal" data-money class="input-text" required></div>' +
      '        <div class="form-group"><label>Hedef Tarih</label><input name="hedef_tarih" type="date" class="input-text"></div>' +
      '      </div>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Durum</label><select name="durum" class="input-select"><option>Planlandı</option><option>Teklif Alınıyor</option><option>Devam Ediyor</option><option>Tamamlandı</option></select></div>' +
      '        <div class="form-group"><label>Gider Türü</label><select name="gider_tipi" class="input-select"><option>Demirbaş (Ev Sahibi)</option><option>İşletme (Kiracı/Sakin)</option></select></div>' +
      '      </div>' +
      '      <div class="form-group"><label>Alınan Teklifler (Karşılaştırma)</label><input name="teklifler" type="text" class="input-text" placeholder="Firma A: 12.000 TL | Firma B: 15.000 TL"></div>' +
      '      <button type="submit" class="btn btn-primary btn-block">Planlanan İşi Kaydet</button>' +
      '    </form>' +
      '  </div>' +

      '  <div class="card">' +
      '    <h3>Mini Anket / Oylama Başlat</h3>' +
      '    <form onsubmit="App.handleCreatePoll(event)">' +
      '      <div class="form-group"><label>Anket Sorusu</label><input name="soru" type="text" class="input-text" placeholder="Örn: Dış cephe rengi hangisi olsun?" required></div>' +
      '      <div class="form-group"><label>Seçenekler (Her satıra 1 seçenek)</label><textarea name="secenekler" rows="4" class="input-text" placeholder="Seçenek 1&#10;Seçenek 2&#10;Seçenek 3" required></textarea></div>' +
      '      <div class="form-group"><label>Son Oylama Tarihi</label><input name="son_tarih" type="date" class="input-text"></div>' +
      '      <button type="submit" class="btn btn-accent btn-block">Anketi Yayınla</button>' +
      '    </form>' +
      '  </div>' +
      '</div>' +

      '<div class="card">' +
      '  <h3>Karar Defteri / Resmi Belge Ekle (Asansör Raporu, Sigorta, Kurul Kararı)</h3>' +
      '  <form onsubmit="App.handleAddDocument(event)">' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Tarih</label><input name="tarih" type="date" class="input-text" value="' + Utils.todayStr() + '"></div>' +
      '      <div class="form-group"><label>Kategori</label><select name="kategori" class="input-select"><option>Karar Defteri</option><option>Asansör Muayene</option><option>Bina Sigortası</option><option>Duyuru / Tutanak</option></select></div>' +
      renderFileDropzone('foto', 'Karar / Resmi Belge Yükle (PDF, JPG, PNG, WEBP)', 'karar-doc') +
      '    </div>' +
      '    <div class="form-group"><label>Belge Başlığı</label><input name="baslik" type="text" class="input-text" required></div>' +
      '    <div class="form-group"><label>Kısa Özet</label><input name="ozet" type="text" class="input-text"></div>' +
      '    <button type="submit" class="btn btn-primary">Belgeyi Arşive Ekle</button>' +
      '  </form>' +
      '</div>' +

      '<div class="grid-2">' +
      '  <div class="card list-card">' +
      '    <div class="card-header"><h3>Mevcut Planlanan İşler (' + (dash.plannedWorks || []).length + ')</h3></div>' +
      ((dash.plannedWorks || []).map(function (pl) {
        return (
          '<div class="list-item">' +
          '  <div class="list-item-main">' +
          '    <div class="list-item-title">' + Utils.escapeHtml(pl.baslik) + '</div>' +
          '    <div class="list-item-meta">' + Utils.formatTL(pl.tahmini_maliyet) + (pl.hedef_tarih ? ' · Hedef: ' + Utils.escapeHtml(pl.hedef_tarih) : '') + '</div>' +
          '  </div>' +
          '  <select class="input-select" style="width:145px;padding:6px 8px;font-size:0.82rem;" onchange="App.handleUpdatePlanStatus(\'' + Utils.escapeJsAttr(pl.id) + '\', this.value)">' +
          '    <option value="Planlandı"' + (pl.durum === 'Planlandı' ? ' selected' : '') + '>Planlandı</option>' +
          '    <option value="Teklif Alınıyor"' + (pl.durum === 'Teklif Alınıyor' ? ' selected' : '') + '>Teklif Alınıyor</option>' +
          '    <option value="Devam Ediyor"' + (pl.durum === 'Devam Ediyor' ? ' selected' : '') + '>Devam Ediyor</option>' +
          '    <option value="Tamamlandı"' + (pl.durum === 'Tamamlandı' ? ' selected' : '') + '>Tamamlandı</option>' +
          '  </select>' +
          '</div>'
        );
      }).join('') || '<p class="muted pad">Kayıtlı planlanan iş yok.</p>') +
      '  </div>' +

      '  <div class="card list-card">' +
      '    <div class="card-header"><h3>Mevcut Bina Anketleri (' + (dash.polls || []).length + ')</h3></div>' +
      ((dash.polls || []).map(function (an) {
        const isOpen = an.durum === 'aktif';
        return (
          '<div class="list-item">' +
          '  <div class="list-item-main">' +
          '    <div class="list-item-title">' + Utils.escapeHtml(an.soru) + '</div>' +
          '    <div class="list-item-meta">' + (isOpen ? '<span class="badge badge-success">Açık</span>' : '<span class="badge badge-neutral">Kapalı</span>') + (an.son_tarih ? ' · Son: ' + Utils.escapeHtml(an.son_tarih) : '') + '</div>' +
          '  </div>' +
          '  <button class="btn ' + (isOpen ? 'btn-outline' : 'btn-primary') + ' btn-xs" onclick="App.handleTogglePollStatus(\'' + Utils.escapeJsAttr(an.id) + '\', \'' + (isOpen ? 'kapali' : 'aktif') + '\')">' + (isOpen ? 'Oylamayı Kapat' : 'Yeniden Aç') + '</button>' +
          '</div>'
        );
      }).join('') || '<p class="muted pad">Henüz anket yok.</p>') +
      '  </div>' +
      '</div>'
    );
  }

  function renderWhatsAppAndPrintTab(dash, pub) {
    const st = dash.settings || {};
    const periods = dash.periods || [];
    const selectedDonem = App.state.waPeriod || (pub && pub.activeDonem) || (periods[0] && periods[0].donem) || Utils.currentMonthKey();
    const nonExempt = (dash.apartments || []).filter(function (d) { return !d.muaf; });
    const selectedAptNo = Number(App.state.waSelectedApt || (nonExempt[0] ? nonExempt[0].daire_no : 1));
    const selectedApt = nonExempt.find(function (d) { return Number(d.daire_no) === selectedAptNo; }) || nonExempt[0];

    const waGroupText = buildAutoGroupWaMessage(dash, pub, selectedDonem);
    const waPersonalText = selectedApt ? buildAutoPersonalWaMessage(dash, selectedApt, selectedDonem) : '';

    const periodOpts = periods.map(function (p) {
      return '<option value="' + Utils.escapeHtml(p.donem) + '"' + (p.donem === selectedDonem ? ' selected' : '') + '>' + Utils.formatPeriod(p.donem) + '</option>';
    }).join('') || ('<option value="' + selectedDonem + '">' + Utils.formatPeriod(selectedDonem) + '</option>');

    const aptOpts = nonExempt.map(function (d) {
      const hasTel = Boolean(String(d.telefon || '').trim());
      return '<option value="' + d.daire_no + '"' + (Number(d.daire_no) === selectedAptNo ? ' selected' : '') + '>' +
        'Daire ' + d.daire_no + ' — ' + Utils.escapeHtml(d.sakin_adi || 'Boş') +
        (d.kalan_borc > 0 ? ' · Kalan: ' + Utils.formatTL(d.kalan_borc) : ' · Borç Yok') +
        (hasTel ? ' [Tel Var]' : ' [Tel Yok]') +
        '</option>';
    }).join('');

    const curGroupTpl = (st.WA_ORTAK_SABLON && String(st.WA_ORTAK_SABLON).trim()) ? st.WA_ORTAK_SABLON : Utils.DEFAULT_WA_GROUP_TEMPLATE;
    const curPersonalTpl = (st.WA_KISISEL_SABLON && String(st.WA_KISISEL_SABLON).trim()) ? st.WA_KISISEL_SABLON : Utils.DEFAULT_WA_PERSONAL_TEMPLATE;
    const curLegalNote = (st.WA_HUKUKI_NOT && String(st.WA_HUKUKI_NOT).trim()) ? st.WA_HUKUKI_NOT : Utils.DEFAULT_WA_LEGAL_NOTE;

    return (
      '<div class="toolbar-strip">' +
      '  <div class="period-picker"><label>Mesaj Dönemi (Tutar & Tarih Otomatik Güncellenir):</label><select class="input-select" style="width:185px;" onchange="App.setWaPeriod(this.value)">' + periodOpts + '</select></div>' +
      '  <div class="muted small-txt">Bugünün tarihi: <strong>' + Utils.formatDateTR(Utils.todayStr()) + '</strong> · Tüm tutarlar seçilen döneme göre otomatik hesaplanır.</div>' +
      '</div>' +

      '<div class="grid-2">' +
      '  <div class="card">' +
      '    <h3>1. Ortak Grup Mesajı (Bina WhatsApp Grubu)</h3>' +
      '    <p class="muted small-txt" style="margin:4px 0 10px;">Borçlu ismi paylaşmadan o ayın tüm kalemlerini, tutarları, IBAN ve hukuki gecikme notunu otomatik doldurur. Göndermeden önce kutu içinden anlık düzenleyebilirsiniz.</p>' +
      '    <textarea id="wa-group-textarea" rows="13" class="input-text">' + Utils.escapeHtml(waGroupText) + '</textarea>' +
      '    <div class="btn-group" style="margin-top:10px;">' +
      '      <button class="btn btn-primary btn-sm" onclick="Utils.copyText(document.getElementById(\'wa-group-textarea\').value, \'Ortak grup mesajı\')">Mesajı Kopyala</button>' +
      '      <button class="btn btn-accent btn-sm" onclick="App.openDynamicWhatsApp(\'\', \'wa-group-textarea\')">WhatsApp\'ta Paylaş</button>' +
      '    </div>' +
      '  </div>' +

      (Gonder.canSend() ? '  <div class="card">' +
      '    <h3>2. Kişiye Özel Borç Hatırlatma</h3>' +
      '    <p class="muted small-txt" style="margin:4px 0 10px;">Borçlular otomatik seçilir ve sırayla gönderilir.</p>' +
      '    <button type="button" class="btn btn-accent btn-sm" onclick="App.setAdminSubTab(\'gonder\')">Borç Hatırlat ekranını aç</button>' +
      '  </div>' : '') +
      '</div>' +

      '<div class="card">' +
      '  <div class="card-header"><div><h3>3. Mesaj Şablonlarını & Varsayılan Hukuki Notu Özelleştir</h3><p class="muted small-txt">Aşağıdaki metinleri kendi dilinize göre düzenleyip kaydedebilirsiniz. Süslü parantez içindeki etiketler her ay otomatik güncellenir.</p></div>' +
      '    <button type="button" class="btn btn-outline btn-xs" onclick="App.resetWaTemplatesToDefault()">Varsayılana Sıfırla</button>' +
      '  </div>' +
      '  <div class="help-note-box" style="margin-top:0;margin-bottom:14px;"><strong>Kullanılabilir Otomatik Etiketler:</strong> <code>{SITE_ADI}</code> <code>{DONEM}</code> <code>{TARIH}</code> <code>{SON_ODEME_TARIHI}</code> <code>{KALEMLER}</code> <code>{DAIRE_BASI_TOPLAM}</code> <code>{TOPLAM_KASA}</code> <code>{ODEYEN_SAYISI}</code> <code>{TOPLAM_DAIRE}</code> <code>{IBAN}</code> <code>{HESAP_SAHIBI}</code> <code>{BANKA_ADI}</code> <code>{SITE_LINK}</code> <code>{HUKUKI_NOT}</code> · Özel mesajda ek olarak: <code>{SAKIN_ADI}</code> <code>{DAIRE_NO}</code> <code>{KALAN_BORC}</code> <code>{GECIKEN_BORC}</code> <code>{GECIKEN_DONEM_SAYISI}</code> <code>{KISISEL_LINK}</code> <code>{PIN}</code></div>' +
      '  <form onsubmit="App.handleSaveSettings(event)">' +
      '    <div class="form-group"><label>Varsayılan Gecikmeli Ödeme Hukuki Bilgilendirme Notu ({HUKUKI_NOT})</label><textarea name="WA_HUKUKI_NOT" rows="3" class="input-text">' + Utils.escapeHtml(curLegalNote) + '</textarea></div>' +
      '    <div class="grid-2">' +
      '      <div class="form-group"><label>Ortak Grup Mesajı Şablonu</label><textarea name="WA_ORTAK_SABLON" rows="9" class="input-text">' + Utils.escapeHtml(curGroupTpl) + '</textarea></div>' +
      '      <div class="form-group"><label>Şahsa Özel Mesaj Şablonu</label><textarea name="WA_KISISEL_SABLON" rows="9" class="input-text">' + Utils.escapeHtml(curPersonalTpl) + '</textarea></div>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-primary btn-sm">Şablonları ve Hukuki Notu Kaydet</button>' +
      '  </form>' +
      '</div>' +

      '<div class="card">' +
      '  <h3>4. Yazdırılabilir A4 Panolar & Kapı Altı QR Kartları</h3>' +
      '  <p class="muted small-txt" style="margin:4px 0 12px;">Akıllı telefonu olmayan veya şifre girmekte zorlanan sakinler için tek tıkla PDF/yazıcı çıktıları:</p>' +
      '  <div class="btn-group">' +
      '    <button class="btn btn-primary btn-sm" onclick="App.printElevatorSummary()">Asansör Panosu A4 Gelir-Gider Özeti + Ortak QR</button>' +
      '    <button class="btn btn-accent btn-sm" onclick="Gonder.openCard()">Daire QR Kartları (A4, İndir / Gönder)</button>' +
      '  </div>' +
      '</div>'
    );
  }

  function renderOwnerSettingsAndStaffTab(dash, role) {
    const st = dash.settings || {};
    const isOwner = role === 'sahip';
    const baseUrl = Utils.getBaseUrl();

    let staffHtml = '';
    if (isOwner) {
      const switchCardsHtml = (dash.staffList || []).map(function (u) {
        const staffLink = baseUrl + '?st=' + encodeURIComponent(u.token || '');
        const uPerms = u.yetkiler || {};
        const isLockedRole = (u.rol === 'sahip' || u.rol === 'denetci');
        const roleNote = u.rol === 'sahip'
          ? 'Sistem Sahibi tüm 10 yetkiye daima sahiptir.'
          : (u.rol === 'denetci'
            ? 'Denetçi rolü KVKK ve denetim güvenliği gereği daima Salt Okunur çalışır (değişiklik yapamaz).'
            : 'Aşağıdaki anahtarları (switch) açıp kapatarak bu kişinin tam olarak hangi bölümleri görüp işlem yapabileceğini belirleyin:');

        const switchesGrid = isLockedRole ? '' : (
          '<div class="perm-switch-grid">' +
          (Utils.STAFF_PERMS || []).map(function (pm) {
            const checked = Boolean(uPerms[pm.key]);
            return (
              '<label class="perm-switch-item ' + (checked ? 'is-on' : '') + '">' +
              '  <div class="perm-switch-text"><strong>' + Utils.escapeHtml(pm.label) + '</strong><span>' + Utils.escapeHtml(pm.desc) + '</span></div>' +
              '  <span class="switch-control">' +
              '    <input type="checkbox" ' + (checked ? 'checked' : '') + ' onchange="App.handleToggleStaffPerm(\'' + Utils.escapeJsAttr(u.id) + '\', \'' + Utils.escapeJsAttr(u.rol) + '\', \'' + pm.key + '\', this.checked)">' +
              '    <span class="switch-slider"></span>' +
              '  </span>' +
              '</label>'
            );
          }).join('') +
          '</div>'
        );

        return (
          '<div class="staff-perm-card">' +
          '  <div class="staff-perm-head">' +
          '    <div>' +
          '      <strong>' + Utils.escapeHtml(u.ad_soyad) + '</strong> ' +
          '      <span class="badge badge-navy">' + Utils.escapeHtml(u.rol.toUpperCase()) + '</span> ' +
          (u.aktif ? '<span class="badge badge-success">Aktif</span>' : '<span class="badge badge-danger">Pasif</span>') +
          '      <div class="muted small-txt" style="margin-top:3px;">PIN: <code>' + Utils.escapeHtml(u.pin) + '</code> · Süre: ' + (u.bitis_tarihi ? Utils.escapeHtml(u.bitis_tarihi) : 'Süresiz') + '</div>' +
          '    </div>' +
          '    <div class="btn-group-wrap">' +
          '      <button class="btn btn-outline btn-xs" onclick="Utils.copyText(\'' + Utils.escapeJsAttr(staffLink) + '\', \'Yetkili Giriş Linki\')">Link Kopyala</button>' +
          '      <button class="btn btn-outline btn-xs" onclick="App.handleChangeStaffPin(\'' + Utils.escapeJsAttr(u.id) + '\', \'' + Utils.escapeJsAttr(u.ad_soyad) + '\', \'' + Utils.escapeJsAttr(u.rol) + '\')">PIN Değiştir</button>' +
          (u.rol !== 'sahip' ? '<button class="btn ' + (u.aktif ? 'btn-danger' : 'btn-primary') + ' btn-xs" onclick="App.handleToggleStaff(\'' + Utils.escapeJsAttr(u.id) + '\', ' + (!u.aktif) + ')">' + (u.aktif ? 'Yetkiyi Al' : 'Aktifleştir') + '</button>' : '') +
          '    </div>' +
          '  </div>' +
          '  <div class="muted small-txt" style="margin:6px 0 10px;">' + roleNote + '</div>' +
          switchesGrid +
          '</div>'
        );
      }).join('');

      staffHtml =
        '<div class="card">' +
        '  <h3>Kişi Bazlı Yetki Switch Yönetimi (Yalnızca Sistem Sahibi)</h3>' +
        '  <p class="muted small-txt" style="margin:4px 0 14px;">Yönetici veya Görevlinin hangi modülleri görüp işlem yapabileceğini tek dokunuşla açıp kapatabilirsiniz. Değişiklikler anında Google E-Tablo\'ya kaydedilir.</p>' +
        switchCardsHtml +
        '  <hr class="sep">' +
        '  <h4 style="margin-bottom:8px;color:var(--navy-900);">Yeni Yetkili / Denetçi / Görevli Ekle</h4>' +
        '  <form class="form-grid-4" onsubmit="App.handleAddStaff(event)">' +
        '    <input name="ad_soyad" type="text" class="input-text" placeholder="Ad Soyad (Örn: Ali Bey - Denetçi)" required>' +
        '    <select name="rol" class="input-select"><option value="denetci">Denetçi (Salt Okunur)</option><option value="yonetici">Yönetici</option><option value="gorevli">Görevli</option></select>' +
        '    <input name="pin" type="text" maxlength="6" class="input-text" placeholder="PIN (Boşsa oto)">' +
        '    <input name="bitis_tarihi" type="date" class="input-text" title="Boş bırakılırsa süresiz">' +
        '    <button type="submit" class="btn btn-primary">Yetkili Ekle</button>' +
        '  </form>' +
        '</div>';
    }

    return (
      staffHtml +
      '<div class="card">' +
      '  <h3>Ortak QR Ödeme Görünümü & Bina Ayarları</h3>' +
      '  <form onsubmit="App.handleSaveSettings(event)">' +
      '    <div class="privacy-box">' +
      '      <h4>Ortak Alanda QR Okutunca "Ay Ay Kim Ne Ödedi" Görünümü</h4>' +
      '      <p class="muted small-txt" style="margin:4px 0 10px;">KVKK uyarısı: Açık/yıldızlı daire borç listesinin ortak alanda gösterilmesi için Kat Malikleri Kurulu kararı alınması önerilir. Buradan istediğiniz an 3 mod arasında geçiş yapabilirsiniz.</p>' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>Ödeme Listesi Görünüm Modu</label><select name="GENEL_ODEME_GORUNUM" class="input-select">' +
      '          <option value="kapali"' + (st.GENEL_ODEME_GORUNUM === 'kapali' ? ' selected' : '') + '>Kapalı (Sadece genel tahsilat % — En Güvenli KVKK)</option>' +
      '          <option value="yildizli"' + (st.GENEL_ODEME_GORUNUM === 'yildizli' ? ' selected' : '') + '>Yıldızlı / Maskeli İsim (Örn: Te*** Er***)</option>' +
      '          <option value="acik"' + (st.GENEL_ODEME_GORUNUM === 'acik' ? ' selected' : '') + '>Yıldızsız / Açık İsim (Tam Liste)</option>' +
      '        </select></div>' +
      '        <div class="form-group"><label>Ortak Listede Daire No Gösterilsin mi?</label><select name="GENEL_DAIRE_NO_GOSTER" class="input-select">' +
      '          <option value="evet"' + (st.GENEL_DAIRE_NO_GOSTER !== 'hayir' ? ' selected' : '') + '>Evet (Daire No Göster)</option>' +
      '          <option value="hayir"' + (st.GENEL_DAIRE_NO_GOSTER === 'hayir' ? ' selected' : '') + '>Hayır (Daire No Gizle)</option>' +
      '        </select></div>' +
      '      </div>' +
      '    </div>' +

      '    <div class="form-row">' +
      '      <div class="form-group"><label>Bina Adı</label><input name="SITE_ADI" class="input-text" value="' + Utils.escapeHtml(st.SITE_ADI || '') + '"></div>' +
      '      <div class="form-group"><label>Banka Adı</label><input name="BANKA_ADI" class="input-text" value="' + Utils.escapeHtml(st.BANKA_ADI || '') + '"></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Bina IBAN</label><input name="IBAN" class="input-text" value="' + Utils.escapeHtml(st.IBAN || '') + '"></div>' +
      '      <div class="form-group"><label>Hesap Alıcı Adı</label><input name="HESAP_SAHIBI" class="input-text" value="' + Utils.escapeHtml(st.HESAP_SAHIBI || '') + '"></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Açılış Kasa Bakiyesi (TL)</label><input name="BASLANGIC_KASA" type="text" inputmode="decimal" data-money class="input-text" value="' + Utils.escapeHtml(st.BASLANGIC_KASA || '0') + '"></div>' +
      '      <div class="form-group"><label>Varsayılan Son Ödeme Günü</label><input name="SON_ODEME_GUNU" type="number" min="1" max="31" class="input-text" value="' + Utils.escapeHtml(st.SON_ODEME_GUNU || '15') + '"></div>' +
      '      <div class="form-group"><label>Bina Vergi No</label><input name="VERGI_NO" class="input-text" value="' + Utils.escapeHtml(st.VERGI_NO || '') + '"></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Yönetici Adı</label><input name="YONETICI_AD" class="input-text" value="' + Utils.escapeHtml(st.YONETICI_AD || '') + '"></div>' +
      '      <div class="form-group"><label>Yönetici Telefonu</label><input name="YONETICI_TEL" class="input-text" value="' + Utils.escapeHtml(st.YONETICI_TEL || '') + '"></div>' +
      '      <div class="form-group"><label>Asansör Acil Tel</label><input name="ASANSOR_TEL" class="input-text" value="' + Utils.escapeHtml(st.ASANSOR_TEL || '') + '"></div>' +
      '    </div>' +
      '    <div class="form-group"><label>Ana Ekran Duyurusu</label><input name="DUYURU_METNI" class="input-text" value="' + Utils.escapeHtml(st.DUYURU_METNI || '') + '"></div>' +
      '    <div class="form-group"><label>Bina Kuralları</label><textarea name="BINA_KURALLARI" rows="2" class="input-text">' + Utils.escapeHtml(st.BINA_KURALLARI || '') + '</textarea></div>' +
      '    <button type="submit" class="btn btn-primary">Tüm Ayarları Kaydet</button>' +
      '  </form>' +
      '</div>'
    );
  }

  function renderUsageLogSection(dash) {
    const logs = dash.usageLogs || [];
    const apts = (dash.apartments || []).filter(function (d) { return !d.muaf; });
    const baseUrl = Utils.getBaseUrl();
    const filter = App.state.usageFilter || 'tumu';

    const installedLogs = logs.filter(function (x) { return Boolean(x.pwa_kurulu); });
    const installedFlatSet = {};
    const loggedInFlatSet = {};

    logs.forEach(function (x) {
      if (x.daire_no !== '' && x.daire_no !== null && x.daire_no !== undefined) {
        loggedInFlatSet[String(x.daire_no)] = true;
        if (x.pwa_kurulu) installedFlatSet[String(x.daire_no)] = true;
      }
    });

    const installedFlatsCount = Object.keys(installedFlatSet).length;
    const loggedInFlatsCount = Object.keys(loggedInFlatSet).length;
    const neverLoggedApts = apts.filter(function (d) { return !loggedInFlatSet[String(d.daire_no)]; });

    let tableHtml = '';
    if (filter === 'girmeyenler') {
      const missingRows = neverLoggedApts.map(function (d) {
        const magicLink = baseUrl.replace(/\/$/, '') + '/indir.html?t=' + encodeURIComponent(d.token || '');
        const waMsg = 'Merhaba ' + (d.sakin_adi || ('Daire ' + d.daire_no)) + ', Aydıncı Sitesi uygulamasını aşağıdaki kişisel linkten yükleyebilirsiniz (linke dokunup adımları izleyin):\n' + magicLink + '\n(Yedek PIN: ' + d.pin + ')';
        return (
          '<tr>' +
          '  <td><strong>Daire ' + d.daire_no + '</strong><div class="muted small-txt">' + Utils.escapeHtml(d.kat) + '</div></td>' +
          '  <td>' + Utils.escapeHtml(d.sakin_adi || '(Boş Daire)') + '</td>' +
          '  <td><span class="badge badge-neutral">Henüz Giriş Yok</span></td>' +
          '  <td class="text-right"><div class="btn-group-wrap" style="justify-content:flex-end;">' +
          (Gonder.canSend() ? '    <a class="btn btn-outline btn-xs" target="_blank" rel="noopener" href="' + Utils.escapeHtml(Utils.buildWhatsAppUrl(d.telefon, waMsg)) + '">WA Davet Gönder</a>' : '') +
          '    <button class="btn btn-outline btn-xs" onclick="Utils.copyText(\'' + Utils.escapeHtml(magicLink) + '\', \'Daire ' + d.daire_no + ' Linki\')">Link Kopyala</button>' +
          '  </div></td>' +
          '</tr>'
        );
      }).join('');
      tableHtml =
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin</th><th>Durum</th><th class="text-right">Davet</th></tr></thead><tbody>' +
        (missingRows || '<tr><td colspan="4" class="text-center muted">Harika! Tüm daireler sisteme en az bir kez giriş yapmış.</td></tr>') +
        '</tbody></table></div>';
    } else {
      const shown = logs.filter(function (x) {
        if (filter === 'pwa') return Boolean(x.pwa_kurulu);
        if (filter === 'tarayici') return !x.pwa_kurulu;
        return true;
      });
      const logRows = shown.map(function (x) {
        const hasFlat = x.daire_no !== '' && x.daire_no !== null && x.daire_no !== undefined;
        const daireCell = hasFlat
          ? ('<strong>Daire ' + x.daire_no + '</strong>' + (x.rol_tipi === 'ev_sahibi' ? '<div class="muted small-txt">Ev Sahibi</div>' : ''))
          : '<span class="muted">Giriş Yapmadı</span>';
        const sakinCell = hasFlat ? Utils.escapeHtml(x.sakin_adi || ('Daire ' + x.daire_no)) : '<span class="muted small-txt">Ortak QR / Ziyaretçi</span>';
        const pwaBadge = x.pwa_kurulu
          ? '<span class="badge badge-success">Uygulama Kurulu</span>'
          : '<span class="badge badge-neutral">Tarayıcı</span>';
        return (
          '<tr>' +
          '  <td>' + daireCell + '</td>' +
          '  <td>' + sakinCell + '</td>' +
          '  <td>' + pwaBadge + '</td>' +
          '  <td>' + Utils.escapeHtml(x.platform || '-') + '</td>' +
          '  <td class="small-txt">' +
          (x.kurulum_tarihi ? '<div>Kurulum: ' + Utils.escapeHtml(x.kurulum_tarihi.slice(0, 16)) + '</div>' : '') +
          '    <div class="muted">Son: ' + Utils.escapeHtml((x.son_gorulme || '').slice(0, 16)) + ' (' + Number(x.giris_sayisi || 1) + ' kez)</div>' +
          '  </td>' +
          '</tr>'
        );
      }).join('');
      tableHtml =
        '<div class="table-wrap"><table class="data-table"><thead><tr><th>Daire</th><th>Sakin</th><th>Durum</th><th>Cihaz</th><th>Tarih / Giriş</th></tr></thead><tbody>' +
        (logRows || '<tr><td colspan="5" class="text-center muted">Bu filtrede kayıt bulunmuyor.</td></tr>') +
        '</tbody></table></div>';
    }

    return (
      '<div class="card table-card">' +
      '  <div class="card-header">' +
      '    <div><h3>Uygulama İndirme & Kurulum Logu (Yalnızca Yönetim Görür)</h3><p class="muted small-txt">Hangi daire ve sakinlerin uygulamayı ana ekranına kurduğunu (PWA), tarayıcıdan girdiğini takip edin.</p></div>' +
      '    <button class="btn btn-outline btn-sm" onclick="App.exportUsageLogsCsv()">Kurulum Logu CSV</button>' +
      '  </div>' +
      '  <div style="padding:0 22px 16px;">' +
      '    <div class="kpi-grid" style="margin-bottom:14px;">' +
      '      <div class="kpi-card"><span class="kpi-label">Uygulamayı İndiren (PWA)</span><strong class="kpi-value text-success">' + installedFlatsCount + ' Daire</strong><span class="muted small-txt">Toplam ' + installedLogs.length + ' cihaz kurulu</span></div>' +
      '      <div class="kpi-card"><span class="kpi-label">Sisteme Giren Daire</span><strong class="kpi-value">' + loggedInFlatsCount + ' / ' + apts.length + '</strong><span class="muted small-txt">Toplam ' + logs.length + ' aktif cihaz</span></div>' +
      '      <div class="kpi-card"><span class="kpi-label">Henüz Hiç Girmeyen</span><strong class="kpi-value text-warning">' + neverLoggedApts.length + ' Daire</strong><span class="muted small-txt">Aşağıdan WA davet atılabilir</span></div>' +
      '    </div>' +
      '    <div class="chip-group">' +
      '      <button class="chip ' + (filter === 'tumu' ? 'active' : '') + '" onclick="App.setUsageFilter(\'tumu\')">Tüm Cihazlar (' + logs.length + ')</button>' +
      '      <button class="chip ' + (filter === 'pwa' ? 'active' : '') + '" onclick="App.setUsageFilter(\'pwa\')">Uygulamayı İndirenler (' + installedLogs.length + ')</button>' +
      '      <button class="chip ' + (filter === 'tarayici' ? 'active' : '') + '" onclick="App.setUsageFilter(\'tarayici\')">Sadece Tarayıcı (' + (logs.length - installedLogs.length) + ')</button>' +
      '      <button class="chip ' + (filter === 'girmeyenler' ? 'active' : '') + '" onclick="App.setUsageFilter(\'girmeyenler\')">Henüz Girmeyen Daireler (' + neverLoggedApts.length + ')</button>' +
      '    </div>' +
      '  </div>' +
      tableHtml +
      '</div>'
    );
  }

  function renderAuditAndBackupTab(dash, role) {
    const isManager = role === 'sahip' || role === 'yonetici';
    const logRows = (dash.logs || []).map(function (l) {
      return '<tr><td>' + Utils.escapeHtml(l.tarih) + '</td><td><strong>' + Utils.escapeHtml(l.aktor) + '</strong> (' + Utils.escapeHtml(l.rol) + ')</td><td><code>' + Utils.escapeHtml(l.islem) + '</code></td><td>' + Utils.escapeHtml(l.detay) + '</td></tr>';
    }).join('');

    return (
      (isManager ? renderUsageLogSection(dash) : '') +
      '<div class="card">' +
      '  <h3>Yönetim Devri & Tam Arşiv Yedeği</h3>' +
      '  <p class="muted" style="margin:6px 0 12px;">Yöneticilik devrinde veya aylık arşivleme için tüm gelir-gider, daire bakiyesi ve işlem kayıtlarını tek tıkla indirebilirsiniz.</p>' +
      '  <p class="muted" style="margin:0 0 12px;">Ayrıca tüm kayıtların bir kopyası her pazar sabahı Google Drive\'daki <strong>Aydinci_Sitesi_Yedekler</strong> klasörüne kendiliğinden alınır (son 8 yedek saklanır).</p>' +
      '  <div class="btn-group">' +
      '    <button class="btn btn-primary" onclick="App.exportBackupJson()">Tam Yedek İndir (JSON)</button>' +
      '    <button class="btn btn-outline" onclick="App.exportPaymentsCsv()">Ödemeler Tablosu (Excel/CSV)</button>' +
      '    <button class="btn btn-outline" onclick="App.exportExpensesCsv()">Faturalar Tablosu (Excel/CSV)</button>' +
      '  </div>' +
      '</div>' +
      '<div class="card table-card"><div class="card-header"><h3>Otomatik Değişiklik & Denetim Günlüğü (Audit Log)</h3></div>' +
      '<div class="table-wrap"><table class="data-table"><thead><tr><th>Tarih</th><th>İşlemi Yapan</th><th>İşlem</th><th>Detay</th></tr></thead><tbody>' +
      (logRows || '<tr><td colspan="4" class="text-center muted">Kayıt yok.</td></tr>') +
      '</tbody></table></div></div>'
    );
  }


  function renderBoardAdminTab(dash) {
    const items = dash.announcements || [];
    const siteName = (dash.settings && dash.settings.SITE_ADI) || 'Aydıncı Sitesi';

    const listHtml = items.map(function (it) {
      const m = UiPublic.getBoardMeta(it.kategori);
      const waText = UiPublic.formatBoardWhatsApp(it, siteName);
      return (
        '<div class="list-item">' +
        '  <div class="list-item-main">' +
        '    <div class="list-item-title">' +
        '      <span class="badge ' + m.badgeCls + '">' + m.short + '</span>' +
        (it.sabitli ? '<span class="badge badge-neutral">📌 Sabitli</span>' : '') +
        '      <span>' + Utils.escapeHtml(it.baslik) + '</span>' +
        '    </div>' +
        (it.ilgili_kisi ? '<div class="list-item-sub"><strong>İlgili / Teşekkür Edilen:</strong> ' + Utils.escapeHtml(it.ilgili_kisi) + '</div>' : '') +
        '    <div class="list-item-sub">' + Utils.escapeHtml(it.icerik) + '</div>' +
        '    <div class="list-item-meta">Tarih: ' + Utils.escapeHtml(it.tarih) + ' · Ekleyen: ' + Utils.escapeHtml(it.ekleyen || 'Yönetim') + '</div>' +
        '  </div>' +
        '  <div class="btn-group-wrap" style="flex-shrink:0;max-width:210px;justify-content:flex-end;">' +
        '    <button class="btn btn-outline btn-xs" onclick="App.copyBoardWhatsApp(\'' + Utils.escapeHtml(it.id) + '\')">WA Kopyala</button>' +
        '    <button class="btn btn-outline btn-xs" onclick="App.handleTogglePinAnnouncement(\'' + Utils.escapeHtml(it.id) + '\', ' + (!it.sabitli) + ')">' + (it.sabitli ? 'Sabiti Kaldır' : 'Sabitle') + '</button>' +
        '    <button class="btn btn-danger btn-xs" onclick="App.handleDeleteAnnouncement(\'' + Utils.escapeHtml(it.id) + '\')">Sil</button>' +
        '  </div>' +
        '</div>'
      );
    }).join('');

    return (
      '<div class="card">' +
      '  <h3>📢 Yeni Duyuru, Gönüllü Teşekkür veya Komşuluk İlanı Yayınla</h3>' +
      '  <p class="muted small-txt" style="margin:4px 0 12px;">Gönüllü iş yapan komşuları onure etmek, genel duyuru yapmak veya taziye / düğün / geçmiş olsun paylaşmak için aşağıdan kategori seçip yayınlayın. <em>(Not: Taziye, hastalık, düğün veya teşekkür paylaşımlarında ilgili komşumuzun/ailenin rızası dahilinde yayın yapınız.)</em></p>' +
      '  <form onsubmit="App.handleAddAnnouncement(event)">' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Etiket / Kategori</label><select name="kategori" class="input-select" required>' +
      '        <option value="tesekkur">🌟 Teşekkür / Gönüllü Emek</option>' +
      '        <option value="duyuru">📢 Genel Duyuru (Kesinti, Bakım, Toplantı)</option>' +
      '        <option value="taziye">🕊️ Taziye / Başsağlığı</option>' +
      '        <option value="dugun">💐 Düğün / Nişan / Doğum Kutlaması</option>' +
      '        <option value="gecmis_olsun">💚 Hastalık / Geçmiş Olsun</option>' +
      '      </select></div>' +
      '      <div class="form-group"><label>Tarih</label><input name="tarih" type="date" class="input-text" value="' + Utils.todayStr() + '" required></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Başlık</label><input name="baslik" type="text" class="input-text" placeholder="Örn: Bahçe düzenlemesi için teşekkürler / Su kesintisi duyurusu" required></div>' +
      '      <div class="form-group"><label>Teşekkür Edilen / İlgili Kişi veya Daire (İsteğe Bağlı)</label><input name="ilgili_kisi" type="text" class="input-text" placeholder="Örn: Daire 12 / Tüm Sakinlerimiz"></div>' +
      '    </div>' +
      '    <div class="form-group"><label>Duyuru / Teşekkür Metni</label><textarea name="icerik" rows="3" class="input-text" placeholder="Detaylı mesajı buraya yazınız..." required></textarea></div>' +
      '    <div class="form-group" style="display:flex;align-items:center;gap:8px;">' +
      '      <input id="ann-pin-cb" name="sabitli" type="checkbox" style="width:18px;height:18px;">' +
      '      <label for="ann-pin-cb" style="margin:0;cursor:pointer;">Panonun en üstünde sabitle</label>' +
      '    </div>' +
      '    <div class="form-group" style="display:flex;align-items:center;gap:8px;">' +
      '      <input id="ann-cal-cb" name="takvime_ekle" type="checkbox" style="width:18px;height:18px;">' +
      '      <label for="ann-cal-cb" style="margin:0;cursor:pointer;">Seçilen tarihte Canlı Bina Takvimine de otomatik ekle</label>' +
      '    </div>' +
      '    <button type="submit" class="btn btn-primary">Panoda Yayınla</button>' +
      '  </form>' +
      '</div>' +

      '<div class="card list-card">' +
      '  <div class="card-header"><h3>Yayındaki Duyurular & Teşekkürler (' + items.length + ')</h3></div>' +
      (listHtml || '<p class="muted pad">Henüz pano paylaşımı eklenmemiş.</p>') +
      '</div>'
    );
  }


  /** Telefon bildirimlerinin ne zaman gideceği (Ayarlar tablosundaki BILDIRIM_* anahtarları). */
  function renderBildirimAyarlari(st) {
    const mod = st.BILDIRIM_HATIRLAT || 'evet';
    const duyuru = st.BILDIRIM_DUYURU !== 'hayir';
    const saat = Number(st.BILDIRIM_SAAT || 10);
    const secenek = function (deger, yazi, secili) {
      return '<option value="' + deger + '"' + (secili ? ' selected' : '') + '>' + yazi + '</option>';
    };
    let saatler = '';
    for (let s = 8; s <= 21; s++) saatler += secenek(String(s), String(s).padStart(2, '0') + ':00', s === saat);
    return (
      '<div class="card">' +
      '  <div class="card-header"><div><h3>Telefon Bildirimleri</h3><p class="muted small-txt">Sakinlerin telefonuna ne zaman bildirim gideceğini seçin. Ödeme onayı, arıza yanıtı ve yetkililere giden yeni ödeme/arıza bildirimleri her zaman anında gider.</p></div></div>' +
      (st.BILDIRIM_KURULU === 'evet' ? '' : '<p class="text-danger small-txt" style="margin-bottom:10px;">Bildirim sunucusu henüz kurulmadı; ayarlar kurulumdan sonra geçerli olur.</p>') +
      '  <form onsubmit="App.handleSaveSettings(event)">' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Borç hatırlatması</label><select name="BILDIRIM_HATIRLAT" class="input-select">' +
      secenek('evet', 'Son ödeme günlerinde (3 gün kala ve gün geçince) — önerilen', mod === 'evet') +
      secenek('haftalik', 'Haftada bir (her Pazartesi, borcu olana)', mod === 'haftalik') +
      secenek('gunluk', 'Her gün (borcu olana)', mod === 'gunluk') +
      secenek('hayir', 'Kapalı (otomatik hatırlatma yok)', mod === 'hayir') +
      '      </select></div>' +
      '      <div class="form-group"><label>Gönderim saati</label><select name="BILDIRIM_SAAT" class="input-select">' + saatler + '</select></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Yeni duyuru, anket, fatura ve borç eklenince herkese bildirim</label><select name="BILDIRIM_DUYURU" class="input-select">' +
      secenek('evet', 'Açık — eklendiği anda gider', duyuru) +
      secenek('hayir', 'Kapalı', !duyuru) +
      '      </select></div>' +
      '    </div>' +
      '    <p class="muted small-txt" style="margin:0 0 10px;">Hatırlatma kapalı değilse, yeni ayın aidatı açıldığında herkese bir kez "aidat açıldı" bildirimi de gider. Bildirimlerde borç tutarı yazmaz.</p>' +
      '    <button type="submit" class="btn btn-primary btn-sm">Bildirim Ayarlarını Kaydet</button>' +
      '  </form>' +
      '</div>'
    );
  }

  function renderThemeAndNotificationsTab(dash) {
    const st = dash.settings || {};
    const curTheme = st.TEMA_KODU || 'bogaz_lacivert';
    const curLogo = st.LOGO_KODU || 'apartman';
    const customLogo = st.OZEL_LOGO_URL || '';
    const siteName = st.SITE_ADI || 'Aydıncı Sitesi';

    const themeCards = Object.keys(Themes.PALETTES).map(function (key) {
      const p = Themes.PALETTES[key];
      const active = key === curTheme;
      return (
        '<button type="button" class="theme-swatch-card ' + (active ? 'active' : '') + '" onclick="App.handleSelectTheme(\'' + key + '\')">' +
        '  <div class="swatch-strip">' +
        '    <span style="background:' + p.vars['--navy-900'] + ';flex:2;"></span>' +
        '    <span style="background:' + p.vars['--navy-700'] + ';flex:1;"></span>' +
        '    <span style="background:' + p.vars['--accent'] + ';flex:0.7;"></span>' +
        '    <span style="background:' + p.vars['--bg'] + ';flex:0.8;"></span>' +
        '  </div>' +
        '  <div class="swatch-title">' + Utils.escapeHtml(p.name) + (active ? ' ✓' : '') + '</div>' +
        '  <div class="swatch-desc">' + Utils.escapeHtml(p.desc) + '</div>' +
        '</button>'
      );
    }).join('');

    const logoCards = Object.keys(Themes.LOGOS).map(function (key) {
      const l = Themes.LOGOS[key];
      const active = key === curLogo;
      const preview = (key === 'ozel' && !customLogo)
        ? '<span class="logo-empty-box">Görsel Yok</span>'
        : Themes.getLogoHtml(key, curTheme, customLogo, 44);
      return (
        '<button type="button" class="logo-picker-card ' + (active ? 'active' : '') + '" onclick="App.handleSelectLogo(\'' + key + '\')">' +
        '  <div class="logo-picker-preview">' + preview + '</div>' +
        '  <div class="swatch-title">' + Utils.escapeHtml(l.name) + (active ? ' ✓' : '') + '</div>' +
        '  <div class="swatch-desc">' + Utils.escapeHtml(l.desc) + '</div>' +
        '</button>'
      );
    }).join('');

    const currentApiUrl = Api.getEffectiveApiUrl();

    return (
      '<div class="card">' +
      '  <div class="card-header"><div><h3>1. Renk Teması Seçimi (5 Kurumsal Palet)</h3><p class="muted small-txt">Seçtiğiniz tema tüm sakinlerin ekranında, grafiklerde ve vektör logoda anında uygulanır.</p></div></div>' +
      '  <div class="theme-grid">' + themeCards + '</div>' +
      '</div>' +

      '<div class="card">' +
      '  <div class="card-header"><div><h3>2. Site Logosu Seçimi (Renkten Bağımsız)</h3><p class="muted small-txt">Hazır 4 vektör logodan birini seçin veya kendi özel site logonuzu yükleyin.</p></div></div>' +
      '  <div class="logo-grid">' + logoCards + '</div>' +
      '  <form class="inline-form" style="margin-top:14px;padding-top:14px;border-top:1px solid var(--border);" onsubmit="App.handleUploadCustomLogo(event)">' +
      '    <input name="foto" type="file" accept="image/*" class="input-file" style="max-width:320px;" required>' +
      '    <button type="submit" class="btn btn-outline btn-sm">Özel Logo Yükle ve Aktifleştir</button>' +
      '  </form>' +
      '</div>' +

      renderBildirimAyarlari(st) +

      '<div class="card">' +
      '  <div class="card-header"><div><h3>3. Aidat Otomasyonu & Uygulama Adresi</h3><p class="muted small-txt">Faturalar her ay elle girilir; aidat kendiliğinden açılabilir.</p></div></div>' +
      '  <form onsubmit="App.handleSaveSettings(event)">' +
      '    <div class="form-row">' +
      '      <div class="form-group"><label>Her ayın başında aidat kendiliğinden açılsın</label><select name="OTOMATIK_AY" class="input-select">' +
      '        <option value="evet"' + (st.OTOMATIK_AY !== 'hayir' ? ' selected' : '') + '>Açık</option>' +
      '        <option value="hayir"' + (st.OTOMATIK_AY === 'hayir' ? ' selected' : '') + '>Kapalı</option>' +
      '      </select></div>' +
      '    </div>' +
      '    <div class="form-row">' +
      '    <div class="form-group"><label>Canlı Web Uygulaması Adresi (WhatsApp mesajlarındaki link)</label><input name="PWA_URL" type="url" class="input-text" placeholder="https://kullanici.github.io/aydinci-sitesi/" value="' + Utils.escapeHtml(st.PWA_URL || Utils.getBaseUrl()) + '"></div>' +
      '    <button type="submit" class="btn btn-primary btn-sm">Kaydet</button>' +
      '  </form>' +

      '  <hr class="sep">' +
      '  <div class="privacy-box">' +
      '    <strong>4. Yasal Hatırlatma & İcra Takibi Eşiği Ayarları (634 sayılı KMK m. 20)</strong>' +
      '    <p class="muted small-txt" style="margin:4px 0 12px;">Günü geçen ödemelerde sakinlere gösterilen teşvik edici yasal bilgilendirme ve icra eşiği ayarları:</p>' +
      '    <form onsubmit="App.handleSaveSettings(event)">' +
      '      <div class="form-row">' +
      '        <div class="form-group"><label>İcra Takibi Uyarı Eşiği (Dönem Sayısı)</label><input name="ICRA_ESIK_AY" type="number" min="1" max="12" class="input-text" value="' + Utils.escapeHtml(st.ICRA_ESIK_AY || '3') + '"></div>' +
      '        <div class="form-group"><label>KMK m.20 Aylık Gecikme Tazminatı Oranı (%)</label><input name="GECIKME_TAZMINATI_ORANI" type="number" min="0" max="20" step="0.5" class="input-text" value="' + Utils.escapeHtml(st.GECIKME_TAZMINATI_ORANI || '5') + '"></div>' +
      '      </div>' +
      '      <div class="form-group"><label>Daire Ekranında Gösterilecek Yasal Bilgilendirme Metni</label><textarea name="YASAL_UYARI_METNI" rows="2" class="input-text">' + Utils.escapeHtml(st.YASAL_UYARI_METNI || '') + '</textarea></div>' +
      '      <button type="submit" class="btn btn-primary btn-sm">Yasal Ayarları Kaydet</button>' +
      '    </form>' +
      '  </div>' +

      '  <div class="privacy-box" style="margin-bottom:0;">' +
      '    <strong>Hızlı API Bağlantısı (Tek Tıkla Canlıya Geçiş Testi)</strong>' +
      '    <p class="muted small-txt" style="margin:4px 0 10px;">Google Apps Script Web App adresinizi buradan kaydederek anında canlı veritabanına bağlanabilirsiniz. (Tüm sakinler için kalıcı olarak <code>js/config.js</code> içine de yapıştırın.)</p>' +
      '    <form class="inline-form" onsubmit="App.handleSaveApiOverride(event)">' +
      '      <input name="api_url" type="url" class="input-text" placeholder="https://script.google.com/macros/s/.../exec" value="' + Utils.escapeHtml(currentApiUrl) + '">' +
      '      <button type="submit" class="btn btn-outline btn-sm">Bağlan</button>' +
      '    </form>' +
      '  </div>' +
      '</div>'
    );
  }

  return { renderAdminDashboard, buildAutoPersonalWaMessage, computeAdminOverdueSummary };
})();
