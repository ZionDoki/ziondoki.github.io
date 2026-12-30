import { ShaderMount, ditheringFragmentShader } from '@paper-design/shaders';
import source from './orbits.glsl?raw';

const bound = (n, low, high) => Math.max(low, Math.min(n, high));
const rgb = (hex) => hex.slice(1).match(/../g).map((v) => parseInt(v, 16) / 255);
const pausePath = 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z';
const playPath = 'M6 3.5L16.5 10 6 16.5Z';

function makeScene(root, settings, state, reduced) {
  const select = (query) => root.querySelector(query);
  const plane = select('.gv-webgl');
  const poster = select('.gv-poster');
  const box = select('.gv-art');
  const button = select('.gv-motion');
  let mount, last = 0, frame = 0, now = 0, cut = 1, from = state.index;
  let targetX = 0, targetY = 0, x = 0, y = 0;
  let onscreen = true, covered = false;
  const params = () => ({
    u_clock: now, u_dot: settings.grain, u_scene: state.index, u_from: from, u_cut: cut,
    u_orbit: Number(settings.orbit), u_hand: [x, y], u_blue: rgb(settings.accent),
  });
  const fallback = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    poster.hidden = false;
    button.hidden = true;
    plane.hidden = true;
    mount?.dispose();
    mount = null;
  };
  try {
    // Use the Bayer grids and threshold calculation from the pinned Paper shader.
    const start = ditheringFragmentShader.indexOf('const int bayer2x2');
    const end = ditheringFragmentShader.indexOf('void main()', start);
    if (start < 0 || end <= start) throw Error('Dithering shader not found');
    const glsl = source.replace('// ORDERED_DITHER', ditheringFragmentShader.slice(start, end));
    mount = new ShaderMount(plane, glsl, params(), {
      alpha: false, antialias: false, powerPreference: 'low-power',
    }, 0, 0, 1, 950000);
    mount.canvasElement.addEventListener('webglcontextlost', fallback, {once: true});
    button.hidden = false;
  } catch {
    fallback();
  }
  function visible() { return mount && onscreen && !document.hidden && !covered; }
  function paint(t) {
    frame = 0;
    if (!visible()) return;
    const elapsed = t - last;
    if (elapsed < (cut < 1 ? 15 : 31)) {
      frame = requestAnimationFrame(paint);
      return;
    }
    last = t;
    const dt = Math.min(65, elapsed) / 1000;
    if (state.playing) now += dt * settings.speed;
    const lerp = 1 - Math.exp(-dt * 6.2);
    x += (targetX - x) * lerp;
    y += (targetY - y) * lerp;
    cut = reduced.matches ? 1 : Math.min(1, cut + dt * 2.04);
    mount.setUniforms(params());
    if (mount.canvasElement.width > 1) poster.hidden = true;
    if (state.playing || cut < 1) frame = requestAnimationFrame(paint);
  }
  function update(old) {
    if (Number.isInteger(old) && old !== state.index) {
      from = old;
      cut = reduced.matches || covered ? 1 : 0;
    }
    button.setAttribute('aria-label', state.zh
      ? (state.playing ? '暂停动画' : '播放动画')
      : (state.playing ? 'Pause animation' : 'Play animation'));
    button.querySelector('path').setAttribute('d', state.playing ? pausePath : playPath);
    if (!mount) return;
    if (!visible()) {
      if (frame) cancelAnimationFrame(frame);
      last = frame = 0;
      return;
    }
    if (!frame) frame = requestAnimationFrame(paint);
  }
  if (mount) {
    const monitor = new IntersectionObserver(([entry]) => {
      onscreen = entry.isIntersecting;
      update();
    });
    monitor.observe(box);
    box.addEventListener('pointermove', (e) => {
      if (!state.playing || reduced.matches || button.contains(e.target)) return;
      const area = box.getBoundingClientRect();
      targetX = bound((e.clientX - area.left) / area.width * 2 - 1, -1, 1);
      targetY = bound(1 - (e.clientY - area.top) / area.height * 2, -1, 1);
    }, {passive: true});
    const center = () => {targetX = targetY = 0;};
    box.addEventListener('pointerleave', center);
    box.addEventListener('pointercancel', center);
    document.addEventListener('visibilitychange', () => update());
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted) {monitor.disconnect(); fallback();}
    });
  }
  return {update, cover(value) {covered = value; update();}};
}

