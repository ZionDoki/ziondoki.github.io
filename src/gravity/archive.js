import { listen, onLeave } from './lifecycle.js';
import { effects, readPreferences, savePreferences, moving, reduced } from './effects.js';
import { makeScene } from './sculpture.js';
import { makeLines } from './lines.js';

const q = (selector) => document.querySelector(selector);
const all = (selector) => [...document.querySelectorAll(selector)];
const pad = (n) => String(n).padStart(2, '0');

function filters(text) {
  const list = q('[data-list]');
  if (!list) return () => {};
  const items = all('[data-item]');
  const input = q('[data-search]');
  const topic = q('[data-topic]');
  const sort = q('[data-sort]');
  const url = new URL(location.href);
  const requested = url.searchParams.get('topic');
  if (requested && [...topic.options].some((o) => o.value === requested)) topic.value = requested;
  let reverse = false;
  function update(animate = true) {
    const old = new Map(items.filter((el) => !el.hidden).map((el) => [el, el.getBoundingClientRect()]));
    const words = (input?.value || '').trim().toLowerCase().split(/\s+/).filter(Boolean);
    const entries = reverse ? [...items].reverse() : items;
    const results = [];
    for (const [i, el] of entries.entries()) {
      el.hidden =
        (!!topic.value && !el.dataset.tags.split('|').includes(topic.value)) ||
        !words.every((w) => el.dataset.keywords?.toLowerCase().includes(w));
      if (el !== list.children[i]) list.insertBefore(el, list.children[i]);
      if (!el.hidden) results.push(el);
    }
    if (input) {
      input.placeholder = text('Search publications', '搜索论文、专利或作者');
      input.setAttribute('aria-label', input.placeholder);
    }
    topic.setAttribute('aria-label', text('Filter by topic', '按主题筛选'));
    topic.options[0].textContent = text('All topics', '全部主题');
    q('[data-topic-name]').textContent = topic.value || topic.options[0].textContent;
    if (sort) {
      sort.setAttribute('aria-pressed', String(reverse));
      sort.querySelector('.en').textContent = reverse ? 'Oldest' : 'Newest';
      sort.querySelector('.zh').textContent = reverse ? '最早优先' : '最新优先';
    }
    q('.count').textContent = pad(results.length) + ' / ' + pad(items.length);
    q('.none').hidden = results.length !== 0;
    if (animate && moving()) {
      const rects = results.map((el) => el.getBoundingClientRect());
      results.forEach((el, i) => {
        const rect = rects[i],
          before = old.get(el);
        el.getAnimations()
          .filter((a) => a.id === 'reorder')
          .forEach((a) => a.cancel());
        const x = before ? before.left - rect.left : 0,
          y = before ? before.top - rect.top : 18;
        el.animate(
          [
            { translate: x + 'px ' + y + 'px', opacity: before ? 0.58 : 0 },
            { translate: '0px 0px', opacity: 1 },
          ],
          {
            id: 'reorder',
            duration: 510,
            delay: i * 16,
            easing: 'cubic-bezier(.19,.8,.18,1)',
            fill: 'backwards',
          },
        );
      });
    }
  }
  input?.addEventListener('input', () => update());
  function change() {
    const path = new URL(location.href);
    if (topic.value) path.searchParams.set('topic', topic.value);
    else path.searchParams.delete('topic');
    history.replaceState(history.state, '', path);
    update();
  }
  topic.addEventListener('change', change);
  sort?.addEventListener('click', () => {
    reverse = !reverse;
    update();
  });
  q('[data-reset]').onclick = () => {
    topic.value = '';
    if (input) input.value = '';
    change();
    (input || topic).focus();
  };
  return () => update(false);
}

// A single movable canvas is shared by all thumbnails on a page. The index
// remains image-only on touch devices and while the animation switch is off.
function previews(state, figures) {
  const thumbs = all('[data-preview]');
  if (!thumbs.length || !matchMedia('(any-hover: hover)').matches) return;
  const tile = document.createElement('span');
  tile.className = 'gv-art';
  tile.setAttribute('aria-hidden', 'true');
  const poster = new Image();
  poster.className = 'gv-poster';
  poster.alt = '';
  const surface = document.createElement('span');
  surface.className = 'gv-webgl';
  tile.append(poster, surface);
  const settings = {
    grain: 1.15,
    speed: 1.06,
    accent: '#00b3ff',
    orbit: true,
    maxPixels: 76000,
    all: true,
  };
  const model = { ...state, index: 0 };
  let scene, active, timer;
  function clear() {
    clearTimeout(timer);
    scene?.cover(true);
    tile.remove();
    active = null;
  }
  onLeave(clear);
  function open(thumb) {
    if (!moving() || !state.playing || active === thumb) return;
    clear();
    active = thumb;
    timer = setTimeout(() => {
      if (active !== thumb || !moving() || !thumb.getClientRects().length) return;
      poster.src = thumb.querySelector('img').src;
      settings.accent = thumb.dataset.color;
      model.index = Number(thumb.dataset.preview);
      thumb.append(tile);
      if (!scene) scene = makeScene(tile.parentElement, settings, model, reduced);
      scene.cover(false);
    }, 105);
  }
  for (const thumb of thumbs) {
    const link = thumb.closest('a');
    link.addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'touch') open(thumb);
    });
    link.addEventListener('focus', () => {
      if (link.matches(':focus-visible')) open(thumb);
    });
    link.addEventListener('pointerleave', () => {
      if (active === thumb) clear();
    });
    link.addEventListener('blur', () => {
      if (active === thumb) clear();
    });
  }
  figures.push({
    update() {
      if (!state.playing || !moving()) clear();
    },
    cover(v) {
      if (v) clear();
    },
  });
}

