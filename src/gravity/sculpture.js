import { listen, onLeave } from './lifecycle.js';
import { score } from './score.js';
import { ShaderMount, ditheringFragmentShader } from '@paper-design/shaders';
import source from './orbits.glsl?raw';
import { prints } from './palette';

const bound = (n, low, high) => Math.max(low, Math.min(n, high));
const rgb = (hex) =>
  hex
    .slice(1)
    .match(/../g)
    .map((v) => parseInt(v, 16) / 255);
const pigments = prints.map(([, , , ink]) => rgb(ink));
const pausePath = 'M5 4h3.5v12H5zM11.5 4H15v12h-3.5z';
const playPath = 'M6 3.5L16.5 10 6 16.5Z';

export function makeScene(root, settings, state, reduced) {
  const select = (query) => root.querySelector(query);
  const plane = select('.gv-webgl');
  const poster = select('.gv-poster');
  const box = select('.gv-art');
  const button = select('.gv-motion');
  let mount,
    last = 0,
    frame = 0,
    now = 0,
    cut = 1,
    from = state.index;
  let targetX = 0,
    targetY = 0,
    x = 0,
    y = 0;
  let onscreen = true,
    covered = false,
    pulse = 0;
  const params = () => ({
    u_clock: now,
    u_score: state.playing && !reduced.matches ? score.uniforms() : [0, 0, 0, 0],
    u_pulse: pulse,
    u_paper: Number(document.documentElement.dataset.theme === 'light'),
    u_pigment: pigments[state.index],
    u_previous: pigments[from],
    u_dot: settings.grain,
    u_scene: state.index,
    u_from: from,
    u_cut: cut,
    u_orbit: Number(settings.orbit),
    u_hand: [x, y],
    u_blue: rgb(settings.accent),
  });
  const fallback = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    poster.hidden = false;
    if (button) button.hidden = true;
    plane.hidden = true;
    mount?.dispose();
    mount = null;
  };
  try {
    // Use the Bayer grids and threshold calculation from the pinned Paper shader.
    const start = ditheringFragmentShader.indexOf('const int bayer2x2');
    const end = ditheringFragmentShader.indexOf('void main()', start);
    if (start < 0 || end <= start) throw Error('Dithering shader not found');
    const define = settings.all || state.index > 2 ? '#define SCULPTURES' : '';
    const glsl = source.replace(
      '// ORDERED_DITHER',
      define + String.fromCharCode(10) + ditheringFragmentShader.slice(start, end),
    );
    mount = new ShaderMount(
      plane,
      glsl,
      params(),
      {
        alpha: false,
        antialias: false,
        powerPreference: 'low-power',
      },
      0,
      0,
      1,
      settings.maxPixels || 890000,
    );
    mount.canvasElement.addEventListener('webglcontextlost', fallback, { once: true });
    if (button) button.hidden = false;
  } catch {
    fallback();
  }
  function visible() {
    return mount && onscreen && !document.hidden && !covered;
  }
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
    if (state.playing) {
      now += dt * settings.speed * (1 + pulse * 3.1);
      pulse = Math.max(0, pulse - dt * 1.28);
    }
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
      cut = reduced.matches || !state.playing || covered ? 1 : 0;
    }
    button?.setAttribute(
      'aria-label',
      state.zh
        ? state.playing
          ? '暂停动画'
          : '播放动画'
        : state.playing
          ? 'Pause animation'
          : 'Play animation',
    );
    button?.querySelector('path').setAttribute('d', state.playing ? pausePath : playPath);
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
    onLeave(() => {
      monitor.disconnect();
      fallback();
    });
    box.addEventListener(
      'pointermove',
      (e) => {
        if (!state.playing || reduced.matches || button?.contains(e.target)) return;
        const area = box.getBoundingClientRect();
        targetX = bound(((e.clientX - area.left) / area.width) * 2 - 1, -1, 1);
        targetY = bound(1 - ((e.clientY - area.top) / area.height) * 2, -1, 1);
      },
      { passive: true },
    );
    box.addEventListener(
      'pointerdown',
      (e) => {
        if (state.playing && !reduced.matches && !button?.contains(e.target)) pulse = 1;
      },
      { passive: true },
    );
    const center = () => {
      targetX = targetY = 0;
    };
    box.addEventListener('pointerleave', center);
    box.addEventListener('pointercancel', center);
    listen(window, 'ziang:theme', () => {
      // Also repaint paused canvases before the transition takes its snapshot.
      if (visible()) mount.setUniforms(params());
    });
    listen(document, 'visibilitychange', () => update());
    listen(window, 'pagehide', (e) => {
      if (!e.persisted) {
        monitor.disconnect();
        fallback();
      }
    });
  }
  return {
    update,
    cover(value) {
      covered = value;
      update();
    },
  };
}
