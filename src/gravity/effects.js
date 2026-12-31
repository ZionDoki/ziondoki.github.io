import { onLeave } from './lifecycle.js';
const root = document.documentElement;
export const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
export const moving = () => !reduced.matches && !root.hasAttribute('data-still');

export function readPreferences() {
  let zh = root.lang === 'zh-Hans',
    playing = !root.hasAttribute('data-still');
  try {
    zh = localStorage.getItem('ziang-lang') === 'zh-Hans';
    playing = localStorage.getItem('ziang-motion') !== 'off';
  } catch {}
  root.toggleAttribute('data-still', !playing);
  return { zh, playing: playing && !reduced.matches };
}
export function savePreferences({ zh, playing }) {
  root.lang = zh ? 'zh-Hans' : 'en';
  root.toggleAttribute('data-still', !playing);
  try {
    localStorage.setItem('ziang-lang', root.lang);
    if (!reduced.matches) localStorage.setItem('ziang-motion', playing ? 'on' : 'off');
  } catch {}
}

function typeIn(el) {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  const nodes = [];
  let node;
  while ((node = walk.nextNode())) if (node.textContent.trim()) nodes.push(node);
  for (const n of nodes) {
    const fragment = document.createDocumentFragment();
    const text = n.textContent;
    const group = document.createElement('span');
    group.setAttribute('aria-label', text);
    group.setAttribute('role', 'group');
    const pieces = n.parentElement.classList.contains('phrase')
      ? [text]
      : text.length > 18
        ? text.split(/(\s+)/)
        : [...text];
    let i = 0;
    for (const word of pieces) {
      if (!word.trim()) {
        group.append(word);
        continue;
      }
      const letter = document.createElement('span');
      letter.setAttribute('aria-hidden', 'true');
      letter.className = 'letter';
      letter.style.setProperty('--n', Math.min(i++, 18));
      letter.textContent = word;
      group.append(letter);
    }
    fragment.append(group);
    n.replaceWith(fragment);
  }
}

export function effects() {
  if (!moving()) return;
  document.querySelectorAll('[data-kinetic]').forEach(typeIn);
  const reveal = new IntersectionObserver(
    (entries) => {
      let lag = 0;
      for (const item of entries) {
        if (!item.isIntersecting) continue;
        reveal.unobserve(item.target);
        if (!moving()) continue;
        item.target.style.setProperty('--lag', Math.min(lag++ * 62, 260) + 'ms');
        item.target.classList.add('arrive');
        item.target.addEventListener('animationend', () => item.target.classList.remove('arrive'), {
          once: true,
        });
      }
    },
    { rootMargin: '0px 0px 30px 0px' },
  );
  onLeave(() => reveal.disconnect());
  document
    .querySelectorAll('[data-reveal],.content > *,.front-copy > :not(h1),.heading-text > :not(h1),.toolbar')
    .forEach((n) => reveal.observe(n));
  for (const b of document.querySelectorAll('.round,.gv-motion,.gv-steps button')) {
    const icon = b.querySelector('svg');
    b.addEventListener(
      'pointermove',
      (e) => {
        if (!moving() || e.pointerType !== 'mouse') return;
        const rect = b.getBoundingClientRect();
        icon.style.translate =
          (e.clientX - rect.left - rect.width / 2) * 0.28 +
          'px ' +
          (e.clientY - rect.top - rect.height / 2) * 0.28 +
          'px';
      },
      { passive: true },
    );
    b.addEventListener('pointerleave', () => (icon.style.translate = ''));
  }
}
