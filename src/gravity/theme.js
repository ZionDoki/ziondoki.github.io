import { listen, onLeave } from './lifecycle.js';
import { moving } from './effects.js';

export function wireTheme() {
  const page = document.documentElement;
  const toggle = document.querySelector('.theme-switch');
  const meta = document.querySelector('meta[name="theme-color"]');
  const light = () => page.dataset.theme === 'light';

  function label() {
    const zh = page.lang.startsWith('zh');
    const title = light()
      ? zh
        ? '切换到深色模式'
        : 'Switch to dark mode'
      : zh
        ? '切换到浅色模式'
        : 'Switch to light mode';
    toggle.setAttribute('aria-label', title);
    toggle.title = title;
  }
  function setTheme(theme) {
    if (page.dataset.theme === theme) return;
    page.dataset.theme = theme;
    meta.content = light() ? '#ffffff' : '#000000';
    label();
    window.dispatchEvent(new Event('ziang:theme'));
    const url = new URL(location.href);
    if (url.searchParams.has('theme') && url.searchParams.get('theme') !== theme) {
      url.searchParams.set('theme', theme);
      history.replaceState(history.state, '', url);
    }
  }
  function restore() {
    try {
      const current = localStorage.getItem('ziang-theme');
      if (current === 'dark' || current === 'light') setTheme(current);
    } catch {}
  }
  function switchTheme() {
    const theme = light() ? 'dark' : 'light';
    const commit = () => {
      setTheme(theme);
      try {
        localStorage.setItem('ziang-theme', theme);
      } catch {}
    };
    if (!moving() || !document.startViewTransition) {
      commit();
      return;
    }
    if (page.hasAttribute('data-eclipse')) return;
    const r = toggle.getBoundingClientRect();
    const x = r.left + r.width / 2,
      y = r.top + r.height / 2;
    const reach = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    page.style.setProperty('--origin', x + 'px ' + y + 'px');
    page.style.setProperty('--reach', Math.ceil(reach) + 'px');
    page.setAttribute('data-eclipse', '');
    const cleanup = () => {
      page.removeAttribute('data-eclipse');
      page.style.removeProperty('--origin');
      page.style.removeProperty('--reach');
    };
    try {
      const change = document.startViewTransition(commit);
      change.ready.catch(() => {});
      change.finished.then(cleanup, cleanup);
    } catch {
      cleanup();
      commit();
    }
  }
  label();
  toggle.hidden = false;
  toggle.addEventListener('click', switchTheme);
  const observer = new MutationObserver(label);
  onLeave(() => observer.disconnect());
  observer.observe(page, { attributeFilter: ['lang'] });
  listen(window, 'storage', (e) => {
    if (e.key === 'ziang-theme') restore();
  });
  listen(window, 'pageshow', (e) => {
    if (e.persisted) restore();
  });
}