export function start(root, options = {}) {
  const q = (s) => root.querySelector(s);
  const all = (s) => Array.from(root.querySelectorAll(s));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const prefs = {index: 0, playing: !reduced.matches, zh: false};
  const settings = {grain: 2, speed: .72, accent: '#00b3ff', orbit: true};
  const bar = q('.gv-scale');
  const slider = q('.gv-scale input');
  const items = all('[data-work]');
  const picks = all('[data-pick]');
  const stage = q('.gv-stage');
  const total = items.length;
  const art = makeScene(root, settings, prefs, reduced);
  let modal, returning, copyTimer;
  const save = () => options.onChange?.({...prefs}, items[prefs.index].querySelector('.gv-en').textContent);
  const bilingual = (en, zh) => prefs.zh ? zh : en;
  const label = (selector, en, zh) => all(selector).forEach(c => c.setAttribute('aria-label',bilingual(en,zh)));

  function display(old) {
    root.dataset.index = String(prefs.index);
    root.lang = prefs.zh ? 'zh-Hans' : 'en';
    if (!options.embedded) document.documentElement.lang = root.lang;
    const active = items[prefs.index];
    for (let i=0;i<total;i++) {
      items[i].hidden = i !== prefs.index;
      picks[i].setAttribute('aria-pressed', String(i === prefs.index));
    }
    const src = picks[prefs.index].querySelector('img').src;
    if (q('.gv-poster').src !== src) q('.gv-poster').src = src;
    bar.style.setProperty('--park', 100 * prefs.index / (total - 1) + '%');
    slider.value = prefs.index;
    slider.setAttribute('aria-valuetext', active.querySelector(prefs.zh ? '.gv-zh' : '.gv-en').textContent);
    q('.gv-count b').textContent = String(prefs.index+1).padStart(2,'0');
    label('.gv-lang', '切换到中文', 'Switch to English');
    label('.gv-nav', 'Main', '主导航');
    label('.gv-menu', 'Research and navigation', '研究与导航');
    label('[data-close]', 'Close', '关闭');
    label('.gv-copy','Copy email address','复制邮箱地址');
    label('.gv-footer', 'Selected research', '代表作');
    label('.gv-scale input', 'Choose a paper', '选择论文');
    label('[data-step="-1"]', 'Previous paper', '上一篇论文');
    label('[data-step="1"]', 'Next paper', '下一篇论文');
    art.update(old);
  }
  function restore(saved) {
    const old = prefs.index;
    if (Number.isInteger(saved?.index) && saved.index >= 0 && saved.index < total) prefs.index = saved.index;
    if (typeof saved?.zh === 'boolean') prefs.zh = saved.zh;
    if (typeof saved?.playing === 'boolean') prefs.playing = !reduced.matches && saved.playing;
    display(old);
  }
  function choose(n) {
    const old = prefs.index;
    prefs.index = (n + total) % total;
    if (old !== prefs.index) {display(old); save();}
  }
  const tickHost = q('.gv-ticks');
  const ticks = Array.from({length:121}, () => tickHost.appendChild(document.createElement('i')));
  let lit = [];
  function clear() {
    lit.forEach(tick => tick.style.cssText = '');
    lit = [];
  }
  bar.addEventListener('pointermove', (e) => {
    if (reduced.matches) return;
    const r = bar.getBoundingClientRect();
    const k = (e.clientX-r.left) / r.width * (ticks.length-1);
    clear();
    for (let i=Math.max(0,Math.floor(k)-6);i<=Math.min(ticks.length-1,Math.ceil(k)+6);i++) {
      const amount = Math.exp(-.12*(k-i)**2);
      ticks[i].style.transform = 'scaleY(' + (1 + .67*amount) + ')';
      ticks[i].style.backgroundColor = 'color-mix(in srgb, var(--tone) ' + Math.round(85*amount) + '%, #50545a)';
      lit.push(ticks[i]);
    }
  }, {passive:true});
  bar.addEventListener('pointerleave', clear);
  bar.addEventListener('pointercancel', clear);
  slider.oninput = () => choose(Number(slider.value));
  for (const b of all('[data-step]')) b.onclick = () => choose(prefs.index + Number(b.dataset.step));
  q('.gv-lang').onclick = () => {prefs.zh = !prefs.zh; display(); save();};
  q('.gv-motion').onclick = () => {prefs.playing = !prefs.playing; art.update(); save();};
  q('.gv-wordmark').onclick = e => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {e.preventDefault(); choose(0);}
  };
  function close() {
    if (!modal) return;
    modal.hidden = true;
    modal = undefined;
    stage.inert = false;
    art.cover(false);
    clearTimeout(copyTimer);
    q('.gv-status').textContent = '';
    returning?.focus({preventScroll:true});
  }
  for (const link of all('[data-open]')) {
    link.onclick = e => {
      if (e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
      e.preventDefault();
      returning = link;
      modal = q('[data-panel="' + link.dataset.open + '"]');
      modal.hidden = false;
      stage.inert = true;
      art.cover(true);
      modal.querySelector('[data-close]').focus({preventScroll:true});
    };
  }
  for (const b of all('[data-close]')) b.onclick = close;
  q('.gv-mail').onclick = e => {if (e.target === modal) close();};
  for (const b of picks) b.onclick = () => {choose(Number(b.dataset.pick)); close();};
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
      status.textContent = bilingual('Address selected. Use Copy to save it.', '已选中邮箱地址，请手动复制');
    }
    clearTimeout(copyTimer);
    copyTimer = setTimeout(() => status.textContent = '', 3600);
  };
  document.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.metaKey || e.altKey || e.ctrlKey) return;
    if (modal) {
      if (e.key === 'Escape') { e.preventDefault(); close(); }
      if (e.key === 'Tab') {
        const nodes = Array.from(modal.querySelectorAll('button,a')).filter(el => el.getClientRects().length);
        const edge = e.shiftKey ? nodes[0] : nodes.at(-1);
        if (e.target === edge) { e.preventDefault(); (e.shiftKey ? nodes.at(-1) : nodes[0]).focus(); }
      }
      return;
    }
    if (e.target === slider || e.target.isContentEditable || e.target.matches?.('input,select,textarea')) return;
    if (options.embedded && e.target !== document.body && !root.contains(e.target)) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault(); choose(prefs.index + (e.key==='ArrowRight' ? 1 : -1));
    }
  });
  reduced.addEventListener('change', () => {
    if (reduced.matches) {prefs.playing = false; art.update();}
  });
  function customize() {
    root.style.setProperty('--sky', settings.accent);
    art.update();
  }
  restore(options.state);
  return {restore, settings, customize};
}
