import { listen } from './lifecycle.js';
import { makeScene } from './sculpture.js';
export function start(root, options = {}) {
  const q = (s) => root.querySelector(s);
  const all = (s) => Array.from(root.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = { index: 0, playing: !reduced.matches, zh: false };
  const settings = { grain: 2, speed: 0.72, accent: '#00b3ff', orbit: true };
  const bar = q('.gv-scale');
  const slider = q('.gv-scale input');
  const items = all('[data-work]');
  const picks = all('[data-pick]');
  const stage = q('.gv-stage');
  const total = items.length;
  const art = makeScene(root, settings, prefs, reduced);
  let modal, returning, copyTimer;
  const save = () =>
    options.onChange?.({ ...prefs }, items[prefs.index].querySelector('.gv-en').textContent);
  const bilingual = (en, zh) => (prefs.zh ? zh : en);
  const label = (selector, en, zh) =>
    all(selector).forEach((c) => c.setAttribute('aria-label', bilingual(en, zh)));

  function display(old) {
    root.dataset.index = String(prefs.index);
    root.lang = prefs.zh ? 'zh-Hans' : 'en';
    if (!options.embedded) document.documentElement.lang = root.lang;
    const active = items[prefs.index];
    for (let i = 0; i < total; i++) {
      items[i].hidden = i !== prefs.index;
      picks[i].setAttribute('aria-pressed', String(i === prefs.index));
    }
    q('.gv-planes').style.viewTransitionName = 'publications-' + active.querySelector('a').dataset.surface;
    const src = picks[prefs.index].querySelector('img').src;
    if (q('.gv-poster').src !== src) q('.gv-poster').src = src;
    bar.style.setProperty('--park', (100 * prefs.index) / (total - 1) + '%');
    slider.value = prefs.index;
    slider.setAttribute('aria-valuetext', active.querySelector(prefs.zh ? '.gv-zh' : '.gv-en').textContent);
    q('.gv-count b').textContent = String(prefs.index + 1).padStart(2, '0');
    label('.gv-lang', '切换到中文', 'Switch to English');
    label('.gv-nav', 'Main', '主导航');
    label('.gv-count', 'Selected research', '研究选辑');
    q('.gv-count').title = bilingual('Selected research', '研究选辑');
    label('.gv-menu', 'Research and navigation', '研究与导航');
    label('[data-close]', 'Close', '关闭');
    label('.gv-copy', 'Copy email address', '复制邮箱地址');
    label('.gv-footer', 'Selected research', '代表作');
    label('.gv-scale input', 'Choose a paper', '选择论文');
    label('[data-step="-1"]', 'Previous paper', '上一篇论文');
    label('[data-step="1"]', 'Next paper', '下一篇论文');
    art.update(old);
  }
  function restore(saved) {
    const old = prefs.index;
    if (Number.isInteger(saved?.index) && saved.index >= 0 && saved.index < total)
      prefs.index = saved.index;
    if (typeof saved?.zh === 'boolean') prefs.zh = saved.zh;
    if (typeof saved?.playing === 'boolean') prefs.playing = !reduced.matches && saved.playing;
    display(old);
  }
  function choose(n) {
    const old = prefs.index;
    prefs.index = (n + total) % total;
    if (old !== prefs.index) {
      display(old);
      save();
    }
  }
  const surface = q('.gv-art');
  let swiping;
  surface.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0 || e.target.closest('button')) return;
    swiping = { id: e.pointerId, x: e.clientX, y: e.clientY };
    surface.setPointerCapture(e.pointerId);
  });
  surface.addEventListener('pointerup', (e) => {
    if (swiping?.id !== e.pointerId) return;
    const dx = e.clientX - swiping.x,
      dy = e.clientY - swiping.y;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy) * 1.45)) choose(prefs.index + (dx < 0 ? 1 : -1));
    swiping = null;
  });
  surface.addEventListener('lostpointercapture', () => {
    swiping = null;
  });
  const tickHost = q('.gv-ticks');
  const ticks = Array.from({ length: 121 }, () => tickHost.appendChild(document.createElement('i')));
  let lit = [];
  function clear() {
    lit.forEach((tick) => (tick.style.cssText = ''));
    lit = [];
  }
  bar.addEventListener(
    'pointermove',
    (e) => {
      if (reduced.matches || !prefs.playing) return;
      const r = bar.getBoundingClientRect();
      const k = ((e.clientX - r.left) / r.width) * (ticks.length - 1);
      clear();
      for (let i = Math.max(0, Math.floor(k) - 6); i <= Math.min(ticks.length - 1, Math.ceil(k) + 6); i++) {
        const amount = Math.exp(-0.12 * (k - i) ** 2);
        ticks[i].style.transform = 'scaleY(' + (1 + 0.67 * amount) + ')';
        ticks[i].style.backgroundColor =
          'color-mix(in srgb, var(--tone) ' + Math.round(85 * amount) + '%, #50545a)';
        lit.push(ticks[i]);
      }
    },
    { passive: true },
  );
  bar.addEventListener('pointerleave', clear);
  bar.addEventListener('pointercancel', clear);
  slider.oninput = () => choose(Number(slider.value));
  for (const b of all('[data-step]')) b.onclick = () => choose(prefs.index + Number(b.dataset.step));
  q('.gv-lang').onclick = () => {
    prefs.zh = !prefs.zh;
    display();
    save();
  };
  q('.gv-motion').onclick = () => {
    prefs.playing = !prefs.playing;
    art.update();
    save();
  };
  q('.gv-wordmark').onclick = (e) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      choose(0);
    }
  };
  function close() {
    if (!modal) return;
    modal.hidden = true;
    modal = undefined;
    stage.inert = false;
    art.cover(false);
    clearTimeout(copyTimer);
    q('.gv-status').textContent = '';
    returning?.focus({ preventScroll: true });
  }
  for (const link of all('[data-open]')) {
    link.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      returning = link;
      modal = q('[data-panel="' + link.dataset.open + '"]');
      modal.hidden = false;
      stage.inert = true;
      art.cover(true);
      modal.querySelector('[data-close]').focus({ preventScroll: true });
    };
  }
  for (const b of all('[data-close]')) b.onclick = close;
  q('.gv-mail').onclick = (e) => {
    if (e.target === modal) close();
  };
  for (const b of picks)
    b.onclick = () => {
      choose(Number(b.dataset.pick));
      close();
    };
  q('.gv-copy').onclick = async () => {
    const address = q('.gv-address a');
    const status = q('.gv-status');
    try {
      await navigator.clipboard.writeText(address.textContent.trim());
      status.textContent = bilingual('Email address copied', '已复制邮箱地址');
    } catch {
      const range = document.createRange();
      range.selectNodeContents(address);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      status.textContent = bilingual(
        'Address selected. Use Copy to save it.',
        '已选中邮箱地址，请手动复制',
      );
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => (status.textContent = ''), 3600);
  };
  listen(document, 'keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey) return;
    if (modal) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close();
      }
      if (e.key === 'Tab') {
        const nodes = Array.from(modal.querySelectorAll('button,a')).filter(
          (el) => el.getClientRects().length,
        );
        const edge = e.shiftKey ? nodes[0] : nodes.at(-1);
        if (e.target === edge) {
          e.preventDefault();
          (e.shiftKey ? nodes.at(-1) : nodes[0]).focus();
        }
      }
      return;
    }
    if (e.target === slider || e.target.isContentEditable || e.target.matches?.('input,select,textarea'))
      return;
    if (options.embedded && e.target !== document.body && !root.contains(e.target)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      choose(prefs.index + (e.key === 'ArrowRight' ? 1 : -1));
    }
  });
  listen(reduced, 'change', () => {
    if (reduced.matches) {
      prefs.playing = false;
      art.update();
    }
  });
  function customize() {
    root.style.setProperty('--sky', settings.accent);
    art.update();
  }
  restore(options.state);
  return { restore, settings, customize };
}
