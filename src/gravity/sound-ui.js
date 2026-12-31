import { moving } from './effects.js';
import { score as music, keyTimes } from './score.js';
import { listen, onLeave } from './lifecycle.js';

const envelope = [
  0.032, 0.196, 0.31, 0.268, 0.386, 0.519, 0.467, 0.404, 0.432, 0.418, 0.46, 0.443, 0.406, 0.416, 0.415,
  0.433, 0.655, 0.673, 0.618, 0.614, 0.577, 0.615, 0.715, 0.758, 0.737, 0.751, 0.783, 0.729, 0.708, 0.705,
  0.696, 0.65, 0.742, 0.796, 0.754, 0.719, 0.785, 0.815, 0.809, 0.847, 0.846, 0.845, 0.868, 0.751, 0.703,
  0.804, 0.777, 0.722, 0.746, 0.744, 0.837, 0.797, 0.762, 0.794, 0.747, 0.858, 0.812, 0.765, 0.859, 0.942,
  0.982, 0.99, 0.966, 1.0, 0.87, 0.763, 0.846, 0.854, 0.863, 0.884, 0.962, 0.995, 0.897, 0.797, 0.907, 0.884,
  0.944, 0.941, 0.951, 0.977, 0.887, 0.883, 0.766, 0.769, 0.759, 0.721, 0.687, 0.625, 0.562, 0.523,
];
const $ = (s) => document.querySelector(s);
const all = (s) => [...document.querySelectorAll(s)];