export function archive() {
  const state = readPreferences();
  const text = (en, zh) => (state.zh ? zh : en);
  const updateFilters = filters(text);
  const figures = all('[data-figure]').map((el) => {
    const scene = { ...state, index: Number(el.dataset.figure) };
    const gallery = !!el.closest('.prints');
    const settings = {
      grain: gallery ? 1.75 : 2,
      speed: gallery ? 0.61 : 0.81,
      accent: el.dataset.color,
      orbit: true,
      maxPixels: gallery ? 240000 : 680000,
    };
    const view = makeScene(el, settings, scene, reduced);
    return {
      update() {
        Object.assign(scene, state);
        view.update();
      },
      cover: (value) => view.cover(value),
    };
  });
  previews(state, figures);
  const canvas = q('[data-lines]');
  if (canvas) figures.push(makeLines(canvas, state, reduced));
  const language = q('[data-language]');
  const pause = q('[data-pause]');
  function apply() {
    document.documentElement.lang = state.zh ? 'zh-Hans' : 'en';
    language.setAttribute('aria-label', text('切换到中文', 'Switch to English'));
    if (pause) {
      pause.setAttribute(
        'aria-label',
        state.playing ? text('Pause animation', '暂停动画') : text('Play animation', '播放动画'),
      );
      pause
        .querySelector('path')
        .setAttribute('d', state.playing ? 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z' : 'M6 3.5L16.5 10 6 16.5Z');
    }
    q('.menu').setAttribute('aria-label', text('Menu', '菜单'));
    all('[data-close]').forEach((b) => b.setAttribute('aria-label', text('Close', '关闭')));
    q('[data-copy="email"]').setAttribute('aria-label', text('Copy email address', '复制邮箱地址'));
    q('.top').setAttribute('aria-label', text('Back to top', '返回顶部'));
    q('.mast nav').setAttribute('aria-label', text('Main', '主导航'));
    if (canvas?.dataset.lines === 'ink')
      canvas.setAttribute('aria-label', text('Animated line drawing', '动态线稿'));
    figures.forEach((view) => view.update());
    updateFilters();
  }
  language.onclick = () => {
    state.zh = !state.zh;
    savePreferences(state);
    apply();
    if (moving())
      q('main').animate(
        [
          { opacity: 0.42, translate: '0 5px' },
          { opacity: 1, translate: '0 0' },
        ],
        { duration: 360 },
      );
  };
  if (pause)
    pause.onclick = () => {
      state.playing = !state.playing;
      savePreferences(state);
      apply();
    };
  listen(reduced, 'change', () => {
    Object.assign(state, readPreferences());
    apply();
  });
  listen(window, 'pageshow', (e) => {
    if (e.persisted) {
      all('dialog[open]').forEach((dialog) => dialog.close());
      Object.assign(state, readPreferences());
    }
    apply();
  });
  for (const trigger of all('[data-dialog]')) {
    const dialog = document.getElementById(trigger.dataset.dialog);
    trigger.onclick = (e) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.showModal) return;
      e.preventDefault();
      dialog.showModal();
      figures.forEach((view) => view.cover(true));
    };
    dialog.querySelector('[data-close]').onclick = () => dialog.close();
    dialog.onclick = (e) => {
      if (e.target !== dialog) return;
      const r = dialog.getBoundingClientRect();
      if (e.clientX < r.left || e.clientY < r.top || e.clientX > r.right || e.clientY > r.bottom)
        dialog.close();
    };
    dialog.onclose = () => figures.forEach((view) => view.cover(false));
  }
  for (const btn of all('[data-copy]')) {
    let timer;
    const status = btn.closest('dialog, section').querySelector('[role="status"]');
    const el = document.getElementById(btn.dataset.copy);
    btn.onclick = async () => {
      try {
        await navigator.clipboard.writeText(el.textContent.trim());
        status.textContent =
          el.id === 'email'
            ? text('Email copied', '已复制邮箱地址')
            : text('BibTeX copied', '已复制 BibTeX');
      } catch {
        const range = new Range();
        range.selectNodeContents(el);
        const select = window.getSelection();
        select.removeAllRanges();
        select.addRange(range);
        status.textContent = text('Text selected. Use Copy to save it.', '已选中文字，请手动复制。');
      }
      clearTimeout(timer);
      timer = setTimeout(() => (status.textContent = ''), 3200);
    };
  }
  const progress = q('.progress');
  if (progress) {
    function measure() {
      const height = document.documentElement.scrollHeight - innerHeight;
      progress.style.transform = 'scaleX(' + Math.max(0, Math.min(1, scrollY / Math.max(1, height))) + ')';
    }
    const observer = new ResizeObserver(measure);
    observer.observe(document.body);
    onLeave(() => observer.disconnect());
    listen(window, 'scroll', measure, { passive: true });
    measure();
  }
  for (const link of all('.cover')) {
    const plate = link.querySelector('.print');
    link.addEventListener(
      'pointermove',
      (e) => {
        if (!moving() || e.pointerType !== 'mouse') return;
        const rect = link.getBoundingClientRect();
        const x = (e.clientX - rect.left) / rect.width - 0.5;
        const y = (e.clientY - rect.top) / rect.height - 0.5;
        plate.style.transform =
          'perspective(1050px) rotateX(' + -10 * y + 'deg) rotateY(' + 13 * x + 'deg) translateZ(5px)';
        plate.style.setProperty('--shine', (0.5 + x) * 100 + '% ' + (0.5 + y) * 100 + '%');
      },
      { passive: true },
    );
    link.addEventListener('pointerleave', () => {
      plate.style.transform = '';
    });
  }
  apply();
  effects();
}
