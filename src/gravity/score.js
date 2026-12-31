// Ascent II. All stems use a common transport, with a four-second pickup.
// No context, timer or sound fetch is started by visiting a page.
const layers = ['bed', 'prism', 'organ', 'kit', 'tops', 'circuit', 'piano'];
const effects = [
  'eBass',
  'eClick',
  'eHat',
  'heart',
  'rim',
  'tom',
  'grain',
  'reed',
  'tick',
  'snare',
  'pencil',
  'silk',
  'glass',
  'air',
];
export const keyTimes = [
  8.244, 9.752, 13.026, 16.739, 20.259, 21.759, 25.507, 30.251, 35.031, 40.237, 42.004, 46.245, 51.021,
  55.731, 59.013, 63.542, 67.016,
];

class Ascent extends EventTarget {
  constructor() {
    super();
    this.volume = 0.76;
    this.active = false;
    this.playing = false;
    this.loading = false;
    this.error = false;
    this.scope = 'home';
    this.light = false;
    this.scene = 0;
    this.hand = null;
    this.spectrum = [0, 0, 0, 0, 0, 0, 0];
    this.tickTime = -1;
    this.last = {};
    this.frame = { bass: 0, attack: 0, pulse: 0, height: 0, pressure: 0, color: 0, t: 0, key: 0 };
    this.head = 0;
    document.addEventListener('visibilitychange', () => this.focus());
    window.addEventListener('pagehide', () => {
      this.ctx?.suspend().catch(() => {});
    });
    window.addEventListener('pageshow', () => this.focus());
  }
  changed() {
    this.dispatchEvent(new Event('change'));
  }
  get time() {
    return this.ctx?.currentTime || 0;
  }
  position(now) {
    if (!this.playing) return this.head;
    const t = Math.max(0, now - this.anchor);
    // Wait on a whole bar of the intro if a slow connection needs more time.
    return this.opening && t >= 8 ? 4 + (t % 4) : t % 68;
  }
  get seconds() {
    return this.position(this.time);
  }
  uniforms() {
    if (!this.active || !this.playing) return [0, 0, 0, 0];
    const v = this.read();
    return [v.bass, Math.min(1, v.attack * (0.31 + 0.69 * v.pulse) + 0.5 * v.key), v.pressure, v.height];
  }
  param(p, value, s = 0.06, t = this.time) {
    p.cancelScheduledValues(t);
    p.setTargetAtTime(value, t, s);
  }
  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.ctx) this.param(this.master.gain, this.volume, 0.025);
  }
  init() {
    const ctx = (this.ctx = new (window.AudioContext || window.webkitAudioContext)({
      latencyHint: 'interactive',
    }));
    const bus = (this.bus = ctx.createGain()),
      root = (this.root = ctx.createGain()),
      fx = (this.fx = ctx.createGain());
    this.pan = ctx.createStereoPanner();
    this.filter = ctx.createBiquadFilter();
    this.filter.type = 'highshelf';
    this.filter.frequency.value = 2200;
    bus.connect(this.filter).connect(this.pan).connect(root);
    fx.connect(root);
    this.fx.gain.value = 0.86;
    const delay = ctx.createDelay(1),
      aux = (this.send = ctx.createGain()),
      damp = ctx.createBiquadFilter(),
      f = ctx.createGain();
    aux.gain.value = 0.24;
    delay.delayTime.value = 0.375;
    damp.frequency.value = 3200;
    f.gain.value = 0.41;
    aux.connect(delay).connect(damp);
    damp.connect(f).connect(delay);
    damp.connect(fx);
    this.meter = ctx.createAnalyser();
    this.meter.fftSize = 2048;
    this.meter.smoothingTimeConstant = 0.51;
    this.meter.maxDecibels = -13;
    this.meter.minDecibels = -86;
    this.bin = new Uint8Array(this.meter.frequencyBinCount);
    this.master = ctx.createGain();
    this.master.gain.value = this.volume;
    this.safety = ctx.createDynamicsCompressor();
    this.safety.threshold.value = -7;
    this.safety.knee.value = 6;
    this.safety.ratio.value = 6;
    this.safety.attack.value = 0.003;
    this.safety.release.value = 0.23;
    this.gate = ctx.createGain();
    this.gate.gain.value = 0;
    root
      .connect(this.meter)
      .connect(this.safety)
      .connect(this.master)
      .connect(this.gate)
      .connect(ctx.destination);
    this.tracks = {};
    for (const n of layers) {
      const g = ctx.createGain();
      g.connect(bus);
      this.tracks[n] = g;
    }

    this.bank = {};
    this.last = {};
    this.tickTime = -1;
    this.controller = new AbortController();
  }
  async fetchTrack(name, decoder, priority = 'auto') {
    const signal = this.controller.signal;
    const path = '/gravity/ascent-ii/' + name + '.mp3';
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        const res = await fetch(path, { signal, priority, cache: attempt ? 'reload' : 'default' });
        if (!res.ok) throw new Error('Missing audio ' + name);
        const data = await decoder.decodeAudioData(await res.arrayBuffer());
        if (signal.aborted) return;
        this.bank[name] = data;
        return;
      } catch (error) {
        if (signal.aborted || attempt) throw error;
      }
    }
  }
  async prepare() {
    const ctx = this.ctx,
      signal = this.controller.signal;
    // Use the exact eight-second opening as a quick start. A single click
    // unlocks Web Audio before any asynchronous work, including on mobile.
    await Promise.all([ctx.resume(), this.fetchTrack('opening', ctx, 'high')]);
    if (signal.aborted) return;
    if (this.head < 8) {
      this.launch(this.head, true);
      this.focus();
      this.changed();
    }
    for (const name of effects) {
      this.fetchTrack(name, ctx, name.startsWith('e') ? 'auto' : 'low').catch(() => {
        // A missing one-shot must never interrupt the score.
      });
    }
    // Decode long tracks at a lower sample rate on small devices to keep
    // their combined in-memory footprint under 100 MB. Output stays native.
    let decoder = ctx;
    if (matchMedia('(pointer: coarse)').matches || navigator.deviceMemory <= 4) {
      try {
        decoder = new OfflineAudioContext(2, 1, 24000);
      } catch {}
    }
    await Promise.all(layers.map((name) => this.fetchTrack(name, decoder)));
    if (signal.aborted) return;
    if (layers.some((n) => this.bank[n].duration < 71.97)) throw new Error('Incomplete score');
    const at = this.time + 0.052;
    this.launch(this.position(at), false, at);
    this.loading = false;
    this.focus();
    this.changed();
  }
  reset() {
    this.controller?.abort();
    clearTimeout(this.hideTimer);
    this.drop(false);
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.playing = false;
    this.opening = false;
    this.group = null;
    this.bank = {};
    this.tracks = null;
    this.head = 0;
    this.active = false;
    this.loading = false;
  }
  async toggle() {
    if (this.active) {
      this.active = false;
      this.drop(false);
      if (this.loading) this.reset();
      else this.focus();
      this.changed();
      return;
    }
    this.active = true;
    this.error = false;
    clearTimeout(this.hideTimer);
    this.loading = !this.ctx;
    this.changed();
    let ctx = this.ctx;
    try {
      if (!ctx) {
        this.init();
        ctx = this.ctx;
        await this.prepare();
      } else {
        await ctx.resume();
        this.focus();
      }
    } catch (e) {
      if (ctx && ctx !== this.ctx) return;
      this.reset();
      this.error = true;
      this.changed();
    }
  }
  focus() {
    clearTimeout(this.hideTimer);
    const ctx = this.ctx;
    if (!ctx) return;
    if (document.hidden || !this.active) {
      this.drop(false);
      this.param(this.gate.gain, 0, 0.023);
      this.hideTimer = setTimeout(() => {
        if ((!this.active || document.hidden) && this.ctx === ctx) ctx.suspend().catch(() => {});
      }, 155);
    } else if (this.playing) {
      this.param(this.gate.gain, 1, 0.039);
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
    }
  }
  launch(offset, opening = false, start = this.time + 0.041) {
    const ctx = this.ctx;
    const handoff = this.opening && !opening;
    const fade = handoff ? 0.15 : 0.045;
    if (this.group) {
      const old = this.group;
      for (const gain of old.fades) {
        const g = gain.gain;
        g.cancelScheduledValues(this.time);
        g.setValueAtTime(g.value, handoff ? start : this.time);
        g.linearRampToValueAtTime(0, start + fade);
      }
      old.src.forEach((s) => s.stop(start + fade + 0.012));
      setTimeout(() => old.fades.forEach((f) => f.disconnect()), 350);
    }
    this.anchor = start - offset;
    this.head = offset;
    this.opening = opening;
    const group = (this.group = { src: [], fades: [] });
    for (const n of opening ? ['opening'] : layers) {
      const s = ctx.createBufferSource();
      s.buffer = this.bank[n];
      const duration = opening ? 8 : 72;
      const extra = Math.max(0, s.buffer.duration - duration);
      const pre = extra > 0.017 ? Math.min(0.02302, extra * 0.58) : 0;
      s.loop = true;
      s.loopStart = pre + 4;
      s.loopEnd = pre + duration;
      const g = ctx.createGain();
      g.gain.value = 0;
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(1, start + fade);
      s.connect(g).connect(opening ? this.bus : this.tracks[n]);
      s.start(start, pre + offset);
      group.src.push(s);
      group.fades.push(g);
    }
    this.queueAt = Math.ceil(offset * 8);
    this.playing = true;
    this.shade(0.014);
  }
  seek(t) {
    if (this.loading) return;
    t = Math.max(0, Math.min(67.96, t));
    if (this.playing) this.launch(t);
    else this.head = t;
  }
  shade(sec = 0.19, at = this.time) {
    if (!this.ctx) return;
    const ink = this.scope === 'writing',
      high = this.scene === 2,
      rhythm = this.scene === 1,
      a = this.hand,
      lift = a ? 1 - a.y : 0,
      force = a ? a.y : 0,
      bright = this.light,
      calm = ink ? 0.8 : 1;
    const values = {
      bed: (a ? 0.88 : 1) * (ink ? 0.93 : 1),
      organ: (bright ? 0.85 : 1.09) * (high ? 1.42 : rhythm ? 0.78 : 1) * (a ? 0.55 + lift * 1.71 : 1),
      prism: (bright ? 1.3 : 0.96) * (rhythm ? 1.19 : 1) * (a ? 0.8 + lift * 1.24 : 1),
      kit: calm * (rhythm ? 1.28 : high ? 0.76 : 1) * (a ? 0.48 + force * 1.38 : 1),
      circuit: (a ? 0.68 + 0.96 * force : 1) * (ink ? 0.91 : 1),
      piano: (bright ? 1.14 : 1) * (ink ? 1.08 : 1) * (a ? 0.81 + 0.63 * lift : 1),
      tops: (ink ? 0.6 : 1) * (bright ? 1.19 : 0.97) * (rhythm ? 1.36 : 1) * (a ? 0.65 + force * 1.12 : 1),
    };
    for (const n of layers) this.param(this.tracks[n].gain, values[n], sec, at);
    this.param(this.bus.gain, a?.ink ? 0.53 : a ? 0.89 : 1, a?.ink ? 0.085 : 0.38, at);
    this.param(this.pan.pan, a ? (a.x - 0.5) * 0.38 : 0, 0.12);
    this.param(this.filter.gain, (bright ? 1.4 : -0.24) + (a ? (lift - 0.4) * 3.4 : 0), sec, at);
  }
  // Only existing performances are triggered. The recording and all gestures share an eighth-second grid.
  note(name, at, gain, rate = 1, pan = 0, sec = 0, send = 0.22, fi = 0) {
    if (!this.playing || !this.active || gain < 0.0001) return;
    const clock = Math.max(0, at - this.anchor);
    if (clock < 4) {
      const first = {
        heart: 'eBass',
        tom: 'eBass',
        tick: 'eClick',
        rim: 'eClick',
        snare: 'eClick',
        grain: 'eHat',
        pencil: 'eHat',
      };
      name = first[name];
      if (!name) return;
      rate = Math.max(0.86, Math.min(1.13, rate));
      gain *= 0.81 * clock * 0.25;
      send = 0;
      fi = 0.001;
    } else if (clock < 8 && name === 'reed') return;
    if (!this.bank[name]) return;
    const c = this.ctx,
      s = c.createBufferSource(),
      p = c.createStereoPanner(),
      g = c.createGain();
    const t = Math.max(at, c.currentTime);
    s.buffer = this.bank[name];
    s.playbackRate.value = rate;
    p.pan.value = Math.min(0.92, Math.max(-0.92, pan));
    const life = sec ? Math.min(s.buffer.duration / rate, sec) : s.buffer.duration / rate;
    const fall = sec ? Math.min(life * 0.55, 0.35) : 0.018;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(gain, t + Math.max(0.002, fi));
    g.gain.setValueAtTime(gain, t + life - fall);
    g.gain.linearRampToValueAtTime(0, t + life);
    s.connect(p).connect(g).connect(this.fx);
    if (send) {
      const d = c.createGain();
      d.gain.value = send;
      g.connect(d).connect(this.send);
    }
    s.start(t);
    s.stop(t + life + 0.005);
  }
  next() {
    return Math.ceil((this.time + 0.009 - this.anchor) * 8) / 8 + this.anchor;
  }
  harmony(t) {
    t = ((t + 68) % 68) - 4;
    return t >= 52 && t < 58
      ? [-2, 5, 10, 12, 17]
      : (t >= 24 && t < 28) || (t >= 36 && t < 40) || (t >= 48 && t < 52)
        ? [-4, 3, 8, 12, 15]
        : (t >= 28 && t < 32) || (t >= 40 && t < 48)
          ? [-7, 0, 5, 12, 17]
          : [0, 7, 12, 19, 24];
  }
  cue(kind, x = 0.5) {
    if (!this.active || !this.playing) return;
    const t = this.time + 0.004;
    if (t - (this.last[kind] ?? -10) < (kind === 'turn' ? 0.136 : 0.11)) return;
    this.last[kind] = t;
    const u = this.next(),
      pan = (x - 0.5) * 1.4;
    const play = (...a) => this.note(...a);
    if (kind === 'theme') {
      const up = this.light;
      play('air', t, 0.053, up ? 1.2 : 0.84, pan, 1.77, 0.77);
      play('glass', u + 0.125, up ? 0.078 : 0.065, up ? 0.86 : 0.49, pan, 0.91, 0.94);
      play('reed', u + 0.25, 0.049, up ? 2 : 1, pan, 1.25, 1.4, 0.16);
      play('heart', u, 0.075, 0.81, 0);
    } else if (kind === 'turn' || kind === 'route') {
      play('tick', t, 0.041, 1.04, pan);
      play('silk', t, kind === 'turn' ? 0.043 : 0.025, 1.09, pan, 0.75, 0.43);
      play('heart', u + 0.125, 0.082, 0.96, pan * 0.33);
      const j = this.scene === 1 ? 1 : this.scene === 2 ? 3 : 2;
      const tones = this.harmony(u - this.anchor);
      play('reed', u + 0.125, 0.047, 2 ** (tones[j] / 12), pan, 0.83, 1.15, 0.06);
      if (this.scene === 1) {
        play('rim', u, 0.039, 1.08, -0.18);
        play('tom', u + 0.25, 0.053, 1.23, 0.19);
      }
      if (this.scene === 2) play('reed', u + 0.375, 0.043, 1, pan * 0.35, 1.28, 0.9, 0.21);
    } else if (kind === 'down') {
      play('tick', t, 0.049, 0.85, pan);
      play('heart', u, 0.067, 0.91, pan * 0.16);
    } else if (kind === 'release') {
      play('rim', t, 0.033, 0.65, pan);
      play('glass', u, 0.036, 0.56, pan, 1.13, 1.1);
    } else if (kind === 'draw') {
      play('tick', t, 0.031, 0.73, pan);
      play('reed', u, 0.06, 2, pan, 0.56, 0.94, 0.059);
    } else play('tick', t, 0.032, 1.18, pan, 0.19, 0.68);
  }
  grab(x, y, ink) {
    if (!this.active || !this.playing) return;
    this.hand = { x, y, ink, speed: 0.22, last: this.time };
    clearInterval(this.task);
    this.schedule();
    this.task = setInterval(() => this.schedule(), 24);
    if (!ink) {
      const u = this.next(),
        chord = this.harmony(u - this.anchor);
      this.note(
        'reed',
        u,
        0.044 * (1 - y),
        2 ** (chord[Math.min(4, Math.floor(5 * x))] / 12),
        x - 0.5,
        0.8,
        0.92,
        0.055,
      );
      this.note('tom', u, 0.063 * y, 0.99, x - 0.5);
    }
    this.cue(ink ? 'draw' : 'down', x);
    this.shade(0.073, this.next());
  }
  move(x, y) {
    if (!this.hand) return;
    const h = this.hand,
      dt = Math.max(0.012, this.time - h.last);
    h.speed = Math.min(1, (Math.hypot(h.x - x, h.y - y) / dt) * 0.73);
    h.x = x;
    h.y = y;
    h.last = this.time;
    this.shade(0.086);
  }
  drop(sound = true) {
    if (!this.hand) return;
    const x = this.hand.x;
    if (sound) this.cue('release', x);
    clearInterval(this.task);
    this.hand = null;
    this.shade(0.33);
  }
  schedule() {
    if (!this.playing || this.ctx.state !== 'running') return;
    const now = this.time;
    this.queueAt = Math.max(this.queueAt, Math.ceil((now - this.anchor - 0.012) * 8));
    while (this.anchor + this.queueAt / 8 < now + 0.076) {
      const n = this.queueAt++,
        k = n % 16,
        t = this.anchor + n / 8,
        h = this.hand;
      if (!h || !this.active) continue;
      const pan = (h.x - 0.5) * 1.38,
        lift = 1 - h.y,
        drum = h.y;
      const chord = this.harmony(n / 8),
        s = h.speed * Math.exp(-Math.max(0, now - h.last - 0.035) * 7);
      const key = Math.max(0, Math.min(4, Math.floor(h.x * 5)));
      if (h.ink) {
        if (s > 0.055) {
          this.note('pencil', t, 0.109 * Math.sqrt(s), 0.72 + lift * 0.57, pan, 0.231, 0.056, 0.028);
          if (k % 2 === 0)
            this.note(
              'reed',
              t,
              0.035 + 0.032 * s,
              2 ** (chord[Math.round(4 * lift)] / 12),
              pan,
              0.51,
              1.36,
              0.05,
            );
        }
        continue;
      }
      if (k % 4 === 0) {
        this.note('reed', t, 0.011 + lift * 0.087, 2 ** (chord[key] / 12), pan, 0.91, 1.3, 0.104);
        if (lift > 0.54)
          this.note('reed', t, 0.055 * lift, 2 ** (chord[0] / 12), pan * 0.35, 1.06, 0.81, 0.182);
      }
      if (k % 8 === 2 && lift > 0.43)
        this.note('reed', t, 0.048 * lift, 2 ** (chord[(key + 2) % 5] / 12), -pan, 0.709, 0.97, 0.088);
      if (k % 4 === 0) this.note('heart', t, 0.017 + drum * 0.152, 1.02, pan * 0.23);
      if (k % 4 === 2) this.note('tom', t, 0.016 + drum * 0.112, 0.89 + 0.36 * h.x, -pan);
      if (k % 2 === 1 && s > 0.11) this.note('rim', t, 0.004 + s * 0.027, 0.8 + lift * 0.65, pan);
      if (k % 8 === 4) this.note('snare', t, 0.007 + 0.07 * drum, 0.79 + h.x * 0.26, -pan * 0.44);
      if (k % 2 === 0 || s > 0.38)
        this.note('grain', t, 0.021 * (0.33 + s + drum), 0.77 + lift * 0.56, pan, 0.152);
    }
  }
  read() {
    const v = this.frame,
      now = this.time;
    if (!this.active || !this.playing || document.hidden) {
      this.spectrum.fill(0);
      v.bass = v.attack = v.pulse = v.height = v.pressure = v.color = v.key = 0;
      return v;
    }
    if (now === this.tickTime) return v;
    this.tickTime = now;
    this.meter.getByteFrequencyData(this.bin);
    const f = [30, 109, 231, 420, 965, 1800, 5500, 14500];
    for (let i = 0; i < 7; i++) {
      let m = 0;
      const step = this.ctx.sampleRate / this.meter.fftSize;
      for (let k = Math.round(f[i] / step); k < Math.round(f[i + 1] / step); k++)
        m = Math.max(m, this.bin[k] || 0);
      this.spectrum[i] = Math.min(1, m / 209);
    }
    const time = this.seconds;
    v.key = 0;
    for (const t of keyTimes)
      if (time >= t && time < t + 1.65) {
        v.key = Math.max(v.key, Math.exp(-3.3 * (time - t)) * (1 - Math.exp(-68 * (time - t))));
      }
    v.t = time;
    v.bass = this.spectrum[0] ** 2;
    v.attack = Math.exp(-((time * 2) % 1) * 5.2);
    v.pulse = 0.37 * this.spectrum[2] + 0.37 * this.spectrum[3] + 0.26 * this.spectrum[5];
    v.pressure += ((this.hand ? 1 : 0) - v.pressure) * 0.176;
    v.height += ((this.hand ? 1 - this.hand.y : 0.5) - v.height) * 0.12;
    v.color = this.spectrum[4];
    return v;
  }
}

export const score = new Ascent();
