window.Themes = (function () {
  const PALETTES = {
    bogaz_lacivert: {
      name: 'Boğaz Laciverti & Bronz',
      desc: 'Kurumsal, banka güveni veren klasik tonlama',
      vars: {
        '--bg': '#f4f6f9',
        '--surface': '#ffffff',
        '--surface-tint': '#f8fafc',
        '--border': '#dfe5ec',
        '--border-strong': '#c8d2de',
        '--navy-950': '#0b1c2c',
        '--navy-900': '#0f2537',
        '--navy-800': '#183650',
        '--navy-700': '#244766',
        '--navy-600': '#3d5a73',
        '--navy-400': '#6b8196',
        '--navy-100': '#edf2f7',
        '--accent': '#b86b24',
        '--accent-hover': '#9d591c',
        '--accent-line': '#d48942',
        '--accent-soft': '#faf5ee',
        '--accent-border': '#ead4b8',
        '--text': '#102030',
        '--muted': '#52667a'
      },
      chartIncome: '#163550',
      chartExpense: '#b86b24',
      tones: ['#0f2537', '#244766', '#3d6382', '#5b7e9c', '#7d9ab3', '#9eb5c9']
    },
    antrasit_bakir: {
      name: 'Antrasit Taş & Bakır',
      desc: 'Modern mimari, zamansız ve çok sakin',
      vars: {
        '--bg': '#f5f5f4',
        '--surface': '#ffffff',
        '--surface-tint': '#fafaf9',
        '--border': '#e4e4e7',
        '--border-strong': '#d4d4d8',
        '--navy-950': '#14191f',
        '--navy-900': '#1f2933',
        '--navy-800': '#2f3b47',
        '--navy-700': '#3e4c59',
        '--navy-600': '#52606d',
        '--navy-400': '#7b8794',
        '--navy-100': '#f0f2f4',
        '--accent': '#b4532a',
        '--accent-hover': '#964220',
        '--accent-line': '#cf6f46',
        '--accent-soft': '#fdf4f0',
        '--accent-border': '#f0cfc0',
        '--text': '#182026',
        '--muted': '#52606d'
      },
      chartIncome: '#2f3b47',
      chartExpense: '#b4532a',
      tones: ['#1f2933', '#323f4b', '#475569', '#616e7c', '#7b8794', '#9aa5b1']
    },
    orman_altin: {
      name: 'Orman Yeşili & Kum Altını',
      desc: 'Huzurlu, site ve bahçe yaşamına uyumlu',
      vars: {
        '--bg': '#f4f6f4',
        '--surface': '#ffffff',
        '--surface-tint': '#f8faf8',
        '--border': '#dce3de',
        '--border-strong': '#c4d0c8',
        '--navy-950': '#0f2922',
        '--navy-900': '#15382e',
        '--navy-800': '#1e4d3f',
        '--navy-700': '#2a6352',
        '--navy-600': '#447062',
        '--navy-400': '#718f85',
        '--navy-100': '#ebf2ef',
        '--accent': '#a87d32',
        '--accent-hover': '#8c6626',
        '--accent-line': '#c99b4a',
        '--accent-soft': '#fbf7ee',
        '--accent-border': '#e8d7b5',
        '--text': '#132620',
        '--muted': '#4d665d'
      },
      chartIncome: '#1e4d3f',
      chartExpense: '#a87d32',
      tones: ['#15382e', '#245446', '#386e5d', '#548777', '#78a395', '#9ec0b5']
    },
    celik_petrol: {
      name: 'Çelik Mavisi & Petrol',
      desc: 'Ferah, yüksek okunurluklu ve aydınlık',
      vars: {
        '--bg': '#f3f7fa',
        '--surface': '#ffffff',
        '--surface-tint': '#f7fafc',
        '--border': '#dbe4ee',
        '--border-strong': '#c2d1e0',
        '--navy-950': '#142942',
        '--navy-900': '#1c3b5e',
        '--navy-800': '#254e7a',
        '--navy-700': '#316294',
        '--navy-600': '#49739c',
        '--navy-400': '#7393b3',
        '--navy-100': '#eaf1f8',
        '--accent': '#0f766e',
        '--accent-hover': '#0d5e58',
        '--accent-line': '#14968c',
        '--accent-soft': '#edf8f7',
        '--accent-border': '#bce3df',
        '--text': '#12263a',
        '--muted': '#4c6680'
      },
      chartIncome: '#254e7a',
      chartExpense: '#0f766e',
      tones: ['#1c3b5e', '#2a5582', '#3d6ea1', '#5a88b8', '#7fa5cc', '#a6c2de']
    },
    bordo_tas: {
      name: 'Koyu Bordo & Eskitme Taş',
      desc: 'Seçkin, geleneksel apartman prestiji',
      vars: {
        '--bg': '#f7f5f4',
        '--surface': '#ffffff',
        '--surface-tint': '#faf9f8',
        '--border': '#e6dfdd',
        '--border-strong': '#d4c9c6',
        '--navy-950': '#2a121c',
        '--navy-900': '#3d1d2b',
        '--navy-800': '#52283a',
        '--navy-700': '#69374c',
        '--navy-600': '#7d4d61',
        '--navy-400': '#9c7384',
        '--navy-100': '#f5eef0',
        '--accent': '#9c7244',
        '--accent-hover': '#805c35',
        '--accent-line': '#ba8d5b',
        '--accent-soft': '#faf6f0',
        '--accent-border': '#e6d6c3',
        '--text': '#26141c',
        '--muted': '#6b535d'
      },
      chartIncome: '#52283a',
      chartExpense: '#9c7244',
      tones: ['#3d1d2b', '#572d40', '#704156', '#8a5b70', '#a67b8e', '#c29fae']
    }
  };

  const LOGOS = {
    apartman: { name: 'Apartman Silüeti', desc: 'Klasik pencereli bina amblemi' },
    monogram: { name: 'Aydıncı "A" Mühür', desc: 'Çerçeveli geometrik harf arması' },
    cati:     { name: 'Mimari Çatı & Yuva', desc: 'Minimalist çizgili yapı formu' },
    bloklar:  { name: 'Site Blokları', desc: 'Yükselen çoklu apartman silüeti' },
    ozel:     { name: 'Özel Logo (Görsel)', desc: 'Yüklediğiniz kendi site logonuz' }
  };

  let activeThemeKey = 'bogaz_lacivert';
  let activeLogoKey = 'apartman';
  let activeCustomLogo = '';

  function buildLogoSvg(logoKey, primary, accent) {
    const p = primary || '#0f2537';
    const a = accent || '#b86b24';
    if (logoKey === 'monogram') {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect width="64" height="64" rx="14" fill="' + p + '"/>' +
        '<rect x="6" y="6" width="52" height="52" rx="10" fill="none" stroke="' + a + '" stroke-width="2.2"/>' +
        '<path d="M20 46L32 16L44 46" fill="none" stroke="#ffffff" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<line x1="24.5" y1="36" x2="39.5" y2="36" stroke="' + a + '" stroke-width="3.6" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (logoKey === 'cati') {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect width="64" height="64" rx="14" fill="' + p + '"/>' +
        '<path d="M12 31L32 14L52 31" fill="none" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M19 30V48H45V30" fill="none" stroke="#ffffff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<rect x="28" y="36" width="8" height="12" rx="1.5" fill="' + a + '"/>' +
        '<line x1="14" y1="52" x2="50" y2="52" stroke="' + a + '" stroke-width="2.5" stroke-linecap="round"/>' +
        '</svg>';
    }
    if (logoKey === 'bloklar') {
      return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
        '<rect width="64" height="64" rx="14" fill="' + p + '"/>' +
        '<rect x="12" y="24" width="16" height="26" rx="2.5" fill="rgba(255,255,255,0.75)"/>' +
        '<rect x="24" y="14" width="18" height="36" rx="2.5" fill="#ffffff"/>' +
        '<rect x="38" y="28" width="14" height="22" rx="2.5" fill="rgba(255,255,255,0.6)"/>' +
        '<rect x="29" y="20" width="8" height="4" rx="1" fill="' + p + '"/>' +
        '<rect x="29" y="28" width="8" height="4" rx="1" fill="' + a + '"/>' +
        '<rect x="29" y="36" width="8" height="4" rx="1" fill="' + p + '"/>' +
        '<rect x="10" y="50" width="44" height="3.5" rx="1.75" fill="' + a + '"/>' +
        '</svg>';
    }
    // Default: apartman
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">' +
      '<rect width="64" height="64" rx="14" fill="' + p + '"/>' +
      '<rect x="18" y="13" width="28" height="37" rx="3" fill="#ffffff"/>' +
      '<rect x="22" y="18" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="29.5" y="18" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="37" y="18" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="22" y="25.5" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="29.5" y="25.5" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="37" y="25.5" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="22" y="33" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="29.5" y="33" width="5" height="4.5" rx="1" fill="' + a + '"/>' +
      '<rect x="37" y="33" width="5" height="4.5" rx="1" fill="' + p + '"/>' +
      '<rect x="28" y="40.5" width="8" height="9.5" rx="1.5" fill="' + p + '"/>' +
      '<rect x="13" y="50" width="38" height="3" rx="1.5" fill="' + a + '"/>' +
      '</svg>';
  }

  function getLogoHtml(logoKey, themeKey, customUrl, sizePx) {
    const pal = PALETTES[themeKey || activeThemeKey] || PALETTES.bogaz_lacivert;
    const lk = logoKey || activeLogoKey;
    const sz = sizePx || 38;
    const cUrl = customUrl !== undefined ? customUrl : activeCustomLogo;
    if (lk === 'ozel' && cUrl) {
      return '<img src="' + Utils.escapeHtml(cUrl) + '" alt="Site Logosu" style="width:' + sz + 'px;height:' + sz + 'px;border-radius:8px;object-fit:cover;background:#fff;">';
    }
    const svg = buildLogoSvg(lk, pal.vars['--navy-900'], pal.vars['--accent-line']);
    return '<span style="display:inline-flex;width:' + sz + 'px;height:' + sz + 'px;border-radius:8px;overflow:hidden;flex-shrink:0;">' + svg + '</span>';
  }

  function apply(themeKey, logoKey, customLogoUrl) {
    activeThemeKey = PALETTES[themeKey] ? themeKey : 'bogaz_lacivert';
    activeLogoKey = LOGOS[logoKey] ? logoKey : 'apartman';
    activeCustomLogo = customLogoUrl || '';

    const pal = PALETTES[activeThemeKey];
    const root = document.documentElement;
    Object.keys(pal.vars).forEach(function (k) {
      root.style.setProperty(k, pal.vars[k]);
    });

    // Update theme-color meta tag for mobile browser chrome
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) metaTheme.setAttribute('content', pal.vars['--navy-900']);

    // Update header logo slot
    const logoSlot = document.getElementById('header-logo-slot');
    if (logoSlot) {
      logoSlot.innerHTML = getLogoHtml(activeLogoKey, activeThemeKey, activeCustomLogo, 38);
    }

    // Update favicon dynamically
    try {
      const link = document.querySelector('link[rel="icon"]');
      if (link && !(activeLogoKey === 'ozel' && activeCustomLogo)) {
        const svg = buildLogoSvg(activeLogoKey, pal.vars['--navy-900'], pal.vars['--accent-line']);
        link.href = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      }
    } catch (e) {}
  }

  function getActive() {
    return {
      themeKey: activeThemeKey,
      logoKey: activeLogoKey,
      customLogoUrl: activeCustomLogo,
      palette: PALETTES[activeThemeKey] || PALETTES.bogaz_lacivert
    };
  }

  return { PALETTES, LOGOS, apply, getActive, getLogoHtml, buildLogoSvg };
})();
