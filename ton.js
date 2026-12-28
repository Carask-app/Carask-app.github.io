/* Clair ou sombre : le choix de la personne, sinon celui de l'appareil. Lu avant l'affichage pour éviter un éclair. */
(() => {
  const m = matchMedia('(prefers-color-scheme:dark)');
  window.ton = v => {
    if (v !== undefined) try { v ? localStorage.setItem('al-ton', v) : localStorage.removeItem('al-ton'); } catch {}
    let c = ''; try { c = localStorage.getItem('al-ton') || ''; } catch {}
    const t = c || (m.matches ? 'sombre' : 'clair');
    document.documentElement.dataset.ton = t;
    document.querySelector('meta[name=theme-color]').content = t === 'sombre' ? '#0a0e14' : '#f2f4f7';
    return c;
  };
  m.addEventListener('change', () => window.ton());
  window.ton();
})();