export function bindSound(home, selected) {
  const doc = document.documentElement;
  const ink = !!$('[data-lines="ink"]');
  let index = home ? selected : ink ? 2 : document.body.classList.contains('projects') ? 1 : 0;
  function setScene(i, fire = true) {
    const change = i !== index;
    music.scene = index = i;
    if (fire && change) {
      music.cue('turn', 0.18 + 0.31 * i);
      ripple(0.12 + 0.38 * i);
    }
    music.shade(0.205);
  }
  music.drop(false);
  music.scope = ink ? 'writing' : home ? 'home' : 'other';
  music.light = doc.dataset.theme === 'light';
  setScene(index, false);
  const panel = $('.au');
  if (!panel || !(window.AudioContext || window.webkitAudioContext)) return;
  panel.hidden = false;
  const play = $('.au-play'),
    more = $('.au-more'),
    mixer = $('#au-mixer'),
    wave = $('.au-wave canvas'),
    seek = $('.au-wave input'),
    level = $('.mix-level'),
    bars = all('.au .bars i'),
    name = $('.au-name'),
    levelval = $('.au-db');
  const graph = wave.getContext('2d');
  const words = (en, zh) => (doc.lang.startsWith('zh') ? zh : en);
  const art = home?.querySelector('.gv-art'),
    hint = document.createElement('span');
  if (art) {
    hint.className = 'au-hint';
    hint.setAttribute('aria-hidden', 'true');
    art.append(hint);
  }
  const dial = all('.gv-ticks i');
  const describe = (el, text) => {
    el.setAttribute('aria-label', text);
    el.title = text;
  };
  function label() {
    const on = music.active;
    play.setAttribute('aria-pressed', on ? 'true' : 'false');
    panel.classList.toggle('live', on);
    play.setAttribute('aria-busy', String(music.loading && !music.playing));
    seek.disabled = music.loading;
    name.textContent = music.error
      ? words('Retry', '重试')
      : music.loading && !music.playing
        ? '···'
        : on
          ? words('Mute', '静音')
          : words('Listen', '聆听');
    describe(
      play,
      music.error
        ? words('Retry audio', '重试播放')
        : on
          ? words('Mute sound · M', '静音 · M')
          : words('Play Ascent II · M', '播放《升轨 II》 · M'),
    );
    describe(more, words('Sound controls', '音乐控制'));
    describe(level, words('Volume', '音量'));
    describe(seek, words('Seek in Ascent II', '播放进度'));
    $('.au-title').textContent = words('Ascent II', '升轨 II');
    $('.au-help').textContent = ink
      ? words('Draw to play the upper voices.', '画线，让高音跟随笔触。')
      : home
        ? words('Drag up for organ, down for drums.', '在星球上往上拖，管风琴渐强。往下拖，鼓组靠前。')
        : words('Music continues across pages.', '翻页时，音乐会继续。');
    if (art) {
      hint.textContent = words('↕  DRAG TO PLAY', '↕  拖动改变配器');
      art.classList.toggle('au-enabled', on);
    }
  }
  function options(visible) {
    more.setAttribute('aria-expanded', String(visible));
    mixer.hidden = !visible;
    if (visible) {
      paintTime(music.seconds);
      seek.value = music.seconds;
      mixer.style.removeProperty('translate');
      const r = mixer.getBoundingClientRect();
      mixer.style.translate =
        Math.round(Math.min(innerWidth - 12 - r.right, Math.max(0, 12 - r.left))) + 'px 0';
    }
  }
  function volume(v) {
    level.value = Math.round(v * 100);
    levelval.textContent = level.value + '%';
    level.style.setProperty('--v', level.value + '%');
  }
  volume(music.volume);
  const observer = new MutationObserver(label);
  observer.observe(doc, { attributeFilter: ['lang'] });
  onLeave(() => observer.disconnect());
  function press() {
    music.toggle();
  }
  play.onclick = press;
  more.onclick = () => options(mixer.hidden);
  listen(window, 'resize', () => options(false));
  listen(
    window,
    'pointerdown',
    (e) => {
      if (!panel.contains(e.target)) options(false);
    },
    { capture: true },
  );
  listen(window, 'focusin', (e) => {
    if (!panel.contains(e.target)) options(false);
  });
  listen(document, 'keydown', (e) => {
    if (e.key === 'Escape' && !mixer.hidden) {
      options(false);
      more.focus();
      return;
    }
    if (
      !e.repeat &&
      !e.isComposing &&
      e.key.toLowerCase() === 'm' &&
      !e.metaKey &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.target.closest('input,select,textarea,[contenteditable]')
    ) {
      e.preventDefault();
      press();
    }
  });
  let scrubbing = false;
  level.oninput = () => {
    music.setVolume(Number(level.value) / 100);
    volume(music.volume);
  };
  seek.oninput = () => {
    scrubbing = true;
    paintTime(+seek.value);
  };
  seek.onchange = () => {
    music.seek(Number(seek.value));
    scrubbing = false;
    if (!music.active) paintTime(music.seconds);
  };
  seek.addEventListener('pointercancel', () => (scrubbing = false));
  function paintTime(sec) {
    const stage =
      sec < 4
        ? ['Beat', '电子鼓']
        : sec < 8.24
          ? ['Strings', '弦乐']
          : sec < 18
            ? ['Piano', '钢琴']
            : sec < 24
              ? ['Drums', '鼓组']
              : sec < 36
                ? ['Organ', '管风琴']
                : sec < 52
                  ? ['Rise', '渐强']
                  : sec < 62
                    ? ['Zenith', '合奏']
                    : ['Return', '回落'];
    $('.phase').textContent = words(...stage);
    $('.clock').textContent =
      '0' + Math.floor(sec / 60) + ':' + String(Math.floor(sec % 60)).padStart(2, '0');
    const style = getComputedStyle(panel),
      color = style.getPropertyValue('--tone').trim(),
      grey = style.getPropertyValue('--edge-ink').trim();
    graph.clearRect(0, 0, 540, 88);
    for (let i = 0; i < 90; i++) {
      const h = 7 + envelope[i] * 66;
      graph.fillStyle = i / 90 < sec / 68 ? color : grey;
      graph.fillRect(6 * i + 2, 44 - h * 0.5, 3, h);
    }
    graph.fillStyle = color;
    for (const t of keyTimes) graph.fillRect((537 * t) / 68, 1, 2, 3);
    graph.fillStyle = style.getPropertyValue('--text-ink');
    graph.fillRect(Math.round((537 * sec) / 68), 1, 3, 86);
  }
  function ripple(where) {
    if (!music.active || !moving()) return;
    dial.forEach((el, k) => {
      if (el.getClientRects().length)
        el.animate(
          [
            { scale: '1 1' },
            { scale: '1 1.98', backgroundColor: 'var(--tone)', offset: 0.32 },
            { scale: '1 1' },
          ],
          { duration: 510, delay: Math.abs(k / 120 - where) * 680, easing: 'ease-out' },
        );
    });
  }
  // The empty essay index becomes a two-line fragment while the pen is on the page.
  const poem = $('.writing-stage .heading-text p');
  const original = poem?.innerHTML;
  let written = false;
  function revealPoem() {
    if (!poem || written) return;
    written = true;
    poem.classList.add('au-poem');
    poem.innerHTML =
      '<span lang="en" class="en">When the light left that star,<br>we were still strangers.</span><span lang="zh-Hans" class="zh">光从那颗星出发时，<br>我们还不认识。</span>';
    if (moving())
      for (const line of poem.querySelectorAll('span')) {
        let i = 0;
        for (const node of [...line.childNodes])
          if (node.nodeType === 3) {
            const row = document.createElement('span');
            row.textContent = node.textContent;
            node.replaceWith(row);
            row.animate(
              [
                { opacity: 0, filter: 'blur(3px)' },
                { opacity: 1, filter: 'blur(0px)' },
              ],
              { duration: 890, delay: 520 * i++, easing: 'ease-out', fill: 'backwards' },
            );
          }
      }
  }
  if (poem)
    $('[data-redraw]')?.addEventListener('click', () => {
      written = false;
      poem.classList.remove('au-poem');
      poem.innerHTML = original;
    });
  let hold = null,
    oldX = 0,
    oldY = 0;
  function pointer(e) {
    const b = hold.area.getBoundingClientRect(),
      clamp = (n) => Math.max(0, Math.min(1, n));
    const x = clamp((e.clientX - b.left) / b.width),
      y = clamp((e.clientY - b.top) / b.height);
    oldX = x;
    oldY = y;
    return [x, y];
  }
  listen(
    document,
    'pointerdown',
    (e) => {
      const area = e.target.closest('.gv-art, canvas[data-lines], [data-figure]');
      if (!area || e.target.closest('button,a') || e.button !== 0 || !e.isPrimary || hold) return;
      if (area.dataset.lines === 'ink') revealPoem();
      if (!music.active || !music.playing) return;
      hold = { id: e.pointerId, area };
      const [x, y] = pointer(e);
      music.grab(x, y, area.dataset.lines === 'ink');
      if (art) art.classList.add('au-drag');
    },
    { capture: true },
  );
  listen(
    document,
    'pointermove',
    (e) => {
      if (!hold || e.pointerId !== hold.id) return;
      music.move(...pointer(e));
    },
    { capture: true },
  );
  function finish(e) {
    if (!hold || (e && e.pointerId !== hold.id)) return;
    hold = null;
    music.drop();
    if (art) {
      art.classList.remove('au-drag');
      label();
    }
  }
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    listen(document, k, finish, { capture: true });
  listen(window, 'blur', () => finish(null));
  listen(window, 'ziang:theme', () => {
    music.light = doc.dataset.theme === 'light';
    music.cue('theme', 0.77);
    music.shade(0.26);
    ripple(0.77);
  });
  listen(document, 'click', (e) => {
    const b = e.target.closest('button,[data-open],.gv-contact');
    if (b && !panel.contains(b) && !b.matches('.theme-switch,[data-step],[data-pick]'))
      music.cue('tick', e.clientX / innerWidth);
  });
  listen(document, 'change', (e) => {
    if (e.target.matches('[data-topic]')) music.cue('tick');
  });
  const lengths = [0.3, 0.45, 0.69, 1, 0.61, 0.47, 0.3],
    order = [5, 3, 2, 0, 1, 4, 6];
  let last = -100,
    wasOn = true,
    frame = 0;
  function restart() {
    label();
    if (!music.active) {
      hold = null;
      art?.classList.remove('au-drag');
    }
    if (!frame) frame = requestAnimationFrame(update);
  }
  function update(now) {
    frame = 0;
    const on = music.active && music.playing;
    if (now - last > 31 && (wasOn || on || !mixer.hidden)) {
      last = now;
      const m = music.read();
      const move = moving();
      for (let i = 0; i < 7; i++) {
        const h = on
          ? move
            ? 2 + 20 * (0.58 + lengths[i] * 0.52) * music.spectrum[order[i]] ** 2
            : lengths[i] * 22
          : 3 + lengths[i] * 10;
        bars[i].style.height = h.toFixed(1) + 'px';
      }
      if (hold && art && on) {
        const word =
          oldY < 0.37
            ? words('ORGAN', '管风琴')
            : oldY > 0.61
              ? words('DRUMS', '鼓组')
              : words('PULSE', '脉冲');
        if (hint.textContent !== word) hint.textContent = word;
      }
      if (!mixer.hidden && !scrubbing) {
        seek.value = music.seconds;
        paintTime(music.seconds);
      }
      if (art) {
        const v = on && move ? m.pulse * 0.071 + m.attack * (0.048 + 0.067 * m.bass) + m.key * 0.161 : 0;
        home.style.setProperty('--z-pulse', (1 + v).toFixed(3));
        if (art.querySelector('.gv-webgl[hidden]')) {
          const poster = art.querySelector('.gv-poster');
          poster.style.scale = 1 + v * 0.12;
          poster.style.rotate = (on && hold && move ? (oldX - 0.5) * 12 : 0) + 'deg';
        }
      }
      wasOn = on;
    }
    if (on || wasOn) frame = requestAnimationFrame(update);
  }
  listen(music, 'change', restart);
  onLeave(() => {
    cancelAnimationFrame(frame);
    music.drop(false);
  });
  restart();
  return setScene;
}
