window.Api = (function () {
  const DEMO_KEY = 'aydinci_demo_db_v10';
  const API_OVERRIDE_KEY = 'aydinci_api_url_override_v5';
  const CACHE_KEY = 'aydinci_public_cache_v2';

  const RAW_APARTMENTS = [
    [0,  'Zemin Kat', 'BİNA GÖREVLİSİ (ÖRNEK)', '', true, '05000000000'],
    [1,  'Zemin Kat', 'ÖRNEK SAKİN 1', '', false, ''],
    [2,  'Zemin Kat', 'ÖRNEK SAKİN 2', '', false, ''],
    [3,  'Zemin Kat', 'ÖRNEK SAKİN 3', '', false, ''],
    [4,  '1. Kat',    'ÖRNEK SAKİN 4', '', false, ''],
    [5,  '1. Kat',    'ÖRNEK SAKİN 5', '', false, ''],
    [6,  '1. Kat',    'ÖRNEK SAKİN 6', '', false, ''],
    [7,  '1. Kat',    'ÖRNEK SAKİN 7', '', false, ''],
    [8,  '2. Kat',    'ÖRNEK SAKİN 8', '', false, ''],
    [9,  '2. Kat',    'ÖRNEK SAKİN 9', '', false, ''],
    [10, '2. Kat',    'ÖRNEK SAKİN 10', '', false, ''],
    [11, '2. Kat',    'ÖRNEK SAKİN 11', '', false, ''],
    [12, '3. Kat',    'ÖRNEK SAKİN 12', '', false, ''],
    [13, '3. Kat',    'ÖRNEK SAKİN 13', '', false, ''],
    [14, '3. Kat',    'ÖRNEK SAKİN 14', '', false, ''],
    [15, '3. Kat',    'ÖRNEK SAKİN 15', '', false, ''],
    [16, '4. Kat',    'ÖRNEK SAKİN 16', '', false, ''],
    [17, '4. Kat',    'ÖRNEK SAKİN 17', '', false, ''],
    [18, '4. Kat',    'ÖRNEK SAKİN 18', '', false, ''],
    [19, '4. Kat',    'ÖRNEK SAKİN 19', '', false, ''],
    [20, '5. Kat',    'ÖRNEK SAKİN 20', '', false, ''],
    [21, '5. Kat',    'ÖRNEK SAKİN 21', '', false, ''],
    [22, '5. Kat',    'ÖRNEK SAKİN 22', '', false, ''],
    [23, '5. Kat',    'ÖRNEK SAKİN 23', '', false, ''],
    [24, '6. Kat',    'ÖRNEK SAKİN 24', '', false, ''],
    [25, '6. Kat',    'ÖRNEK SAKİN 25', '', false, ''],
    [26, '6. Kat',    'ÖRNEK SAKİN 26', '', false, ''],
    [27, '6. Kat',    'ÖRNEK SAKİN 27', '', false, ''],
    [28, '7. Kat',    'ÖRNEK SAKİN 28', '', false, ''],
    [29, '7. Kat',    'ÖRNEK SAKİN 29', '', false, ''],
    [30, '7. Kat',    'ÖRNEK SAKİN 30', '', false, ''],
    [31, '7. Kat',    'ÖRNEK SAKİN 31', '', false, ''],
    [32, '8. Kat',    'ÖRNEK SAKİN 32', '', false, ''],
    [33, '8. Kat',    'ÖRNEK SAKİN 33', '', false, ''],
    [34, '8. Kat',    'ÖRNEK SAKİN 34', '', false, ''],
    [35, '8. Kat',    'ÖRNEK SAKİN 35', '', false, ''],
    [36, '9. Kat',    'ÖRNEK SAKİN 36', '', false, ''],
    [37, '9. Kat',    'ÖRNEK SAKİN 37', '', false, ''],
    [38, '9. Kat',    'ÖRNEK SAKİN 38', '', false, ''],
    [39, '9. Kat',    '', '', false, ''],
    [40, '10. Kat',   'ÖRNEK SAKİN 40', '', false, ''],
    [41, '10. Kat',   'ÖRNEK SAKİN 41', '', false, ''],
    [42, '10. Kat',   'ÖRNEK SAKİN 42', '', false, ''],
    [43, '10. Kat',   'ÖRNEK SAKİN 43', '', false, ''],
    [44, '11. Kat',   'ÖRNEK SAKİN 44', '', false, ''],
    [45, '11. Kat',   'ÖRNEK SAKİN 45', '', false, ''],
    [46, '11. Kat',   'ÖRNEK SAKİN 46', '', false, ''],
    [47, '11. Kat',   'ÖRNEK SAKİN 47', '', false, ''],
    [48, '12. Kat',   'ÖRNEK SAKİN 48', '', false, ''],
    [49, '12. Kat',   'ÖRNEK SAKİN 49', '', false, ''],
    [50, '12. Kat',   'ÖRNEK SAKİN 50', '', false, ''],
    [51, '12. Kat',   'ÖRNEK SAKİN 51', '', false, '']
  ];

  function getEffectiveApiUrl() {
    const cfgUrl = (window.APP_CONFIG && window.APP_CONFIG.API_URL) ? window.APP_CONFIG.API_URL.trim() : '';
    if (cfgUrl.length > 10) return cfgUrl;
    const saved = (localStorage.getItem(API_OVERRIDE_KEY) || '').trim();
    return saved.length > 10 ? saved : '';
  }

  function setApiOverride(url) {
    const clean = String(url || '').trim();
    if (clean) localStorage.setItem(API_OVERRIDE_KEY, clean);
    else localStorage.removeItem(API_OVERRIDE_KEY);
    clearCache();
  }

  function isDemo() {
    return !getEffectiveApiUrl();
  }

  function initDemoDb() {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      try { return JSON.parse(raw); } catch (e) {}
    }
    const apartments = RAW_APARTMENTS.map(function (r) {
      const numStr = String(r[0]).padStart(2, '0');
      return {
        daire_no: r[0],
        kat: r[1],
        sakin_adi: r[2],
        ev_sahibi_adi: '',
        muaf: r[4],
        telefon: r[5],
        ev_sahibi_tel: '',
        pin: '10' + numStr,
        token: 'demo-daire-' + r[0],
        ev_sahibi_token: 'demo-malik-' + r[0],
        kvkk_onay_tarihi: r[0] === 28 ? '2026-11-01 10:00:00' : '',
        onceki_devir_borc: 0
      };
    });

    const periods = [
      { donem: '2026-12', aidat_tutari: 750, isinma_tutari: 1650, demirbas_tutari: 0, demirbas_aciklama: '', son_odeme_gunu: '15', olusturma_tarihi: '2026-11-29 09:00:00' },
      { donem: '2026-11', aidat_tutari: 750, isinma_tutari: 1450, demirbas_tutari: 0, demirbas_aciklama: '', son_odeme_gunu: '15', olusturma_tarihi: '2026-11-01 09:00:00' },
      { donem: '2026-10', aidat_tutari: 750, isinma_tutari: 850, demirbas_tutari: 250, demirbas_aciklama: 'Çatı oluk bakımı', son_odeme_gunu: '15', olusturma_tarihi: '2026-10-01 09:00:00' },
      { donem: '2026-09', aidat_tutari: 750, isinma_tutari: 0, demirbas_tutari: 0, demirbas_aciklama: '', son_odeme_gunu: '15', olusturma_tarihi: '2026-09-01 09:00:00' }
    ];

    const chargeItems = [
      { id: 'KL-12-1', donem: '2026-12', kalem_turu: 'Aidat', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Aralık ayı sabit apartman aidatı', toplam_tutar: 38250, daire_basi_tutar: 750, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-29 09:00:00' },
      { id: 'KL-12-2', donem: '2026-12', kalem_turu: 'Doğalgaz Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Merkezi kazan Aralık dönemi doğalgaz payı', toplam_tutar: 71380, daire_basi_tutar: 1400, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-29 09:05:00' },
      { id: 'KL-12-3', donem: '2026-12', kalem_turu: 'Elektrik Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ortak alan, asansör ve hidrofor elektriği', toplam_tutar: 8650, daire_basi_tutar: 170, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-29 09:06:00' },
      { id: 'KL-12-4', donem: '2026-12', kalem_turu: 'Su Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ortak alan ve bahçe su faturası', toplam_tutar: 4060, daire_basi_tutar: 80, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-29 09:07:00' },
      { id: 'KL-11-1', donem: '2026-11', kalem_turu: 'Aidat', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Kasım ayı sabit apartman aidatı', toplam_tutar: 38250, daire_basi_tutar: 750, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-01 09:00:00' },
      { id: 'KL-11-2', donem: '2026-11', kalem_turu: 'Doğalgaz Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Kasım dönemi merkezi doğalgaz faturası', toplam_tutar: 63720, daire_basi_tutar: 1250, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-01 09:05:00' },
      { id: 'KL-11-3', donem: '2026-11', kalem_turu: 'Elektrik Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ortak alan ve asansör elektrik faturası', toplam_tutar: 7130, daire_basi_tutar: 140, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-01 09:06:00' },
      { id: 'KL-11-4', donem: '2026-11', kalem_turu: 'Su Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ortak alan su faturası', toplam_tutar: 3040, daire_basi_tutar: 60, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-01 09:07:00' },
      { id: 'KL-10-1', donem: '2026-10', kalem_turu: 'Aidat', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ekim ayı sabit apartman aidatı', toplam_tutar: 38250, daire_basi_tutar: 750, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-10-01 09:00:00' },
      { id: 'KL-10-2', donem: '2026-10', kalem_turu: 'Doğalgaz Faturası', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ekim ayı ısınma başlangıç faturası', toplam_tutar: 43310, daire_basi_tutar: 850, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-10-01 09:05:00' },
      { id: 'KL-10-3', donem: '2026-10', kalem_turu: 'Demirbaş', gider_tipi: 'Demirbaş (Ev Sahibi)', aciklama: 'Çatı oluk bakımı ve su yalıtımı', toplam_tutar: 12720, daire_basi_tutar: 250, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-10-01 09:08:00' },
      { id: 'KL-09-1', donem: '2026-09', kalem_turu: 'Aidat', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Eylül ayı sabit apartman aidatı', toplam_tutar: 38250, daire_basi_tutar: 750, bolunen_daire: 51, son_odeme_gunu: '15', ekleyen: 'Yönetim', olusturma_tarihi: '2026-09-01 09:00:00' }
    ];

    const payments = [];
    apartments.forEach(function (d) {
      if (d.muaf) return;
      // Eylül 2026: Daire 39 ve 44 hariç herkes ödemiş
      if (d.daire_no !== 39 && d.daire_no !== 44) {
        payments.push({
          id: 'OD-09-' + d.daire_no, daire_no: d.daire_no, donem: '2026-09',
          tur: 'Aidat', tutar: 750, odeme_tarihi: '2026-09-12',
          yontem: 'Havale/EFT', aciklama: 'Daire ' + d.daire_no + ' Eylül ödemesi',
          dekont_url: '', durum: 'onaylandi', kaydeden: 'Yönetim', olusturma_tarihi: '2026-09-12 11:00:00'
        });
      }
      // Ekim 2026: Daire 19, 39, 44 hariç herkes ödemiş
      if (d.daire_no !== 19 && d.daire_no !== 39 && d.daire_no !== 44) {
        payments.push({
          id: 'OD-10-' + d.daire_no, daire_no: d.daire_no, donem: '2026-10',
          tur: 'Aidat + Isınma + Demirbaş', tutar: 1850, odeme_tarihi: '2026-10-11',
          yontem: 'Havale/EFT', aciklama: 'Daire ' + d.daire_no + ' Ekim ödemesi',
          dekont_url: '', durum: 'onaylandi', kaydeden: 'Yönetim', olusturma_tarihi: '2026-10-11 14:20:00'
        });
      }
      // Kasım 2026: 43 tam, 3 kısmi (14, 23, 37), 5 ödemedi (11, 22, 33, 39, 44)
      if (d.daire_no % 11 === 0) {
        // ödemedi (Daire 44 böylece 3 dönem üst üste ödenmemiş -> İcra Eşiği testi!)
      } else if (d.daire_no === 14 || d.daire_no === 23 || d.daire_no === 37) {
        payments.push({
          id: 'OD-11-' + d.daire_no, daire_no: d.daire_no, donem: '2026-11',
          tur: 'Aidat (Kısmi)', tutar: 1000, odeme_tarihi: '2026-11-12',
          yontem: 'Havale/EFT', aciklama: 'Kısmi ödeme (1.200 TL eksik)',
          dekont_url: '', durum: 'onaylandi', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-12 11:10:00'
        });
      } else if (d.daire_no !== 39) {
        payments.push({
          id: 'OD-11-' + d.daire_no, daire_no: d.daire_no, donem: '2026-11',
          tur: 'Aidat + Isınma', tutar: 2200, odeme_tarihi: '2026-11-10',
          yontem: 'Havale/EFT', aciklama: 'Daire ' + d.daire_no + ' Kasım ödemesi',
          dekont_url: '', durum: 'onaylandi', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-10 16:00:00'
        });
      }
      // Aralık 2026 (Yaklaşan): 8 erken ödeyen daire
      if (d.daire_no >= 1 && d.daire_no <= 8) {
        payments.push({
          id: 'OD-12-' + d.daire_no, daire_no: d.daire_no, donem: '2026-12',
          tur: 'Aidat + Isınma', tutar: 2400, odeme_tarihi: '2026-11-30',
          yontem: 'Havale/EFT', aciklama: 'Aralık erken ödeme',
          dekont_url: '', durum: 'onaylandi', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-30 10:00:00'
        });
      }
    });
    // 1 adet onay bekleyen örnek bildirim
    payments.push({
      id: 'OD-BEK-11', daire_no: 11, donem: '2026-11', tur: 'Aidat + Isınma', tutar: 2200,
      odeme_tarihi: '2026-11-29', yontem: 'Havale/EFT', aciklama: 'Daire 11 - Kasım Aidat ve Isınma',
      dekont_url: '', durum: 'onay_bekliyor', kaydeden: 'Daire 11', olusturma_tarihi: '2026-11-29 18:45:00'
    });

    const expenses = [
      { id: 'GD-1', donem: '2026-11', tarih: '2026-11-22', kategori: 'Merkezi Doğalgaz', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Kasım ayı merkezi kazan doğalgaz faturası', tutar: 68400, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-22 10:00:00' },
      { id: 'GD-2', donem: '2026-11', tarih: '2026-11-18', kategori: 'Görevli Maaş & SGK', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Bina görevlisi aylık maaş ve SGK primi', tutar: 27500, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-18 11:30:00' },
      { id: 'GD-3', donem: '2026-11', tarih: '2026-11-16', kategori: 'Ortak Elektrik', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Asansör, merdiven ve hidrofor ortak elektrik faturası', tutar: 6250, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-16 14:15:00' },
      { id: 'GD-4', donem: '2026-11', tarih: '2026-11-14', kategori: 'Asansör Bakım', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Çift asansör aylık periyodik bakım faturası', tutar: 4200, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-14 09:40:00' },
      { id: 'GD-5', donem: '2026-11', tarih: '2026-11-08', kategori: 'Temizlik & Sarf', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ortak alan temizlik malzemeleri ve sensörlü ampul', tutar: 1850, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-08 16:00:00' },
      { id: 'GD-6', donem: '2026-10', tarih: '2026-10-25', kategori: 'Merkezi Doğalgaz', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Ekim ayı doğalgaz faturası', tutar: 39200, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-10-25 10:00:00' },
      { id: 'GD-7', donem: '2026-10', tarih: '2026-10-20', kategori: 'Görevli Maaş & SGK', gider_tipi: 'İşletme (Kiracı/Sakin)', aciklama: 'Görevli maaş ve SGK primi', tutar: 27500, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-10-20 11:00:00' },
      { id: 'GD-8', donem: '2026-10', tarih: '2026-10-15', kategori: 'Demirbaş / Onarım', gider_tipi: 'Demirbaş (Ev Sahibi)', aciklama: 'Çatı oluk temizliği ve su yalıtım tamiri', tutar: 12400, fatura_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-10-15 13:00:00' }
    ];

    const bankStatements = [
      { id: 'EK-1', donem: '2026-11', banka_bakiyesi: 34500, notlar: 'Ziraat Bankası ortak bina hesabı Kasım kapanış özeti (Demo veri)', ekstre_url: '', kaydeden: 'Yönetim', olusturma_tarihi: '2026-11-30 12:00:00' }
    ];

    const plannedWorks = [
      { id: 'PL-1', baslik: 'Bina Giriş Kapısı Otomatik Kilit & Görüntülü Diafon Bakımı', aciklama: 'Giriş kapısı hidroliği değişimi ve 2 katın diafon bağlantısı yenilenecek.', tahmini_maliyet: 14500, teklifler: 'Firma A: 14.500 TL (2 yıl garanti) | Firma B: 16.800 TL', hedef_tarih: '2026-12-20', durum: 'Teklif Alınıyor', gider_tipi: 'Demirbaş (Ev Sahibi)', olusturma_tarihi: '2026-11-20 10:00:00' },
      { id: 'PL-2', baslik: 'Asansör Yıllık Periyodik Muayene (Yeşil Etiket)', aciklama: 'Makina Mühendisleri Odası yıllık periyodik kontrolü.', tahmini_maliyet: 7800, teklifler: 'Resmi Tarife: 7.800 TL', hedef_tarih: '2027-01-15', durum: 'Planlandı', gider_tipi: 'İşletme (Kiracı/Sakin)', olusturma_tarihi: '2026-11-24 14:00:00' }
    ];

    const complaints = [
      { id: 'SK-1', daire_no: 28, kategori: 'Ortak Alan / Aydınlatma', baslik: '7. Kat merdiven sensörü geç yanıyor', aciklama: 'Asansör çıkışındaki lamba bazen hiç yanmıyor, kontrol edilebilir mi?', foto_url: '', durum: 'inceleniyor', yanit: 'Görevli Görevli sensörü bugün kontrol edecek.', yanitlayan: 'Bina Görevlisi', olusturma_tarihi: '2026-11-28 19:15:00', guncelleme_tarihi: '2026-11-29 09:30:00' }
    ];

    const polls = [
      { id: 'AN-1', soru: 'Bina girişi kamera kayıt sistemi yenilensin mi?', secenekler_json: JSON.stringify(['Evet, 8 kameralı sisteme geçilsin (Teklif: 24.000 TL)', 'Mevcut sistem tamir edilerek devam edilsin (6.500 TL)', 'Genel kurulda görüşülsün']), durum: 'aktif', son_tarih: '2026-12-15', olusturan: 'Yönetim', olusturma_tarihi: '2026-11-25 10:00:00' }
    ];

    const votes = [
      { anket_id: 'AN-1', daire_no: 1, secenek_index: 0, oy_tarihi: '2026-11-26 11:00:00' },
      { anket_id: 'AN-1', daire_no: 5, secenek_index: 0, oy_tarihi: '2026-11-26 14:00:00' },
      { anket_id: 'AN-1', daire_no: 12, secenek_index: 1, oy_tarihi: '2026-11-27 18:00:00' }
    ];

    const documents = [
      { id: 'BG-1', tarih: '2026-11-01', kategori: 'Karar Defteri', baslik: '2026-2027 Dönemi Aidat ve Şeffaf Takip Sistemi Kararı', ozet: 'Kat Malikleri Kurulu kararı ile aylık aidat 750 TL, dijital şeffaf takip sistemine geçiş kabul edilmiştir.', belge_url: '', ekleyen: 'Yönetim' },
      { id: 'BG-2', tarih: '2026-01-18', kategori: 'Asansör Muayene', baslik: '2026 Yılı Asansör Yeşil Etiket Raporu', ozet: 'Her iki asansörün periyodik kontrolü kusursuz (Yeşil Etiket) olarak tamamlanmıştır.', belge_url: '', ekleyen: 'Yönetim' }
    ];

    const announcements = [
      {
        id: 'PN-1', tarih: '2026-11-29', kategori: 'tesekkur',
        baslik: 'Bina Bahçe Temizliği ve Giriş Aydınlatma Desteği İçin Teşekkürler',
        icerik: 'Hafta sonu bina bahçemizin budama, temizlik ve giriş sensörlerinin yenilenmesi işlerini tamamen gönüllü olarak üstlenen kıymetli komşularımıza Aydıncı Sitesi adına gönülden teşekkür ederiz.',
        ilgili_kisi: 'Gönüllü Katkı Veren Komşularımız (Örnek Teşekkür)',
        sabitli: true, durum: 'aktif', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-29 14:00:00'
      },
      {
        id: 'PN-2', tarih: '2026-11-28', kategori: 'duyuru',
        baslik: 'Aylık Asansör Periyodik Bakım Çalışması',
        icerik: '3 Aralık Perşembe günü 10:00–12:00 saatleri arasında asansör firmamız aylık rutin bakım yapacaktır. Bakım süresince asansörler sırayla kısa süreliğine devre dışı kalacaktır.',
        ilgili_kisi: 'Tüm Bina Sakinlerimiz',
        sabitli: true, durum: 'aktif', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-28 10:00:00'
      },
      {
        id: 'PN-3', tarih: '2026-11-25', kategori: 'dugun',
        baslik: 'Mutluluklar Dileriz — Düğün / Kutlama Duyurusu (Örnek)',
        icerik: 'Binamız sakinlerinden bir ailemizin evladının düğün merasimi vesilesiyle genç çiftimize bir ömür boyu mutluluklar dileriz. (Yönetim panelinden gerçek kutlama duyurusu ekleyebilirsiniz.)',
        ilgili_kisi: 'Örnek Kutlama Paylaşımı',
        sabitli: false, durum: 'aktif', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-25 18:00:00'
      },
      {
        id: 'PN-4', tarih: '2026-11-22', kategori: 'gecmis_olsun',
        baslik: 'Acil Şifalar Dileriz — Geçmiş Olsun (Örnek)',
        icerik: 'Rahatsızlık geçiren kıymetli komşumuza tüm Aydıncı Sitesi sakinleri adına geçmiş olsun dileklerimizi iletir, en kısa sürede sağlığına kavuşmasını temenni ederiz.',
        ilgili_kisi: 'Örnek Geçmiş Olsun Paylaşımı',
        sabitli: false, durum: 'aktif', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-22 11:00:00'
      },
      {
        id: 'PN-5', tarih: '2026-11-18', kategori: 'taziye',
        baslik: 'Başsağlığı ve Taziye Duyurusu (Örnek Şablon)',
        icerik: 'Vefat eden yakınları için acılı ailemize sabır ve başsağlığı dileriz. Taziye ve cenaze vakti bilgisi yönetim tarafından aile izniyle buradan paylaşılabilir.',
        ilgili_kisi: 'Örnek Taziye Şablonu',
        sabitli: false, durum: 'aktif', ekleyen: 'Yönetim', olusturma_tarihi: '2026-11-18 09:30:00'
      }
    ];

    const staffList = [
      { id: 'Y-SAHIP', ad_soyad: 'Sistem Sahibi', rol: 'sahip', pin: '1111', token: 'demo-sahip-1111', aktif: true, bitis_tarihi: '', ekleyen: 'Sistem', olusturma_tarihi: '2026-11-01 09:00:00' },
      { id: 'Y-YONETICI', ad_soyad: 'Aydıncı Sitesi Yönetimi', rol: 'yonetici', pin: '2222', token: 'demo-yonetici-2222', aktif: true, bitis_tarihi: '', ekleyen: 'Sistem Sahibi', olusturma_tarihi: '2026-11-01 09:00:00' },
      { id: 'Y-DENETCI', ad_soyad: 'Denetim Kurulu (Örnek)', rol: 'denetci', pin: '4444', token: 'demo-denetci-4444', aktif: true, bitis_tarihi: '2027-06-30', ekleyen: 'Sistem Sahibi', olusturma_tarihi: '2026-11-01 09:00:00' },
      { id: 'Y-GOREVLI', ad_soyad: 'Bina Görevlisi', rol: 'gorevli', pin: '5555', token: 'demo-gorevli-5555', aktif: true, bitis_tarihi: '', ekleyen: 'Sistem Sahibi', olusturma_tarihi: '2026-11-01 09:00:00' }
    ];

    const settings = {
      SITE_ADI: 'Aydıncı Sitesi',
      TEMA_KODU: 'bogaz_lacivert',
      LOGO_KODU: 'apartman',
      OZEL_LOGO_URL: '',
      PWA_URL: '',
      CALENDAR_ID: '',
      ICRA_ESIK_AY: '3',
      GECIKME_TAZMINATI_ORANI: '5',
      YASAL_UYARI_METNI: '634 sayılı Kat Mülkiyeti Kanunu m. 20 uyarınca son ödeme tarihini geçen ortak gider borçları için aylık %5 gecikme tazminatı ve yönetimce belirlenen süre (3 dönem) sonunda yasal icra takibi başlatma hakkı saklıdır.',
      WA_HUKUKI_NOT: Utils.DEFAULT_WA_LEGAL_NOTE,
      WA_ORTAK_SABLON: Utils.DEFAULT_WA_GROUP_TEMPLATE,
      WA_KISISEL_SABLON: Utils.DEFAULT_WA_PERSONAL_TEMPLATE,
      IBAN: 'TR00 0000 0000 0000 0000 0000 00',
      HESAP_SAHIBI: 'Aydıncı Sitesi Yönetimi',
      BANKA_ADI: 'Ziraat Bankası (Örnek)',
      VERGI_NO: '1234567890',
      BASLANGIC_KASA: '24500',
      SON_ODEME_GUNU: '15',
      GENEL_ODEME_GORUNUM: 'yildizli',
      GENEL_DAIRE_NO_GOSTER: 'evet',
      YONETICI_AD: 'Aydıncı Sitesi Yönetimi',
      YONETICI_TEL: '',
      GOREVLI_AD: 'Bina Görevlisi',
      GOREVLI_TEL: '0500 000 00 00',
      ASANSOR_TEL: '',
      BINA_KURALLARI: 'Çöp toplama: Her akşam 19:30 | Tadilat saatleri: Hafta içi 09:00-18:00 | Ortak alanlara eşya bırakılmaması rica olunur.',
      DUYURU_METNI: 'Aydıncı Sitesi şeffaf gelir-gider takip sistemine hoş geldiniz. Tüm bina faturalarını ve aidat durumunuzu buradan inceleyebilirsiniz.'
    };

    const logs = [
      { tarih: '2026-11-30 12:00:00', aktor: 'Sistem Sahibi', rol: 'sahip', islem: 'DEMO_BASLAT', detay: 'Önizleme veritabanı 52 daire ile oluşturuldu.' }
    ];

    const usageLogs = [
      { device_id: 'DEV-DEMO-28', daire_no: 28, sakin_adi: 'ÖRNEK SAKİN 28', rol_tipi: 'sakin', platform: 'iPhone (iOS)', pwa_kurulu: true, ntfy_kurulu: true, ilk_gorulme: '2026-11-25 10:15:00', kurulum_tarihi: '2026-11-25 10:17:00', son_gorulme: '2026-11-30 20:10:00', giris_sayisi: 14 },
      { device_id: 'DEV-DEMO-01', daire_no: 1, sakin_adi: 'ÖRNEK SAKİN 1', rol_tipi: 'sakin', platform: 'Android', pwa_kurulu: true, ntfy_kurulu: true, ilk_gorulme: '2026-11-26 18:20:00', kurulum_tarihi: '2026-11-26 18:22:00', son_gorulme: '2026-11-30 11:40:00', giris_sayisi: 6 },
      { device_id: 'DEV-DEMO-04', daire_no: 4, sakin_adi: 'ÖRNEK SAKİN 4', rol_tipi: 'sakin', platform: 'Android', pwa_kurulu: true, ntfy_kurulu: true, ilk_gorulme: '2026-11-26 21:05:00', kurulum_tarihi: '2026-11-26 21:06:00', son_gorulme: '2026-11-29 19:30:00', giris_sayisi: 4 },
      { device_id: 'DEV-DEMO-14', daire_no: 14, sakin_adi: 'ÖRNEK SAKİN 14', rol_tipi: 'sakin', platform: 'iPhone (iOS)', pwa_kurulu: true, ntfy_kurulu: false, ilk_gorulme: '2026-11-27 09:45:00', kurulum_tarihi: '2026-11-27 09:50:00', son_gorulme: '2026-11-29 14:15:00', giris_sayisi: 3 },
      { device_id: 'DEV-DEMO-22', daire_no: 22, sakin_adi: 'ÖRNEK SAKİN 22', rol_tipi: 'sakin', platform: 'Android', pwa_kurulu: false, ntfy_kurulu: true, ilk_gorulme: '2026-11-27 17:10:00', kurulum_tarihi: '', son_gorulme: '2026-11-28 20:00:00', giris_sayisi: 2 },
      { device_id: 'DEV-DEMO-40', daire_no: 40, sakin_adi: 'ÖRNEK SAKİN 40', rol_tipi: 'sakin', platform: 'Masaüstü', pwa_kurulu: false, ntfy_kurulu: false, ilk_gorulme: '2026-11-28 13:00:00', kurulum_tarihi: '', son_gorulme: '2026-11-28 13:05:00', giris_sayisi: 1 },
      { device_id: 'DEV-DEMO-49', daire_no: 49, sakin_adi: 'ÖRNEK SAKİN 49', rol_tipi: 'sakin', platform: 'iPhone (iOS)', pwa_kurulu: true, ntfy_kurulu: true, ilk_gorulme: '2026-11-29 10:00:00', kurulum_tarihi: '2026-11-29 10:01:00', son_gorulme: '2026-11-30 09:15:00', giris_sayisi: 5 },
      { device_id: 'DEV-DEMO-ANON', daire_no: '', sakin_adi: '', rol_tipi: 'ziyaretci', platform: 'Android', pwa_kurulu: true, ntfy_kurulu: true, ilk_gorulme: '2026-11-30 16:00:00', kurulum_tarihi: '2026-11-30 16:02:00', son_gorulme: '2026-11-30 16:02:00', giris_sayisi: 1 }
    ];

    const db = { apartments, periods, chargeItems, payments, expenses, bankStatements, plannedWorks, complaints, polls, votes, documents, announcements, staffList, settings, logs, usageLogs };
    saveDemoDb(db);
    return db;
  }

  function saveDemoDb(db) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(db));
  }

  function demoLog(db, aktor, rol, islem, detay) {
    db.logs.unshift({ tarih: new Date().toISOString().slice(0, 19).replace('T', ' '), aktor, rol, islem, detay });
  }

  function demoHatirlat(db, mesajlar) {
    const periods = db.periods.slice().sort(function (a, b) { return b.donem.localeCompare(a.donem); });
    const approved = db.payments.filter(function (o) { return o.durum === 'onaylandi'; });
    const today = Utils.todayStr();
    const defDue = Number(db.settings.SON_ODEME_GUNU || 15);
    const list = [];
    db.apartments.forEach(function (d) {
      if (d.muaf) return;
      const alloc = Utils.allocateForApartment(d, periods, approved);
      let borc = Number(d.onceki_devir_borc || 0), gecikmis = Number(alloc.devirKalan || 0), ay = gecikmis > 0 ? 1 : 0;
      periods.forEach(function (per) {
        const charge = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
        borc += charge;
        const missing = Math.max(0, charge - (alloc.paid[per.donem] || 0));
        if (missing > 0 && Utils.buildDueDate(per.donem, per.son_odeme_gunu || defDue) < today) { gecikmis += missing; ay++; }
      });
      const paid = approved.filter(function (o) { return o.daire_no === d.daire_no; }).reduce(function (s, o) { return s + Number(o.tutar || 0); }, 0);
      const kalan = Math.max(0, borc - paid);
      if (kalan <= 0) return;
      list.push({ daire_no: d.daire_no, sakin_adi: d.sakin_adi || '', telefon: d.telefon || '', ev_sahibi_tel: d.ev_sahibi_tel || '', kalan_borc: kalan, gecikmis: gecikmis, ay: ay,
        bekleyen: db.payments.some(function (o) { return o.daire_no === d.daire_no && o.durum === 'onay_bekliyor'; }) });
    });
    return { list: list, son_odeme: periods.length ? Utils.buildDueDate(periods[0].donem, periods[0].son_odeme_gunu || defDue) : '', mesajlar: mesajlar };
  }

  function beforeDemoReset(db, pay) {
    const ms = Number(String(pay.id).replace('OD-', ''));
    return db.logs.some(function (l) {
      const m = l.islem === 'DAIRE_KOD_YENILE' && String(l.detay).match(/^Daire (\d+) @(\d+)$/);
      if (!m || Number(m[1]) !== Number(pay.daire_no)) return false;
      return ms ? ms < Number(m[2]) : String(pay.olusturma_tarihi).slice(0, 10) < String(l.tarih).slice(0, 10);
    });
  }

  function demoRequest(action, payload) {
    const db = initDemoDb();
    const p = payload || {};

    if (action === 'public_data') {
      const chargeItems = (db.chargeItems || []).slice();
      const periods = db.periods.slice().sort(function (a, b) { return b.donem.localeCompare(a.donem); }).map(function (per) {
        return Object.assign({}, per, { kalemler: chargeItems.filter(function (ci) { return ci.donem === per.donem; }) });
      });
      const curM = Utils.currentMonthKey();
      const activeDonem = p.donem || (periods.some(function (x) { return x.donem === curM; }) ? curM : (periods[0] ? periods[0].donem : curM));
      const approved = db.payments.filter(function (o) { return o.durum === 'onaylandi'; });
      const basKasa = Number(db.settings.BASLANGIC_KASA || 0);
      const toplamGelir = approved.reduce(function (s, o) { return s + Number(o.tutar || 0); }, 0);
      const toplamGider = db.expenses.reduce(function (s, g) { return s + Number(g.tutar || 0); }, 0);
      const donemGelir = approved.filter(function (o) { return o.donem === activeDonem; }).reduce(function (s, o) { return s + Number(o.tutar || 0); }, 0);
      const donemGider = db.expenses.filter(function (g) { return g.donem === activeDonem; }).reduce(function (s, g) { return s + Number(g.tutar || 0); }, 0);

      const nonExempt = db.apartments.filter(function (d) { return !d.muaf; });
      const perObj = periods.find(function (x) { return x.donem === activeDonem; });
      const expected = perObj ? (Number(perObj.aidat_tutari || 0) + Number(perObj.isinma_tutari || 0) + Number(perObj.demirbas_tutari || 0)) : 0;

      const gorunum = String(db.settings.GENEL_ODEME_GORUNUM || 'yildizli').toLowerCase();
      const daireNoGoster = String(db.settings.GENEL_DAIRE_NO_GOSTER || 'evet').toLowerCase() === 'evet';

      let paidCount = 0, partialCount = 0, unpaidCount = 0;
      const matrix = [];
      nonExempt.forEach(function (d) {
        const alloc = Utils.allocateForApartment(d, periods, approved);
        const paid = alloc.paid[activeDonem] || 0;
        const devreden = periods.reduce(function (sum, per) {
          const charge = Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
          return per.donem < activeDonem ? sum + Math.max(0, charge - (alloc.paid[per.donem] || 0)) : sum;
        }, Number(alloc.devirKalan || 0));
        let st = 'bekliyor';
        if (expected > 0) {
          if (paid >= expected) { st = 'odedi'; paidCount++; }
          else if (paid > 0) { st = 'kismi'; partialCount++; }
          else { st = 'odemedi'; unpaidCount++; }
        }
        if (gorunum !== 'kapali') {
          const raw = d.sakin_adi || 'Boş Daire';
          matrix.push({
            daire_no: daireNoGoster ? d.daire_no : null,
            kat: daireNoGoster ? d.kat : '',
            etiket: gorunum === 'acik' ? raw : Utils.maskName(raw),
            tahakkuk: expected,
            odenen: paid,
            kalan: Math.max(0, expected - paid),
            devreden: devreden,
            durum: st
          });
        }
      });

      const monthMap = {};
      periods.forEach(function (per) { monthMap[per.donem] = { donem: per.donem, gelir: 0, gider: 0 }; });
      approved.forEach(function (o) {
        if (!monthMap[o.donem]) monthMap[o.donem] = { donem: o.donem, gelir: 0, gider: 0 };
        monthMap[o.donem].gelir += Number(o.tutar || 0);
      });
      db.expenses.forEach(function (g) {
        if (!monthMap[g.donem]) monthMap[g.donem] = { donem: g.donem, gelir: 0, gider: 0 };
        monthMap[g.donem].gider += Number(g.tutar || 0);
      });
      const monthlySeries = Object.keys(monthMap).sort().map(function (k) { return monthMap[k]; });
      const categoryTotals = {};
      db.expenses.forEach(function (g) {
        categoryTotals[g.kategori] = (categoryTotals[g.kategori] || 0) + Number(g.tutar || 0);
      });

      const publicPolls = db.polls.map(function (a) {
        const opts = JSON.parse(a.secenekler_json || '[]');
        const pv = db.votes.filter(function (v) { return v.anket_id === a.id; });
        return {
          id: a.id, soru: a.soru, secenekler: opts,
          oylar: opts.map(function (_, i) { return pv.filter(function (v) { return v.secenek_index === i; }).length; }),
          toplam_oy: pv.length, durum: a.son_tarih && a.son_tarih < Utils.todayStr() ? 'kapali' : a.durum, son_tarih: a.son_tarih
        };
      });

      return {
        settings: {
          site_adi: db.settings.SITE_ADI,
          tema_kodu: db.settings.TEMA_KODU || 'bogaz_lacivert',
          logo_kodu: db.settings.LOGO_KODU || 'apartman',
          ozel_logo_url: db.settings.OZEL_LOGO_URL || '',
          icra_esik_ay: Number(db.settings.ICRA_ESIK_AY || 3),
          gecikme_tazminati_orani: Number(db.settings.GECIKME_TAZMINATI_ORANI || 5),
          yasal_uyari_metni: db.settings.YASAL_UYARI_METNI || '',
          iban: db.settings.IBAN,
          hesap_sahibi: db.settings.HESAP_SAHIBI,
          banka_adi: db.settings.BANKA_ADI,
          vergi_no: db.settings.VERGI_NO,
          son_odeme_gunu: Number(db.settings.SON_ODEME_GUNU || 15),
          genel_odeme_gorunum: gorunum,
          genel_daire_no_goster: daireNoGoster,
          yonetici_ad: db.settings.YONETICI_AD,
          yonetici_tel: db.settings.YONETICI_TEL,
          gorevli_ad: db.settings.GOREVLI_AD,
          gorevli_tel: db.settings.GOREVLI_TEL,
          asansor_tel: db.settings.ASANSOR_TEL,
          bina_kurallari: db.settings.BINA_KURALLARI,
          duyuru_metni: db.settings.DUYURU_METNI
        },
        activeDonem, periods,
        summary: {
          guncel_kasa: basKasa + toplamGelir - toplamGider,
          toplam_gelir: toplamGelir, toplam_gider: toplamGider,
          donem_gelir: donemGelir, donem_gider: donemGider,
          toplam_daire: nonExempt.length, odeyen_daire: paidCount,
          kismi_daire: partialCount, odemeyen_daire: unpaidCount,
          beklenen_donem_tahsilat: expected * nonExempt.length,
          tahsilat_orani: nonExempt.length ? Math.round((paidCount / nonExempt.length) * 100) : 0
        },
        monthlySeries, categoryTotals,
        paymentMatrix: matrix,
        expenses: db.expenses,
        bankStatements: db.bankStatements,
        plannedWorks: db.plannedWorks,
        polls: publicPolls,
        documents: db.documents,
        announcements: (db.announcements || []).filter(function (a) { return a.durum === 'aktif'; }).slice().sort(function (a, b) {
          if (Boolean(a.sabitli) !== Boolean(b.sabitli)) return a.sabitli ? -1 : 1;
          return String(b.tarih || '').localeCompare(String(a.tarih || ''));
        })
      };
    }

    if (action === 'track_device') {
      const deviceId = String(p.device_id || '').trim();
      if (!deviceId) return { tracked: false };
      if (!db.usageLogs) db.usageLogs = [];
      let daireNo = '', sakinAdi = '', rolTipi = 'ziyaretci';
      if (p.token) {
        let d = db.apartments.find(function (x) { return x.token === p.token; });
        if (d) { daireNo = d.daire_no; sakinAdi = d.sakin_adi || ('Daire ' + d.daire_no); rolTipi = 'sakin'; }
        else {
          d = db.apartments.find(function (x) { return x.ev_sahibi_token === p.token; });
          if (d) { daireNo = d.daire_no; sakinAdi = d.ev_sahibi_adi || (d.sakin_adi + ' (Ev Sahibi)'); rolTipi = 'ev_sahibi'; }
        }
      }
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      const existing = db.usageLogs.find(function (x) { return x.device_id === deviceId; });
      const isPwa = Boolean(p.pwa_kurulu);
      const isNtfy = Boolean(p.ntfy_kurulu);
      if (existing) {
        if (daireNo !== '') { existing.daire_no = daireNo; existing.sakin_adi = sakinAdi; existing.rol_tipi = rolTipi; }
        if (p.platform) existing.platform = p.platform;
        if (isPwa) { existing.pwa_kurulu = true; if (!existing.kurulum_tarihi) existing.kurulum_tarihi = now; }
        if (isNtfy) existing.ntfy_kurulu = true;
        existing.son_gorulme = now;
        if (p.event_type === 'visit' || p.event_type === 'login') existing.giris_sayisi = Number(existing.giris_sayisi || 1) + 1;
      } else {
        db.usageLogs.unshift({
          device_id: deviceId, daire_no: daireNo, sakin_adi: sakinAdi, rol_tipi: rolTipi,
          platform: p.platform || 'Bilinmiyor', pwa_kurulu: isPwa, ntfy_kurulu: isNtfy,
          ilk_gorulme: now, kurulum_tarihi: isPwa ? now : '', son_gorulme: now, giris_sayisi: 1
        });
      }
      saveDemoDb(db);
      return { tracked: true };
    }

    function pinDene(anahtar, bul, basaridaSifirla) {
      const k = (db.kilit = db.kilit || {});
      const e = k[anahtar] || { n: 0, ilk: 0, bitis: 0 };
      if (e.bitis > Date.now()) throw new Error('Çok fazla hatalı deneme. ' + Math.ceil((e.bitis - Date.now()) / 60000) + ' dakika sonra tekrar deneyin.');
      const sonuc = bul();
      if (sonuc) {
        if (basaridaSifirla && k[anahtar]) { delete k[anahtar]; saveDemoDb(db); }
        return sonuc;
      }
      if (Date.now() - e.ilk > 600000) { e.n = 0; e.ilk = Date.now(); }
      e.n++;
      if (e.n >= 5) { e.bitis = Date.now() + 600000; e.n = 0; }
      k[anahtar] = e;
      saveDemoDb(db);
      throw new Error(e.bitis > Date.now() ? '5 kez hatalı şifre girildi. 10 dakika sonra tekrar deneyin.' : 'Şifre hatalı. Kalan deneme hakkı: ' + (5 - e.n));
    }

    const kurtar = (db.kurtarma = db.kurtarma || {});
const yeniPin = function () {
      const pin = String(p.yeni_pin || '').trim();
      if (!/^\d{4}$/.test(pin) || /^(\d)\1{3}$/.test(pin) || pin === '1234' || pin === '4321') throw new Error('4 rakamlı, kolay tahmin edilmeyen bir şifre seçin.');
      return pin;
    };
    const tanidik = function () {
      const no = Number(p.daire_no), r = kurtar[no];
      if (!r || !r.ilk_giris) throw new Error('Daire ' + no + ' için henüz hiç giriş yapılmamış. Size gönderilen linke veya daire QR kartınıza bir kez dokunun.');
      if (!p.cihaz || (r.anahtarlar || []).indexOf(p.cihaz) === -1) throw new Error('Bu telefon tanınmıyor. Daire QR kartınızı okutun, sonra "Şifremi Değiştir"e dokunun.');
      return no;
    };

    // Sunucudaki gibi: verilen şifre geçicidir, sakin kendi şifresini seçene kadar sorulur.
    const sifreSec = function (d) {
      const no = Number(d.daire_no), r = (kurtar[no] = kurtar[no] || {}), pin = yeniPin();
      if (!r.sifre_secildi && pin === String(d.pin)) throw new Error('Size verilen şifreden farklı bir şifre seçin.');
      d.pin = pin;
      r.sifre_secildi = new Date().toISOString();
    };

    function findDemoResident() {
      let d = null, subRole = 'sakin';
      if (p.token) {
        d = db.apartments.find(function (x) { return x.token === p.token; });
        if (!d) {
          d = db.apartments.find(function (x) { return x.ev_sahibi_token === p.token; });
          if (d) subRole = 'ev_sahibi';
        }
      } else if (p.daire_no !== undefined && p.pin) {
        d = pinDene('daire' + Number(p.daire_no), function () {
          return db.apartments.find(function (x) { return Number(x.daire_no) === Number(p.daire_no) && String(x.pin) === String(p.pin); });
        }, true);
      }
      if (!d) throw new Error('Daire giriş bilgisi hatalı. (Demo PIN örneği: Daire 28 -> 1028)');
      return { daire: d, subRole };
    }

if (action === 'forgot_check') { tanidik(); return { tanindi: true }; }

    if (action === 'forgot_reset') {
      const no = tanidik();
      const d = db.apartments.find(function (x) { return Number(x.daire_no) === no; });
      sifreSec(d);
      if (db.kilit) delete db.kilit['daire' + no];
      demoLog(db, 'Daire ' + no, 'sakin', 'SIFRE_KURTARMA', 'Şifre kayıtlı telefondan yenilendi.');
      saveDemoDb(db);
      return { token: d.token };
    }

    if (action === 'change_pin') {
      const auth = findDemoResident();
      if (auth.subRole !== 'sakin') throw new Error('Daire şifresini yalnızca daire sakini değiştirebilir.');
      sifreSec(auth.daire);
      if (db.kilit) delete db.kilit['daire' + auth.daire.daire_no];
      saveDemoDb(db);
      return { changed: true };
    }

    if (action === 'resident_login') {
      const auth = findDemoResident();
      const d = auth.daire;
      const dNoK = Number(d.daire_no);
let anahtar = '';
      if (auth.subRole === 'sakin') {
        const r = (kurtar[dNoK] = kurtar[dNoK] || {});
        const liste = r.anahtarlar || [];
        if (!p.cihaz || liste.indexOf(p.cihaz) === -1) {
          anahtar = 'c-' + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2);
          r.anahtarlar = liste.concat(anahtar).slice(-5);
          r.ilk_giris = r.ilk_giris || new Date().toISOString();
          saveDemoDb(db);
        }
      }
      const chargeItems = (db.chargeItems || []).slice().sort(function (a, b) {
        return b.donem.localeCompare(a.donem) || String(b.olusturma_tarihi).localeCompare(String(a.olusturma_tarihi));
      });
      const periods = db.periods.slice().sort(function (a, b) { return b.donem.localeCompare(a.donem); }).map(function (per) {
        return Object.assign({}, per, { kalemler: chargeItems.filter(function (ci) { return ci.donem === per.donem; }) });
      });
      const myPays = db.payments.filter(function (o) { return o.daire_no === d.daire_no; });
      const alloc = Utils.allocateForApartment(d, periods, myPays.filter(function (o) { return o.durum === 'onaylandi'; }));
      let toplamTahakkuk = d.muaf ? 0 : Number(d.onceki_devir_borc || 0);
      const ledger = periods.map(function (per) {
        const aidat = d.muaf ? 0 : Number(per.aidat_tutari || 0);
        const isinma = d.muaf ? 0 : Number(per.isinma_tutari || 0);
        const demirbas = d.muaf ? 0 : Number(per.demirbas_tutari || 0);
        const borc = aidat + isinma + demirbas;
        toplamTahakkuk += borc;
        const odenen = alloc.paid[per.donem] || 0;
        return {
          donem: per.donem, aidat, isinma, demirbas,
          demirbas_aciklama: per.demirbas_aciklama || '',
          son_odeme_gunu: per.son_odeme_gunu || '15',
          toplam_borc: borc, odenen, kalan: Math.max(0, borc - odenen),
          kalemler: d.muaf ? [] : (db.chargeItems || []).filter(function (ci) { return ci.donem === per.donem; })
        };
      });
      const toplamOdenen = myPays.filter(function (o) { return o.durum === 'onaylandi'; })
        .reduce(function (s, o) { return s + Number(o.tutar || 0); }, 0);

      return {
        cihaz_anahtari: anahtar,
        daire: {
          daire_no: d.daire_no, kat: d.kat, sakin_adi: d.sakin_adi || ('Daire ' + d.daire_no),
          pin: auth.subRole === 'sakin' ? String(d.pin) : '',
          sifre_degismeli: auth.subRole === 'sakin' && !(kurtar[dNoK] && kurtar[dNoK].sifre_secildi),
          ev_sahibi_adi: d.ev_sahibi_adi, muaf: d.muaf, sub_role: auth.subRole,
          token: auth.subRole === 'ev_sahibi' ? d.ev_sahibi_token : d.token,
          telefon: String((auth.subRole === 'sakin' ? d.telefon : d.ev_sahibi_tel) || ''),
          kvkk_onayli: Boolean(d.kvkk_onay_tarihi), kvkk_onay_tarihi: d.kvkk_onay_tarihi,
          onceki_devir_borc: Number(d.onceki_devir_borc || 0), devir_kalan: alloc.devirKalan
        },
        bakiye: {
          toplam_tahakkuk: toplamTahakkuk, toplam_odenen: toplamOdenen,
          kalan_borc: Math.max(0, toplamTahakkuk - toplamOdenen),
          fazla_odeme: Math.max(0, toplamOdenen - toplamTahakkuk)
        },
        ledger,
        payments: myPays.slice().reverse().map(function (o) {
          return beforeDemoReset(db, o) ? Object.assign({}, o, { dekont_url: '' }) : o;
        }),
        complaints: db.complaints.filter(function (c) { return c.daire_no === d.daire_no; }).reverse(),
        myVotes: db.votes.filter(function (v) { return v.daire_no === d.daire_no; })
      };
    }

    if (action === 'resident_onboard') {
      const auth = findDemoResident();
      if (auth.subRole === 'sakin') auth.daire.telefon = p.telefon; else auth.daire.ev_sahibi_tel = p.telefon;
      auth.daire.kvkk_onay_tarihi = new Date().toISOString().slice(0, 19).replace('T', ' ');
      demoLog(db, 'Daire ' + auth.daire.daire_no, auth.subRole, 'KVKK_ONAY', 'Aydınlatma metni onaylandı, telefon kaydedildi.');
      saveDemoDb(db);
      return { telefon: p.telefon };
    }

    if (action === 'resident_kvkk_accept') {
      const auth = findDemoResident();
      auth.daire.kvkk_onay_tarihi = new Date().toISOString().slice(0, 19).replace('T', ' ');
      demoLog(db, 'Daire ' + auth.daire.daire_no, auth.subRole, 'KVKK_ONAY', 'Aydınlatma metni onaylandı.');
      saveDemoDb(db);
      return { kvkk_onay_tarihi: auth.daire.kvkk_onay_tarihi };
    }

    if (action === 'resident_submit_payment') {
      const auth = findDemoResident();
      const id = 'OD-' + Date.now();
      db.payments.push({
        id, daire_no: auth.daire.daire_no, donem: p.donem || Utils.currentMonthKey(),
        tur: p.tur || 'Aidat + Isınma', tutar: Number(p.tutar || 0),
        odeme_tarihi: p.odeme_tarihi || Utils.todayStr(), yontem: p.yontem || 'Havale/EFT',
        aciklama: p.aciklama || 'Sakin bildirimi', dekont_url: p.foto_base64 || '',
        durum: 'onay_bekliyor', kaydeden: 'Daire ' + auth.daire.daire_no,
        olusturma_tarihi: new Date().toISOString().slice(0, 19).replace('T', ' ')
      });
      demoLog(db, 'Daire ' + auth.daire.daire_no, 'sakin', 'ODEME_BILDIRIMI', p.tutar + ' TL');
      saveDemoDb(db);
      return { id };
    }

    if (action === 'resident_submit_complaint') {
      const auth = findDemoResident();
      const id = 'SK-' + Date.now();
      const now = new Date().toISOString().slice(0, 19).replace('T', ' ');
      db.complaints.push({
        id, daire_no: auth.daire.daire_no, kategori: p.kategori || 'Arıza / Bakım',
        baslik: p.baslik, aciklama: p.aciklama || '', foto_url: p.foto_base64 || '',
        durum: 'acik', yanit: '', yanitlayan: '', olusturma_tarihi: now, guncelleme_tarihi: now
      });
      demoLog(db, 'Daire ' + auth.daire.daire_no, 'sakin', 'SIKAYET_ARIZA', p.baslik);
      saveDemoDb(db);
      return { id };
    }

    if (action === 'resident_vote') {
      const auth = findDemoResident();
      const anket = db.polls.find(function (x) { return x.id === p.anket_id; });
      if (!anket || anket.durum !== 'aktif' || (anket.son_tarih && anket.son_tarih < Utils.todayStr())) throw new Error('Bu anket oylamaya kapalı.');
      if (db.votes.find(function (v) { return v.anket_id === p.anket_id && v.daire_no === auth.daire.daire_no; })) {
        throw new Error('Bu ankette daireniz adına zaten oy kullanılmış.');
      }
      db.votes.push({ anket_id: p.anket_id, daire_no: auth.daire.daire_no, secenek_index: Number(p.secenek_index), oy_tarihi: Utils.todayStr() });
      saveDemoDb(db);
      return { voted: true };
    }

    function demoDefaultPerms(rol) {
      const out = {};
      (Utils.STAFF_PERMS || []).forEach(function (pm) {
        if (rol === 'sahip' || rol === 'yonetici') out[pm.key] = true;
        else if (rol === 'gorevli') out[pm.key] = (pm.key === 'ariza_takip');
        else out[pm.key] = false;
      });
      return out;
    }

    function resolveDemoPerms(s) {
      const base = demoDefaultPerms(s.rol);
      if (s.rol === 'sahip' || s.rol === 'denetci') return base;
      if (s.yetkiler && typeof s.yetkiler === 'object') {
        Object.keys(base).forEach(function (k) {
          if (s.yetkiler[k] !== undefined) base[k] = Boolean(s.yetkiler[k]);
        });
      }
      return base;
    }

    function findDemoStaff(allowed, requiredPerm) {
      let s = null;
      if (p.staff_token) s = db.staffList.find(function (x) { return x.token === p.staff_token; });
      else if (p.staff_pin) s = pinDene('yetkili', function () {
        return db.staffList.find(function (x) { return String(x.pin) === String(p.staff_pin); });
      }, false);
      if (!s || !s.aktif) throw new Error('Yetkili PIN/kodu geçersiz. (Demo: Sahip 1111, Yönetici 2222, Denetçi 4444, Görevli 5555)');
      if (s.bitis_tarihi && new Date(s.bitis_tarihi + 'T23:59:59').getTime() < Date.now()) {
        throw new Error('Yetki süreniz dolmuştur.');
      }
      const perms = resolveDemoPerms(s);
      s.yetkiler = perms;
      if (requiredPerm) {
        if (s.rol === 'sahip') return s;
        if (s.rol === 'denetci' || !perms[requiredPerm]) throw new Error('Bu işlem için yetkiniz kapalı. Sistem sahibinden açılmasını isteyebilirsiniz.');
        return s;
      }
      if (allowed && allowed.indexOf(s.rol) === -1) throw new Error('Bu işlem için yetkiniz yok.');
      return s;
    }

    if (action === 'staff_login') {
      const s = findDemoStaff(['sahip', 'yonetici', 'denetci', 'gorevli']);
      demoLog(db, s.ad_soyad, s.rol, 'YETKILI_GIRIS', 'Panele giriş yapıldı.');
      saveDemoDb(db);
      return { id: s.id, ad_soyad: s.ad_soyad, rol: s.rol, token: s.token, bitis_tarihi: s.bitis_tarihi || '', yetkiler: s.yetkiler };
    }

    if (action === 'admin_dashboard') {
      const lastMessages = {};
      db.logs.forEach(function (l) {
        const m = l.islem === 'WA_GONDERIM' && String(l.detay).match(/^Daire (\d+) (borc|sifre)$/);
        if (!m) return;
        lastMessages[m[1]] = lastMessages[m[1]] || {};
        if (!lastMessages[m[1]][m[2]] || lastMessages[m[1]][m[2]] < String(l.tarih)) lastMessages[m[1]][m[2]] = String(l.tarih);
      });
      const s = findDemoStaff(['sahip', 'yonetici', 'denetci', 'gorevli']);
      const perms = s.yetkiler;
      const hasAnyOther = Object.keys(perms).some(function (k) { return k !== 'ariza_takip' && k !== 'borc_hatirlat' && perms[k]; });
      if (s.rol === 'gorevli' && !hasAnyOther) {
        return {
          staff: Object.assign({}, s, { yetkiler: perms }),
          complaints: perms.ariza_takip ? db.complaints.slice().reverse() : [],
          hatirlat: perms.borc_hatirlat ? demoHatirlat(db, lastMessages) : null
        };
      }
      const chargeItems = (db.chargeItems || []).slice().sort(function (a, b) {
        return b.donem.localeCompare(a.donem) || String(b.olusturma_tarihi).localeCompare(String(a.olusturma_tarihi));
      });
      const periods = db.periods.slice().sort(function (a, b) { return b.donem.localeCompare(a.donem); }).map(function (per) {
        return Object.assign({}, per, { kalemler: chargeItems.filter(function (ci) { return ci.donem === per.donem; }) });
      });
      const approved = db.payments.filter(function (o) { return o.durum === 'onaylandi'; });
      const totalPer = periods.reduce(function (sum, per) {
        return sum + Number(per.aidat_tutari || 0) + Number(per.isinma_tutari || 0) + Number(per.demirbas_tutari || 0);
      }, 0);
      const apartments = db.apartments.map(function (d) {
        const toplamBorc = d.muaf ? 0 : (totalPer + Number(d.onceki_devir_borc || 0));
        const toplamOdenen = approved.filter(function (o) { return o.daire_no === d.daire_no; })
          .reduce(function (sum, o) { return sum + Number(o.tutar || 0); }, 0);
        const alloc = Utils.allocateForApartment(d, periods, approved);
        const donemOdemeleri = alloc.paid;
        return Object.assign({}, d, {
          telefon: (s.rol === 'denetci' || !(perms.telefon_daire || perms.wp_yazdir || perms.odeme_isle || perms.borc_hatirlat)) ? '' : (d.telefon || ''),
          ev_sahibi_tel: (s.rol === 'denetci' || !perms.telefon_daire) ? '' : (d.ev_sahibi_tel || ''),
          pin: (s.rol === 'denetci' || !(perms.telefon_daire || perms.wp_yazdir)) ? '****' : d.pin,
          sifre_secildi: Boolean(db.kurtarma && db.kurtarma[d.daire_no] && db.kurtarma[d.daire_no].sifre_secildi),
          token: (s.rol === 'denetci' || !(perms.telefon_daire || perms.wp_yazdir)) ? '' : d.token,
          ev_sahibi_token: (s.rol === 'denetci' || !perms.telefon_daire) ? '' : d.ev_sahibi_token,
          toplam_borc: toplamBorc, toplam_odenen: toplamOdenen,
          kalan_borc: Math.max(0, toplamBorc - toplamOdenen),
          donem_odemeleri: donemOdemeleri,
          devir_kalan: alloc.devirKalan
        });
      });
      const safeSettings = (s.rol === 'denetci' || !perms.kurulum_tema)
        ? {
            SITE_ADI: db.settings.SITE_ADI, IBAN: db.settings.IBAN, HESAP_SAHIBI: db.settings.HESAP_SAHIBI,
            BANKA_ADI: db.settings.BANKA_ADI, SON_ODEME_GUNU: db.settings.SON_ODEME_GUNU, ICRA_ESIK_AY: db.settings.ICRA_ESIK_AY,
            PWA_URL: db.settings.PWA_URL || '', WA_HUKUKI_NOT: db.settings.WA_HUKUKI_NOT || '',
            WA_ORTAK_SABLON: db.settings.WA_ORTAK_SABLON || '', WA_KISISEL_SABLON: db.settings.WA_KISISEL_SABLON || '',
            GOREVLI_TEL: db.settings.GOREVLI_TEL || '',
          }
        : db.settings;
      const canSeeFinance = (s.rol === 'sahip' || s.rol === 'denetci' || perms.odeme_isle || perms.tahakkuk_fatura || perms.telefon_daire || perms.wp_yazdir || perms.kurulum_tema);
      const res = {
        staff: Object.assign({}, s, { yetkiler: perms }),
        apartments: canSeeFinance ? apartments : [],
        hatirlat: (!canSeeFinance && perms.borc_hatirlat) ? demoHatirlat(db, lastMessages) : null,
        periods, chargeItems,
        payments: canSeeFinance ? db.payments.slice().reverse() : [],
        expenses: (canSeeFinance || perms.tahakkuk_fatura) ? db.expenses.slice().reverse() : [],
        bankStatements: canSeeFinance ? db.bankStatements.slice().reverse() : [],
        plannedWorks: db.plannedWorks,
        complaints: (s.rol === 'denetci' || perms.ariza_takip || s.rol === 'sahip') ? db.complaints.slice().reverse() : [],
        polls: db.polls, documents: db.documents,
        announcements: (db.announcements || []).slice().sort(function (a, b) {
          if (Boolean(a.sabitli) !== Boolean(b.sabitli)) return a.sabitli ? -1 : 1;
          return String(b.tarih || '').localeCompare(String(a.tarih || ''));
        }),
        logs: (s.rol === 'sahip' || s.rol === 'denetci' || perms.kurulum_tema) ? db.logs.slice(0, 150) : [],
        settings: safeSettings,
        lastMessages: lastMessages
      };
      if (s.rol === 'sahip' || perms.kurulum_tema) {
        res.usageLogs = (db.usageLogs || []).slice().sort(function (a, b) { return String(b.son_gorulme || '').localeCompare(String(a.son_gorulme || '')); });
      }
      if (s.rol === 'sahip' || (s.rol === 'yonetici' && perms.borc_hatirlat)) {
        res.mesajYetkilileri = db.staffList.filter(function (u) {
          return u.aktif && (u.rol === 'yonetici' || u.rol === 'gorevli') && u.id !== s.id;
        }).map(function (u) { return { id: u.id, ad_soyad: u.ad_soyad, rol: u.rol, acik: Boolean(resolveDemoPerms(u).borc_hatirlat) }; });
      }
      if (s.rol === 'sahip') {
        res.staffList = db.staffList.map(function (u) { return Object.assign({}, u, { yetkiler: resolveDemoPerms(u) }); });
      }
      return res;
    }


    function syncDemoPeriodFromItems(donem, fallbackDueDay) {
      if (!db.chargeItems) db.chargeItems = [];
      const items = db.chargeItems.filter(function (ci) { return ci.donem === donem; });
      let per = db.periods.find(function (x) { return x.donem === donem; });
      if (!items.length) {
        if (per) { per.aidat_tutari = 0; per.isinma_tutari = 0; per.demirbas_tutari = 0; per.demirbas_aciklama = ''; }
        return { toplam: 0 };
      }
      let aidat = 0, faturalar = 0, demirbas = 0;
      const notes = [];
      let dueDay = String(fallbackDueDay || '');
      items.forEach(function (it) {
        const val = Number(it.daire_basi_tutar || 0);
        const typ = String(it.kalem_turu || '').toLowerCase();
        const gTip = String(it.gider_tipi || '').toLowerCase();
        if (typ === 'aidat') aidat += val;
        else if (typ.indexOf('demirba') !== -1 || gTip.indexOf('demirba') !== -1) {
          demirbas += val;
          notes.push(it.kalem_turu + (it.aciklama ? ' (' + it.aciklama + ')' : ''));
        } else {
          faturalar += val;
          notes.push(it.kalem_turu + (it.aciklama ? ' (' + it.aciklama + ')' : ''));
        }
        if (!dueDay && it.son_odeme_gunu) dueDay = String(it.son_odeme_gunu);
      });
      if (!dueDay) dueDay = String(db.settings.SON_ODEME_GUNU || '15');
      if (per) {
        per.aidat_tutari = aidat; per.isinma_tutari = faturalar; per.demirbas_tutari = demirbas;
        per.demirbas_aciklama = notes.slice(0, 4).join(' · '); per.son_odeme_gunu = dueDay;
      } else {
        db.periods.unshift({
          donem: donem, aidat_tutari: aidat, isinma_tutari: faturalar,
          demirbas_tutari: demirbas, demirbas_aciklama: notes.slice(0, 4).join(' · '),
          son_odeme_gunu: dueDay, olusturma_tarihi: Utils.todayStr()
        });
      }
      return { toplam: aidat + faturalar + demirbas };
    }

    if (action === 'admin_copy_period') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const donem = String(p.donem || '');
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(donem)) throw new Error('Dönem YYYY-AA biçiminde olmalıdır.');
      const all = db.chargeItems || [];
      const mevcut = all.filter(function (k) { return k.donem === donem; }).map(function (k) { return k.kalem_turu; });
      const flatCount = db.apartments.filter(function (d) { return !d.muaf; }).length || 51;
      const dueDay = String(p.son_odeme_gunu || db.settings.SON_ODEME_GUNU || '15');
      const rows = (p.items || []).map(function (it, i) {
        const src = all.find(function (k) { return k.id === it.id; });
        const tutar = Number(it.tutar);
        if (!src || src.donem >= donem) throw new Error('Kopyalanacak kalem bulunamadı.');
        if (mevcut.indexOf(src.kalem_turu) !== -1) throw new Error('Bu ayda zaten var: ' + src.kalem_turu);
        if (!isFinite(tutar) || tutar <= 0) throw new Error('Geçerli bir tutar giriniz.');
        const isAidat = String(src.kalem_turu).toLowerCase() === 'aidat';
        const daireBasi = isAidat ? Math.ceil(tutar) : Math.ceil(tutar / flatCount);
        return Object.assign({}, src, { id: 'KL-' + (Date.now() + i), donem: donem, daire_basi_tutar: daireBasi,
          toplam_tutar: isAidat ? daireBasi * flatCount : tutar, bolunen_daire: flatCount, son_odeme_gunu: dueDay,
          aciklama: '', ekleyen: s.ad_soyad, olusturma_tarihi: Utils.todayStr() });
      });
      if (!rows.length) throw new Error('Kopyalanacak kalem seçilmedi.');
      Array.prototype.unshift.apply(db.chargeItems, rows);
      const synced = syncDemoPeriodFromItems(donem, dueDay);
      db.periods.sort(function (a, b) { return b.donem.localeCompare(a.donem); });
      demoLog(db, s.ad_soyad, s.rol, 'TAHAKKUK_KOPYALA', donem + ' · ' + rows.length + ' kalem');
      saveDemoDb(db);
      return { donem: donem, period_total: synced.toplam, count: rows.length };
    }

    if (action === 'admin_add_charge_item') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      if (!db.chargeItems) db.chargeItems = [];
      const flatCount = db.apartments.filter(function (d) { return !d.muaf; }).length || 51;
      const rawType = String(p.kalem_turu || '').trim();
      const customType = String(p.ozel_tur || '').trim();
      const kalemTuru = (rawType === 'Diğer' && customType) ? customType : (rawType || 'Diğer');
      const giderTipi = String(p.gider_tipi || (kalemTuru.toLowerCase().indexOf('demirba') !== -1 ? 'Demirbaş (Ev Sahibi)' : 'İşletme (Kiracı/Sakin)'));
      const dueDay = String(p.son_odeme_gunu || db.settings.SON_ODEME_GUNU || '15');
      let toplam = Number(p.toplam_tutar || 0);
      let daireBasi = Number(p.daire_basi_tutar || 0);
      if ((p.giris_modu || 'toplam') === 'toplam' && toplam > 0) daireBasi = Math.ceil(toplam / flatCount);
      else if (daireBasi > 0) { daireBasi = Math.ceil(daireBasi); if (toplam <= 0) toplam = daireBasi * flatCount; }
      else if (toplam > 0) daireBasi = Math.ceil(toplam / flatCount);
      else throw new Error('Geçerli bir tutar giriniz.');
      const id = 'KL-' + Date.now();
      db.chargeItems.unshift({
        id: id, donem: p.donem, kalem_turu: kalemTuru, gider_tipi: giderTipi,
        aciklama: String(p.aciklama || '').trim(), toplam_tutar: toplam,
        daire_basi_tutar: daireBasi, bolunen_daire: flatCount, son_odeme_gunu: dueDay,
        ekleyen: s.ad_soyad, olusturma_tarihi: Utils.todayStr(),
        fatura_durumu: p.fatura_odenecek && !p.gider_olarak_ekle ? 'odenecek' : ''
      });
      const synced = syncDemoPeriodFromItems(p.donem, dueDay);
      if (p.gider_olarak_ekle) {
        db.expenses.unshift({
          id: 'GD-' + (Date.now() + 1), donem: p.donem, tarih: p.fatura_tarihi || Utils.todayStr(),
          kategori: kalemTuru, gider_tipi: giderTipi,
          aciklama: String(p.aciklama || '').trim() || (p.donem + ' ' + kalemTuru),
          tutar: toplam, fatura_url: p.foto_base64 || '', kaydeden: s.ad_soyad, olusturma_tarihi: Utils.todayStr()
        });
      }
      demoLog(db, s.ad_soyad, s.rol, 'KALEM_EKLE', p.donem + ' · ' + kalemTuru + ': ' + daireBasi + ' TL/daire');
      saveDemoDb(db);
      return { id: id, daire_basi_tutar: daireBasi, toplam_tutar: toplam, period_total: synced.toplam };
    }

    if (action === 'admin_pay_bill') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const k = (db.chargeItems || []).find(function (x) { return x.id === p.id; });
      if (!k || k.fatura_durumu !== 'odenecek') throw new Error('Bu fatura zaten ödenmiş.');
      db.expenses.unshift({
        id: 'GD-' + Date.now(), donem: k.donem, tarih: p.tarih || Utils.todayStr(), kategori: k.kalem_turu, gider_tipi: k.gider_tipi,
        aciklama: k.aciklama || (k.donem + ' ' + k.kalem_turu), tutar: k.toplam_tutar, fatura_url: p.foto_base64 || '', kaydeden: s.ad_soyad, olusturma_tarihi: Utils.todayStr()
      });
      k.fatura_durumu = 'odendi';
      saveDemoDb(db);
      return { id: p.id };
    }

    if (action === 'admin_delete_charge_item') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const item = (db.chargeItems || []).find(function (x) { return x.id === p.id; });
      if (!item) throw new Error('Kalem bulunamadı.');
      db.chargeItems = db.chargeItems.filter(function (x) { return x.id !== p.id; });
      syncDemoPeriodFromItems(item.donem, item.son_odeme_gunu);
      demoLog(db, s.ad_soyad, s.rol, 'KALEM_SIL', item.donem + ' · ' + item.kalem_turu);
      saveDemoDb(db);
      return { deleted: true };
    }

    if (action === 'admin_create_period') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const idx = db.periods.findIndex(function (x) { return x.donem === p.donem; });
      const rec = {
        donem: p.donem, aidat_tutari: Number(p.aidat_tutari || 0),
        isinma_tutari: Number(p.isinma_tutari || 0), demirbas_tutari: Number(p.demirbas_tutari || 0),
        demirbas_aciklama: p.demirbas_aciklama || '', son_odeme_gunu: p.son_odeme_gunu || '15',
        olusturma_tarihi: Utils.todayStr()
      };
      if (idx >= 0) db.periods[idx] = rec; else db.periods.unshift(rec);
      demoLog(db, s.ad_soyad, s.rol, 'TAHAKKUK_AC', p.donem);
      saveDemoDb(db);
      return { donem: p.donem };
    }

    if (action === 'admin_record_payment') {
      const s = findDemoStaff(null, 'odeme_isle');
      const id = 'OD-' + Date.now();
      db.payments.push({
        id, daire_no: Number(p.daire_no), donem: p.donem, tur: p.tur || 'Aidat + Isınma',
        tutar: Number(p.tutar), odeme_tarihi: p.odeme_tarihi || Utils.todayStr(),
        yontem: p.yontem || 'Havale/EFT', aciklama: p.aciklama || '', dekont_url: p.foto_base64 || '',
        durum: 'onaylandi', kaydeden: s.ad_soyad, olusturma_tarihi: new Date().toISOString().slice(0, 19).replace('T', ' ')
      });
      demoLog(db, s.ad_soyad, s.rol, 'ODEME_KAYIT', 'Daire ' + p.daire_no + ' - ' + p.tutar + ' TL');
      saveDemoDb(db);
      return { id };
    }

    if (action === 'admin_update_payment_status') {
      const s = findDemoStaff(null, 'odeme_isle');
      const item = db.payments.find(function (o) { return o.id === p.id; });
      if (item) item.durum = p.durum;
      demoLog(db, s.ad_soyad, s.rol, 'ODEME_DURUM', p.id + ' -> ' + p.durum);
      saveDemoDb(db);
      return { id: p.id };
    }

    if (action === 'admin_delete_payment') {
      const s = findDemoStaff(null, 'odeme_sil');
      const item = db.payments.find(function (o) { return o.id === p.id; });
      db.payments = db.payments.filter(function (o) { return o.id !== p.id; });
      demoLog(db, s.ad_soyad, s.rol, 'ODEME_SIL', p.id + (item ? (' — Daire ' + item.daire_no + ' ' + item.tutar + ' TL') : ''));
      saveDemoDb(db);
      return { deleted: true };
    }

    if (action === 'admin_add_expense') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const id = 'GD-' + Date.now();
      db.expenses.unshift({
        id, donem: p.donem || Utils.currentMonthKey(), tarih: p.tarih || Utils.todayStr(),
        kategori: p.kategori, gider_tipi: p.gider_tipi || 'İşletme (Kiracı/Sakin)',
        aciklama: p.aciklama || '', tutar: Number(p.tutar), fatura_url: p.foto_base64 || '',
        kaydeden: s.ad_soyad, olusturma_tarihi: Utils.todayStr()
      });
      let daireBasi = 0;
      if (p.tahakkuka_bol) {
        if (!db.chargeItems) db.chargeItems = [];
        const flatCount = db.apartments.filter(function (d) { return !d.muaf; }).length || 51;
        daireBasi = Math.ceil(Number(p.tutar) / flatCount);
        const dueDay = String(db.settings.SON_ODEME_GUNU || '15');
        db.chargeItems.unshift({
          id: 'KL-' + (Date.now() + 1), donem: p.donem || Utils.currentMonthKey(), kalem_turu: p.kategori || 'Diğer',
          gider_tipi: p.gider_tipi || 'İşletme (Kiracı/Sakin)', aciklama: p.aciklama || '',
          toplam_tutar: Number(p.tutar), daire_basi_tutar: daireBasi, bolunen_daire: flatCount,
          son_odeme_gunu: dueDay, ekleyen: s.ad_soyad, olusturma_tarihi: Utils.todayStr()
        });
        syncDemoPeriodFromItems(p.donem || Utils.currentMonthKey(), dueDay);
      }
      demoLog(db, s.ad_soyad, s.rol, 'GIDER_EKLE', p.kategori + ' - ' + p.tutar + ' TL' + (daireBasi ? ' (51 daireye bölündü: ' + daireBasi + ' TL)' : ''));
      saveDemoDb(db);
      return { id, daire_basi_tutar: daireBasi };
    }

    if (action === 'admin_delete_expense') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      db.expenses = db.expenses.filter(function (g) { return g.id !== p.id; });
      demoLog(db, s.ad_soyad, s.rol, 'GIDER_SIL', p.id);
      saveDemoDb(db);
      return { deleted: true };
    }

    if (action === 'admin_add_bank_statement') {
      const s = findDemoStaff(null, 'tahakkuk_fatura');
      const id = 'EK-' + Date.now();
      db.bankStatements.unshift({
        id, donem: p.donem, banka_bakiyesi: Number(p.banka_bakiyesi || 0),
        notlar: p.notlar || '', ekstre_url: p.foto_base64 || '', kaydeden: s.ad_soyad,
        olusturma_tarihi: Utils.todayStr()
      });
      demoLog(db, s.ad_soyad, s.rol, 'EKSTRE_EKLE', p.donem);
      saveDemoDb(db);
      return { id };
    }

    if (action === 'admin_save_plan') {
      const s = findDemoStaff(null, 'plan_anket');
      if (p.id) {
        const idx = db.plannedWorks.findIndex(function (x) { return x.id === p.id; });
        if (idx >= 0) db.plannedWorks[idx] = Object.assign(db.plannedWorks[idx], p);
      } else {
        db.plannedWorks.unshift(Object.assign({ id: 'PL-' + Date.now(), olusturma_tarihi: Utils.todayStr() }, p));
      }
      demoLog(db, s.ad_soyad, s.rol, 'PLAN_KAYIT', p.baslik);
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_update_complaint') {
      const s = findDemoStaff(null, 'ariza_takip');
      const c = db.complaints.find(function (x) { return x.id === p.id; });
      if (c) {
        c.durum = p.durum; c.yanit = p.yanit; c.yanitlayan = s.ad_soyad;
        c.guncelleme_tarihi = Utils.todayStr();
      }
      demoLog(db, s.ad_soyad, s.rol, 'SIKAYET_GUNCELLE', p.id + ' -> ' + p.durum);
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_save_poll') {
      const s = findDemoStaff(null, 'plan_anket');
      if (p.id && p.durum) {
        const item = db.polls.find(function (x) { return x.id === p.id; });
        if (item) item.durum = p.durum;
      } else {
        db.polls.unshift({
          id: 'AN-' + Date.now(), soru: p.soru, secenekler_json: JSON.stringify(p.secenekler || []),
          durum: 'aktif', son_tarih: p.son_tarih || '', olusturan: s.ad_soyad, olusturma_tarihi: Utils.todayStr()
        });
      }
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_add_document') {
      const s = findDemoStaff(null, 'plan_anket');
      db.documents.unshift({
        id: 'BG-' + Date.now(), tarih: p.tarih || Utils.todayStr(), kategori: p.kategori || 'Karar Defteri',
        baslik: p.baslik, ozet: p.ozet || '', belge_url: p.foto_base64 || p.belge_url || '', ekleyen: s.ad_soyad
      });
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_save_announcement') {
      const s = findDemoStaff(null, 'pano_duyuru');
      if (!db.announcements) db.announcements = [];
      if (p.id) {
        const item = db.announcements.find(function (x) { return x.id === p.id; });
        if (item) {
          if (p.sabitli !== undefined) item.sabitli = Boolean(p.sabitli);
          if (p.durum !== undefined) item.durum = p.durum;
          if (p.baslik !== undefined) item.baslik = p.baslik;
          if (p.icerik !== undefined) item.icerik = p.icerik;
        }
        demoLog(db, s.ad_soyad, s.rol, 'PANO_GUNCELLE', p.id);
      } else {
        db.announcements.unshift({
          id: 'PN-' + Date.now(),
          tarih: p.tarih || Utils.todayStr(),
          kategori: p.kategori || 'duyuru',
          baslik: p.baslik,
          icerik: p.icerik || '',
          ilgili_kisi: p.ilgili_kisi || '',
          sabitli: Boolean(p.sabitli),
          durum: 'aktif',
          ekleyen: s.ad_soyad,
          olusturma_tarihi: Utils.todayStr()
        });
        demoLog(db, s.ad_soyad, s.rol, 'PANO_EKLE', (p.kategori || 'duyuru') + ' - ' + p.baslik);
      }
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_delete_announcement') {
      const s = findDemoStaff(null, 'pano_duyuru');
      db.announcements = (db.announcements || []).filter(function (x) { return x.id !== p.id; });
      demoLog(db, s.ad_soyad, s.rol, 'PANO_SIL', p.id);
      saveDemoDb(db);
      return { deleted: true };
    }

    if (action === 'admin_update_apartment') {
      const s = findDemoStaff(null, 'telefon_daire');
      const d = db.apartments.find(function (x) { return x.daire_no === Number(p.daire_no); });
      if (d) {
        if (p.sakin_adi !== undefined) {
          if (String(d.sakin_adi || '').trim() !== String(p.sakin_adi).trim()) { if (db.kurtarma) delete db.kurtarma[d.daire_no]; d.kvkk_onay_tarihi = ''; }
          d.sakin_adi = String(p.sakin_adi).trim();
        }
        if (p.kvkk_sifirla) d.kvkk_onay_tarihi = '';
        if (p.ev_sahibi_adi !== undefined) d.ev_sahibi_adi = String(p.ev_sahibi_adi).trim();
        if (p.telefon !== undefined) d.telefon = String(p.telefon).trim();
        if (p.ev_sahibi_tel !== undefined) d.ev_sahibi_tel = String(p.ev_sahibi_tel).trim();
        if (p.onceki_devir_borc !== undefined) d.onceki_devir_borc = Number(p.onceki_devir_borc || 0);
      }
      demoLog(db, s.ad_soyad, s.rol, 'DAIRE_GUNCELLE', 'Daire ' + p.daire_no);
      saveDemoDb(db);
      return { ok: true };
    }

    if (action === 'admin_bulk_update_phones') {
      const s = findDemoStaff(null, 'telefon_daire');
      const items = Array.isArray(p.items) ? p.items : [];
      let cnt = 0;
      items.forEach(function (it) {
        const d = db.apartments.find(function (x) { return x.daire_no === Number(it.daire_no); });
        if (!d) return;
        if (it.telefon !== undefined) d.telefon = String(it.telefon).trim();
        if (it.ev_sahibi_tel !== undefined) d.ev_sahibi_tel = String(it.ev_sahibi_tel).trim();
        cnt++;
      });
      demoLog(db, s.ad_soyad, s.rol, 'TOPLU_TELEFON_GUNCELLE', cnt + ' dairenin telefonu kaydedildi.');
      saveDemoDb(db);
      return { updatedCount: cnt };
    }

    if (action === 'admin_new_pin') {
      const s = findDemoStaff(null, 'telefon_daire');
      const d = db.apartments.find(function (x) { return x.daire_no === Number(p.daire_no); });
      if (!d) throw new Error('Daire bulunamadı.');
      const eski = String(d.pin);
      do { d.pin = String(Math.floor(1000 + Math.random() * 9000)); } while (d.pin === eski);
      if (db.kurtarma && db.kurtarma[d.daire_no]) delete db.kurtarma[d.daire_no].sifre_secildi;
      if (db.kilit) delete db.kilit['daire' + d.daire_no];
      demoLog(db, s.ad_soyad, s.rol, 'DAIRE_SIFRE_YENILE', 'Daire ' + d.daire_no);
      saveDemoDb(db);
      return { daire_no: d.daire_no, pin: d.pin };
    }

    if (action === 'admin_regenerate_token') {
      const s = findDemoStaff(null, 'telefon_daire');
      const d = db.apartments.find(function (x) { return x.daire_no === Number(p.daire_no); });
      if (d) {
        d.pin = String(Math.floor(1000 + Math.random() * 9000));
        d.token = 'tk-' + Math.random().toString(36).slice(2, 12);
        d.ev_sahibi_token = 'mk-' + Math.random().toString(36).slice(2, 12);
        if (db.kurtarma) delete db.kurtarma[d.daire_no];
        d.kvkk_onay_tarihi = '';
      }
      demoLog(db, s.ad_soyad, s.rol, 'DAIRE_KOD_YENILE', 'Daire ' + Number(p.daire_no) + ' @' + Date.now());
      saveDemoDb(db);
      return d;
    }

    if (action === 'owner_save_settings') {
      const uKeys = Object.keys(p.settings || {});
      const onlyWa = uKeys.length > 0 && uKeys.every(function (k) { return k === 'WA_HUKUKI_NOT' || k === 'WA_ORTAK_SABLON' || k === 'WA_KISISEL_SABLON'; });
      const s = findDemoStaff(null, onlyWa ? 'wp_yazdir' : 'kurulum_tema');
      Object.assign(db.settings, p.settings || {});
      demoLog(db, s.ad_soyad, s.rol, 'AYAR_GUNCELLE', Object.keys(p.settings || {}).join(', '));
      saveDemoDb(db);
      return { saved: true };
    }

    if (action === 'owner_save_staff') {
      const s = findDemoStaff(['sahip']);
      if (p.id) {
        const item = db.staffList.find(function (x) { return x.id === p.id; });
        if (item) {
          if (p.ad_soyad) item.ad_soyad = p.ad_soyad;
          if (p.pin) item.pin = p.pin;
          if (p.bitis_tarihi !== undefined) item.bitis_tarihi = p.bitis_tarihi;
          if (p.regenerate_token) item.token = 'st-' + Math.random().toString(36).slice(2, 14);
          if (p.yetkiler && typeof p.yetkiler === 'object' && item.rol !== 'sahip' && item.rol !== 'denetci') {
            item.yetkiler = Object.assign({}, resolveDemoPerms(item), p.yetkiler);
          }
        }
      } else {
        const newRol = p.rol || 'denetci';
        db.staffList.push({
          id: 'Y-' + newRol.toUpperCase() + '-' + Date.now(),
          ad_soyad: p.ad_soyad || 'Denetçi', rol: newRol,
          pin: p.pin || String(Math.floor(1000 + Math.random() * 9000)),
          token: 'st-' + Math.random().toString(36).slice(2, 14),
          aktif: true, bitis_tarihi: p.bitis_tarihi || '', ekleyen: s.ad_soyad,
          olusturma_tarihi: Utils.todayStr(),
          yetkiler: (p.yetkiler && typeof p.yetkiler === 'object') ? p.yetkiler : demoDefaultPerms(newRol)
        });
      }
      demoLog(db, s.ad_soyad, 'sahip', 'YETKILI_KAYIT', p.ad_soyad || p.id);
      saveDemoDb(db);
      return { saved: true };
    }

    if (action === 'owner_toggle_staff') {
      const s = findDemoStaff(['sahip']);
      const item = db.staffList.find(function (x) { return x.id === p.id; });
      if (item && item.rol !== 'sahip') item.aktif = Boolean(p.aktif);
      demoLog(db, s.ad_soyad, 'sahip', 'YETKILI_DURUM', p.id + ' -> ' + p.aktif);
      saveDemoDb(db);
      return { ok: true };
    }



    if (action === 'owner_upload_logo') {
      const s = findDemoStaff(null, 'kurulum_tema');
      db.settings.OZEL_LOGO_URL = p.foto_base64 || '';
      db.settings.LOGO_KODU = 'ozel';
      demoLog(db, s.ad_soyad, s.rol, 'LOGO_YUKLE', 'Özel site logosu yüklendi.');
      saveDemoDb(db);
      return { ozel_logo_url: db.settings.OZEL_LOGO_URL };
    }

    if (action === 'get_dekont') {
      const pay = db.payments.find(function (o) { return o.id === p.id; });
      if (p.staff_token) {
        const s = findDemoStaff(null);
        if (!(s.rol === 'sahip' || s.rol === 'denetci' || (s.yetkiler || {}).odeme_isle)) throw new Error('Dekont görmek için ödeme işleme yetkisi gerekir.');
        if (!pay) throw new Error('Dekont bulunamadı.');
      } else {
        const auth = findDemoResident();
        if (!pay || pay.daire_no !== auth.daire.daire_no || beforeDemoReset(db, pay)) throw new Error('Dekont bulunamadı.');
      }
      const m = String(pay.dekont_url || '').match(/^data:(.*?);base64,(.*)$/);
      if (!m) throw new Error('Bu ödemeye ait dekont yok.');
      return { mime: m[1], data: m[2] };
    }

    if (action === 'admin_set_message_perm') {
      const s = findDemoStaff(['sahip', 'yonetici']);
      if (s.rol !== 'sahip' && !s.yetkiler.borc_hatirlat) throw new Error('Bu işlem için yetkiniz bulunmamaktadır.');
      const t = db.staffList.find(function (x) { return x.id === p.id; });
      if (!t || (t.rol !== 'yonetici' && t.rol !== 'gorevli') || t.id === s.id) throw new Error('Bu kişinin mesaj yetkisi buradan değiştirilemez.');
      t.yetkiler = Object.assign(resolveDemoPerms(t), { borc_hatirlat: p.acik === true });
      demoLog(db, s.ad_soyad, s.rol, 'MESAJ_YETKISI', t.ad_soyad + ' -> ' + t.yetkiler.borc_hatirlat);
      saveDemoDb(db);
      return { id: t.id, acik: t.yetkiler.borc_hatirlat };
    }

    if (action === 'admin_log_message') {
      const s = findDemoStaff(['sahip', 'yonetici', 'gorevli']);
      if (!s.yetkiler.borc_hatirlat) throw new Error('Mesaj gönderme yetkiniz kapalı.');
      demoLog(db, s.ad_soyad, s.rol, 'WA_GONDERIM', 'Daire ' + Number(p.daire_no) + ' ' + (p.tur === 'sifre' ? 'sifre' : 'borc'));
      saveDemoDb(db);
      return { logged: true };
    }

    if (action === 'admin_export_all') {
      const s = findDemoStaff(['sahip', 'yonetici', 'denetci']);
      if (s.rol === 'denetci') {
        return {
          exportDate: new Date().toISOString(),
          Daireler: db.apartments.map(function (d) { return { daire_no: d.daire_no, kat: d.kat, sakin_adi: d.sakin_adi, ev_sahibi_adi: d.ev_sahibi_adi, muaf: d.muaf, onceki_devir_borc: d.onceki_devir_borc }; }),
          Donem_Tahakkuk: db.periods, Odemeler: db.payments, Giderler_Faturalar: db.expenses,
          Banka_Ekstreleri: db.bankStatements, Planlanan_Isler: db.plannedWorks,
          Sikayet_Ariza: db.complaints, Kararlar_Belgeler: db.documents, Duyurular_Pano: db.announcements, Islem_Gunlugu: db.logs
        };
      }
      return Object.assign({ exportDate: new Date().toISOString() }, db);
    }

    if (action === 'push_register') {
      const d = p.token ? db.apartments.find(function (x) { return x.token === p.token || x.ev_sahibi_token === p.token; }) : null;
      const s = p.staff_token ? (db.staffList || []).find(function (x) { return x.token === p.staff_token; }) : null;
      if (!d && !s) throw new Error('Bildirimleri açmak için önce giriş yapın.');
      return { kayitli: true, daire: Boolean(d), yetkili: Boolean(s) };
    }
    if (action === 'push_unregister') return { silindi: true };
    if (action === 'admin_test_push' || action === 'admin_push_remind') throw new Error('Önizleme modunda bildirim gönderilmez.');

    throw new Error('Demo işlem desteklenmiyor: ' + action);
  }

  function demoValidate(action, p) {
    if (p.donem && action !== 'public_data' && !/^\d{4}-(0[1-9]|1[0-2])$/.test(String(p.donem))) throw new Error('Dönem YYYY-AA biçiminde olmalıdır.');
    ['tutar', 'toplam_tutar', 'daire_basi_tutar', 'tahmini_maliyet', 'banka_bakiyesi', 'onceki_devir_borc'].forEach(function (k) {
      if (p[k] === undefined || p[k] === null || p[k] === '') return;
      const n = Number(p[k]);
      if (!isFinite(n) || Math.abs(n) > 100000000) throw new Error('Geçerli bir tutar giriniz.');
      if (n < 0 && k !== 'banka_bakiyesi' && k !== 'onceki_devir_borc') throw new Error('Tutar eksi olamaz.');
    });
    if (action === 'owner_save_settings' && p.settings && p.settings.IBAN && !Utils.validIban(p.settings.IBAN)) {
      throw new Error('IBAN hatalı görünüyor. TR ile başlayan 26 karakteri kontrol ediniz.');
    }
  }

  const inFlight = {};

  // Aynı istek henüz bitmediyse ikinci kez gönderilmez (çift dokunma koruması).
  function call(action, payload) {
    const key = action + '|' + JSON.stringify(payload || {});
    if (!inFlight[key]) {
      inFlight[key] = send(action, payload).then(function (data) {
        oturumYaz(action, payload || {}, data);
        return data;
      }).finally(function () { delete inFlight[key]; });
    }
    return inFlight[key];
  }

  // Hız: daire ve yönetim verisi bu telefonda saklanır; uygulama açılınca önce eldeki gösterilir,
  // güncel veri arkada alınır. Yalnızca aynı giriş anahtarıyla ve en çok 7 gün kullanılır.
  const OTURUM_KEY = 'aydinci_oturum_v1_';
  const OTURUM_TUR = { resident_login: 'daire', admin_dashboard: 'yetkili' };
  function oturumYaz(action, payload, data) {
    const tur = OTURUM_TUR[action];
    if (!tur || isDemo()) return;
    const tok = tur === 'daire' ? payload.token : payload.staff_token;
    if (!tok) return;
    try { localStorage.setItem(OTURUM_KEY + tur, JSON.stringify({ tok: tok, t: Date.now(), data: data })); }
    catch (e) { forgetSession(tur); } // yer yoksa saklanmaz
  }
  function getCachedSession(tur, tok) {
    try {
      const k = JSON.parse(localStorage.getItem(OTURUM_KEY + tur) || 'null');
      if (!k || !tok || k.tok !== tok || Date.now() - k.t > 7 * 86400000) return null;
      return k.data;
    } catch (e) { return null; }
  }
  function forgetSession(tur) {
    try { localStorage.removeItem(OTURUM_KEY + tur); } catch (e) {}
  }

  // Sakinin telefonu tanınsın diye (Şifremi Unuttum) girişte cihaz anahtarı gönderilir ve saklanır.
  async function send(action, payload) {
    if (action !== 'resident_login') return ilet(action, payload);
    const son = localStorage.getItem('aydinci_cihaz_son');
    const cihaz = (payload && payload.cihaz) || (son && localStorage.getItem('aydinci_cihaz_' + son)) || '';
    const data = await ilet(action, Object.assign({}, payload, { cihaz: cihaz }));
    if (data.daire.sub_role === 'sakin') {
      try {
        if (data.cihaz_anahtari) localStorage.setItem('aydinci_cihaz_' + data.daire.daire_no, data.cihaz_anahtari);
        localStorage.setItem('aydinci_cihaz_son', data.daire.daire_no);
      } catch (e) {}
    }
    return data;
  }

  async function ilet(action, payload) {
    if (isDemo()) {
      demoValidate(action, payload || {});
      return demoRequest(action, payload);
    }

    const url = getEffectiveApiUrl();
    const body = Object.assign({ action: action }, payload || {});
    // Google Apps Script CORS preflight engeline takılmamak için text/plain kullanılır
    let json;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
        signal: window.AbortSignal && AbortSignal.timeout ? AbortSignal.timeout(60000) : undefined
      });
      if (!res.ok) throw new Error(String(res.status));
      json = await res.json();
    } catch (e) {
      const err = new Error('Sunucuya ulaşılamadı. İnternetinizi kontrol edin. Bir kayıt gönderdiyseniz, tekrar göndermeden önce listede olup olmadığına bakın.');
      err.network = true;
      throw err;
    }
    if (!json.ok) throw new Error(json.error || 'İşlem başarısız.');
    return json.data;
  }

  function getCachedPublic(donem) {
    try {
      const raw = localStorage.getItem(CACHE_KEY + '_' + (donem || 'latest'));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed.data; // yaşı ne olursa olsun önce gösterilir, hemen ardından yenisi istenir
    } catch (e) {}
    return null;
  }

  function setCachedPublic(donem, data) {
    try {
      localStorage.setItem(CACHE_KEY + '_' + (donem || 'latest'), JSON.stringify({ ts: Date.now(), data: data }));
    } catch (e) {}
  }

  function clearCache() {
    Object.keys(localStorage).forEach(function (k) {
      if (k.startsWith(CACHE_KEY)) localStorage.removeItem(k);
    });
  }

  function resetDemo() {
    localStorage.removeItem(DEMO_KEY);
    clearCache();
  }

  return { isDemo, getEffectiveApiUrl, setApiOverride, call, getCachedPublic, setCachedPublic, clearCache, resetDemo, getCachedSession, forgetSession };
})();
