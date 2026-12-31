import { listen, onLeave } from './lifecycle.js';
import { score } from './score.js';
// Two pen plots. Geometry stays in normalized coordinates so a drawing
// survives orientation changes, resizing and language switches.
const { sin, cos, PI, exp } = Math,
  tau = 2 * PI;
export function makeLines(canvas, state, reduced) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return { update() {}, cover() {} };
  const ink = canvas.dataset.lines === 'ink';
  let paper = document.documentElement.dataset.theme === 'light';
  const reset = document.querySelector('[data-redraw]');
  let w = 0,
    h = 0,
    frame = 0,
    last = 0,
    clock = 0;
  let visible = true,
    covered = false,
    x = 0,
    y = 0,
    tx = 0,
    ty = 0;
  let pointer = null,
    stroke = [],
    shock = 0,
    center = 0.5;
  const dpr = () => Math.min(2.25, window.devicePixelRatio || 1);
  function size() {
    const rect = canvas.getBoundingClientRect();
    const d = dpr();
    w = rect.width;
    h = rect.height;
    canvas.width = Math.round(w * d);
    canvas.height = Math.round(h * d);
    ctx.setTransform(d, 0, 0, d, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    update();
  }
  const music = () => state.playing && !reduced.matches && score.active ? score.read() : null;
  function waves(t) {
    const count = Math.max(28, Math.min(66, Math.round(h / 5)));
    const twist = 0.85 * sin(0.82 * t) + 1.2 * x;
    const gap = shock * 0.15 + (music()?.bass || 0) * 0.009;
    ctx.lineWidth = Math.max(0.68, w / 820);
    ctx.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    for (let j = 0; j <= count; j++) {
      const k = j / count,
        a = k - 0.5;
      ctx.strokeStyle = paper ? (j % 9 === 0 ? '#06399e' : '#154aff') : j % 9 === 0 ? '#65ceff' : '#009bfa';
      ctx.globalAlpha = 0.47 + 0.34 * (0.5 + 0.5 * cos(t - k * tau));
      ctx.beginPath();
      for (let i = 0; i <= 184; i++) {
        const u = i / 184,
          mid = sin(PI * u);
        const p = 7.15 * u - 0.96 * t + twist;
        const curl = cos(5.1 * u + 1.18 * t);
        const e = a * (0.74 + 0.4 * curl);
        const X = 0.02 + 0.96 * u + 0.052 * a * sin(p + 2.3);
        const Y =
          0.512 +
          0.116 * (0.5 - u) +
          (0.16 + 0.122 * mid) * sin(p + 2 * e) +
          0.26 * a * cos(2 * p + 0.74 * t) +
          y * 0.16 * mid +
          gap * sin(37 * (u - center) - 12 * (1 - shock)) * exp(-6 * (u - center) ** 2);
        ctx.lineTo(X * w, (0.5 + 0.5 * Math.tanh((Y - 0.5) * 2.16)) * h);
      }
      ctx.stroke();
    }
  }
  function knot(t) {
    const count = Math.max(36, Math.min(74, Math.round(w / 10)));
    const radius = Math.min(w, h) * 0.142 * (1 + (music()?.bass || 0) * 0.026);
    const rot = 0.28 * t + x * 0.6,
      tilt = 0.34 * sin(t * 0.38) + 0.45 * y;
    const turn = cos(rot),
      roll = sin(rot);
    const c = cos(tilt),
      s = sin(tilt);
    ctx.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    for (let j = 0; j < count; j++) {
      const a = (j / count) * tau;
      ctx.lineWidth = (j % 9 === 0 ? 1.35 : 0.82) * Math.min(1.27, w / 550 + 0.29);
      ctx.strokeStyle = paper
        ? j % 13 === 0
          ? '#b82600'
          : '#f2420a'
        : j % 13 === 0
          ? '#ffad6c'
          : '#ff6525';
      ctx.globalAlpha = 0.42 + 0.27 * cos(a + 0.56 * t);
      ctx.beginPath();
      for (let n = 0; n <= 320; n++) {
        const u = (n / 320) * tau;
        const phi = a + u * 4 + 0.53 * t;
        const d = 1.88 + 0.77 * cos(3 * u + 0.27 * t) + 0.43 * cos(phi);
        const A = d * cos(2 * u);
        const B = d * sin(2 * u);
        const C = 1.1 * sin(3 * u + 0.27 * t) + 0.44 * sin(phi);
        const X = A * turn - B * roll;
        const Y = (A * roll + B * turn) * c - C * s;
        const Z = C * c + (A * roll + B * turn) * s;
        const scale = radius * (1 + 0.048 * Z);
        ctx.lineTo(w * 0.5 + X * scale, h * 0.5 + Y * scale);
      }
      ctx.closePath();
      ctx.stroke();
    }
  }
  function drawing(t) {
    ctx.globalCompositeOperation = paper ? 'source-over' : 'lighter';
    const trail = Math.min(w, h) * 0.068 * (1 + (music()?.pulse || 0) * 0.18);
    const size = stroke.length;
    const coords = stroke.map(([px, py], i) => {
      const [x0, y0] = stroke[Math.max(0, i - 4)];
      const [x1, y1] = stroke[Math.min(size - 1, i + 4)];
      const a = Math.atan2((y1 - y0) * h, (x1 - x0) * w) + PI * 0.5;
      return [px * w, py * h, a, i / size];
    });
    for (let j = 0; j < 37; j++) {
      const l = j / 36,
        phi = l * tau;
      ctx.beginPath();
      ctx.lineWidth = 0.85;
      ctx.strokeStyle = paper ? (j % 8 === 0 ? '#be2905' : '#f2420a') : j % 8 === 0 ? '#ffc485' : '#ff6525';
      ctx.globalAlpha = 0.55;
      for (const [px, py, dir, u] of coords) {
        const theta = phi + u * 8 + 0.65 * t;
        const r = trail * (0.12 + 0.88 * sin(u * PI)) * (0.8 + 0.25 * cos(12 * u + t));
        const offset = r * cos(theta);
        const extra = 0.43 * r * sin(theta);
        ctx.lineTo(px + offset * cos(dir) + extra * sin(dir), py + offset * sin(dir) - extra * cos(dir));
      }
      ctx.stroke();
    }
  }
  function paint() {
    ctx.clearRect(0, 0, w, h);
    if (!ink) waves(clock);
    else if (stroke.length > 1) drawing(clock);
    else knot(clock);
  }
  function tick(now) {
    frame = 0;
    if (!visible || covered || document.hidden || w < 1 || h < 1) return;
    if (state.playing && now - last < 32) {
      frame = requestAnimationFrame(tick);
      return;
    }
    const dt = Math.min(70, now - last) / 1000;
    last = now;
    if (state.playing) {
      clock += dt * 0.85;
      x += (tx - x) * (1 - exp(-dt * 6));
      y += (ty - y) * (1 - exp(-dt * 6));
      shock = Math.max(0, shock - dt * 0.77);
    }
    paint();
    if (state.playing) frame = requestAnimationFrame(tick);
  }
  function update() {
    if (!frame) frame = requestAnimationFrame(tick);
  }
  function position(e) {
    const rect = canvas.getBoundingClientRect();
    return [(e.clientX - rect.left) / w, (e.clientY - rect.top) / h];
  }
  function add(x, y) {
    const prev = stroke.at(-1);
    if (prev && Math.hypot((prev[0] - x) * w, (prev[1] - y) * h) < 2) return;
    stroke.push([x, y]);
    if (stroke.length > 460) stroke.shift();
    update();
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (!e.isPrimary || e.button !== 0) return;
    const [u, v] = position(e);
    if (!ink) {
      if (state.playing && !reduced.matches) {
        shock = 1;
        center = u;
      }
      return;
    }
    pointer = e.pointerId;
    canvas.setPointerCapture(pointer);
    stroke = [];
    add(u, v);
  });
  canvas.addEventListener(
    'pointermove',
    (e) => {
      if (!e.isPrimary) return;
      const [u, v] = position(e);
      if (pointer === e.pointerId) add(u, v);
      else if (state.playing && !reduced.matches) {
        tx = u * 2 - 1;
        ty = v * 2 - 1;
      }
    },
    { passive: true },
  );
  canvas.addEventListener('pointerleave', () => {
    tx = ty = 0;
  });
  function end() {
    pointer = null;
  }
  canvas.addEventListener('pointerup', end);
  canvas.addEventListener('pointercancel', end);
  canvas.addEventListener('lostpointercapture', end);
  if (reset)
    reset.onclick = () => {
      stroke = [];
      clock = 0;
      x = y = tx = ty = 0;
      update();
      if (state.playing && !reduced.matches)
        canvas.animate(
          [
            { opacity: 0.24, scale: '.9' },
            { opacity: 1, scale: '1' },
          ],
          { duration: 600, easing: 'cubic-bezier(.2,.8,.2,1)' },
        );
    };
  listen(window, 'ziang:theme', () => {
    paper = document.documentElement.dataset.theme === 'light';
    if (visible && w && h) paint();
  });
  const resize = new ResizeObserver(size);
  resize.observe(canvas);
  const monitor = new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    update();
  });
  monitor.observe(canvas);
  onLeave(() => {
    covered = true;
    resize.disconnect();
    monitor.disconnect();
    cancelAnimationFrame(frame);
  });
  listen(document, 'visibilitychange', update);
  size();
  return {
    update,
    cover(v) {
      covered = v;
      update();
    },
  };
}
