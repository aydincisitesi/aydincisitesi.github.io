/**
 * "Deneyerek öğrenin": rehber/deneme.html sayfasını uygulamanın içinde açar.
 * Daire ya da yetkili girişinden sonra, zorunlu adımlar bitince bir kez kendiliğinden önerilir.
 */
window.Deneme = (function () {
  const KEY = 'aydinci_deneme_v1';

  function roller() {
    const s = window.App && App.state;
    const rol = s && s.adminData && s.adminData.staff && s.adminData.staff.rol;
    const liste = [];
    if (rol === 'gorevli') liste.push('gorevli');
    else if (rol === 'sahip' || rol === 'yonetici') liste.push('yonetim');
    if (!liste.length || (s && s.residentData)) liste.push('sakin');
    return liste;
  }

  function gorulen() {
    try { return JSON.parse(localStorage.getItem(KEY) || '[]'); } catch (e) { return []; }
  }

  function isaretle(liste) {
    localStorage.setItem(KEY, JSON.stringify(Array.from(new Set(gorulen().concat(liste)))));
  }

  function sil(id) {
    const el = document.getElementById(id);
    if (el) el.remove();
  }

  function ac() {
    const liste = roller();
    isaretle(liste);
    sil('deneme-oneri');
    sil('deneme-pencere');
    if (window.App) App.closeHelpModal();
    const f = document.createElement('iframe');
    f.id = 'deneme-pencere';
    f.title = 'Deneyerek öğrenin';
    f.src = './rehber/deneme.html?r=' + liste.join(',');
    f.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;border:0;background:#f4f5f7;z-index:2800;';
    document.body.appendChild(f);
  }

  function sonra() {
    isaretle(roller());
    sil('deneme-oneri');
  }

  /** App.render() her çalıştığında çağrılır. */
  function update(st) {
    const girisli = st.residentData || st.adminData;
    const mesgul = document.querySelector('.modal-backdrop.open:not(#deneme-oneri)') || document.getElementById('deneme-pencere');
    const rol = st.adminData && st.adminData.staff && st.adminData.staff.rol;
    const yeni = girisli && rol !== 'denetci' && roller().some(function (r) { return gorulen().indexOf(r) === -1; });
    if (!yeni || mesgul) { sil('deneme-oneri'); return; }
    if (document.getElementById('deneme-oneri')) return;
    const el = document.createElement('div');
    el.id = 'deneme-oneri';
    el.className = 'modal-backdrop open';
    el.innerHTML = '<div class="modal-card"><div class="modal-header"><h3>Nasıl kullanılır?</h3></div><div class="modal-body">' +
      '<p>En çok yapılan işleri 2 dakikada, dokunarak deneyin. Hiçbir şey kaydedilmez.</p>' +
      '<button type="button" class="btn btn-primary btn-lg btn-block" onclick="Deneme.ac()">Göster</button>' +
      '<button type="button" class="btn btn-outline btn-block" style="margin-top:8px;" onclick="Deneme.sonra()">Şimdi değil</button>' +
      '<p class="muted small-txt" style="margin-top:8px;">Sonra <strong>Yardım</strong> düğmesinden açabilirsiniz.</p></div></div>';
    document.body.appendChild(el);
  }

  window.addEventListener('message', function (e) {
    if (e.origin === window.location.origin && e.data === 'deneme-kapat') sil('deneme-pencere');
  });

  return { ac, sonra, update };
})();
