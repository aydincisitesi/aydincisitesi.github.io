/**
 * AYDINCI SİTESİ - MERKEZİ YAPILANDIRMA DOSYASI
 * ----------------------------------------------------------------------------
 * 1) Google Apps Script Web App kurulumunu yaptığınızda aldığınız
 *    "https://script.google.com/macros/s/.../exec" adresini API_URL içine yazın.
 * 2) API_URL boş bırakılırsa uygulama otomatik olarak YEREL ÖNİZLEME (DEMO)
 *    modunda çalışır; böylece sistemi yayına almadan tüm özellikleri test edebilirsiniz.
 * 3) Gelecekte yeni bir sekme/modül eklemek için MODULES listesini genişletmeniz yeterlidir.
 */
window.APP_CONFIG = {
  SITE_NAME: 'Aydıncı Sitesi',
  VERSION: '9.4.0',

  // Canlıya geçerken Google Apps Script Web App URL'nizi buraya yapıştırın:
  API_URL: 'https://script.google.com/macros/s/AKfycbyAfhpruzlAvj4yUApIZuSFpSFHZrWD72CJCY_JD1WRuquNREczvmXw_5s1O3-9fOeR/exec',

  // Canlı sitede QR kod linklerinin üretileceği temel adres (boşsa mevcut adres alınır)
  PUBLIC_BASE_URL: '',

  // Telefon bildirimleri (Firebase, ücretsiz). Firebase konsolundaki web uygulaması
  // ayarlarından kopyalanır; bu değerler gizli değildir. Boşsa bildirim adımı hiç görünmez.
  FIREBASE: {
    apiKey: 'AIzaSyCRcHPhckvMgR81KaXllpd3Q_AfT_6ijl8',
    projectId: 'aydinci-sitesi',
    messagingSenderId: '10244327701',
    appId: '1:10244327701:web:22d534d2ccf95a9511011c',
    vapidKey: 'BIk6BjxqdjjRbQhpTainAcwWrWT94o17a8hPGSr0Tpx6PvgWUNKGRXHkArSkHtETtQevnpuusKayH7N1FjVlL6g'
  },

  // Önbellek süresi (dakika) - Hızlı açılış için
  CACHE_TTL_MINUTES: 5,

  // İstemci tarafı fotoğraf sıkıştırma ayarları (Drive alanını ~40 yıl korumak için)
  IMAGE_MAX_WIDTH: 1280,
  IMAGE_QUALITY: 0.72,

  // Geliştirmeye açık modül anahtarları
  FEATURES: {
    PUBLIC_PAYMENT_MATRIX: true,
    BANK_STATEMENT_VERIFICATION: true,
    POLLS: true,
    PLANNED_WORKS: true,
    OFFICIAL_DOCUMENTS: true,
    PRINTABLE_CARDS: true,
    COMMUNITY_BOARD: true
  }
};
