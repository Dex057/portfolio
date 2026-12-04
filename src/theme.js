// Alternância claro/escuro: grava a escolha e avisa quem precisa recolorir (ex.: a cena 3D)
export function initThemeToggle(onChange = () => {}) {
  document.querySelector('.nav__theme')?.addEventListener('click', () => {
    const root = document.documentElement;
    const light = root.dataset.theme !== 'light';
    root.classList.add('theme-anim');
    if (light) root.dataset.theme = 'light'; else delete root.dataset.theme;
    try { localStorage.setItem('dex-theme', light ? 'light' : 'dark'); } catch {}
    onChange();
    setTimeout(() => root.classList.remove('theme-anim'), 700);
  });
}
