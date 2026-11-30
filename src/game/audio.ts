/* ------------------------------------------------------------------ *
 *  Procedural audio engine. No samples — every sound is synthesised.
 * ------------------------------------------------------------------ */

type Ctx = AudioContext;

export class GameAudio {
  ctx: Ctx | null = null;
  private master: GainNode | null = null;
  private musicBus: GainNode | null = null;
  private sfxBus: GainNode | null = null;
  private ambientBus: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private thunderGain: GainNode | null = null;
  private engineGain: GainNode | null = null;
  private engineOscA: OscillatorNode | null = null;
  private engineOscB: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private nextNoteTime = 0;
  private step = 0;
  private running = false;
  private volumes = { master: 0.8, music: 0.5, sfx: 0.85 };
  private rainLevel = 1;
  private muted = false;

  async unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volumes.master;
      this.master.connect(this.ctx.destination);
      this.musicBus = this.ctx.createGain();
      this.musicBus.gain.value = this.volumes.music * 0.5;
      this.musicBus.connect(this.master);
      this.sfxBus = this.ctx.createGain();
      this.sfxBus.gain.value = this.volumes.sfx;
      this.sfxBus.connect(this.master);
      this.ambientBus = this.ctx.createGain();
      this.ambientBus.gain.value = 0.9;
      this.ambientBus.connect(this.master);
      this.noiseBuffer = this.makeNoise(2.4);
      this.buildAmbience();
      this.startMusic();
    }
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => undefined);
  }

  private makeNoise(seconds: number) {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  private buildAmbience() {
    const ctx = this.ctx!;
    if (!this.noiseBuffer || !this.ambientBus) return;

    // rain — filtered noise, gently modulated
    const rain = ctx.createBufferSource();
    rain.buffer = this.noiseBuffer;
    rain.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 850;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 7200;
    this.rainGain = ctx.createGain();
    this.rainGain.gain.value = 0;
    rain.connect(hp).connect(lp).connect(this.rainGain).connect(this.ambientBus);
    rain.start();

    // wind — low rumble
    const wind = ctx.createBufferSource();
    wind.buffer = this.noiseBuffer;
    wind.loop = true;
    const wl = ctx.createBiquadFilter();
    wl.type = "lowpass";
    wl.frequency.value = 340;
    this.windGain = ctx.createGain();
    this.windGain.gain.value = 0.04;
    wind.connect(wl).connect(this.windGain).connect(this.ambientBus);
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 0.07;
    lfoGain.gain.value = 0.025;
    lfo.connect(lfoGain).connect(this.windGain.gain);
    lfo.start();
    wind.start();

    // thunder bus (used by thunder())
    this.thunderGain = ctx.createGain();
    this.thunderGain.gain.value = 0.9;
    this.thunderGain.connect(this.ambientBus);

    // engine
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = "lowpass";
    this.engineFilter.frequency.value = 420;
    this.engineFilter.Q.value = 5;
    this.engineGain = ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineFilter.connect(this.engineGain).connect(this.sfxBus!);
    this.engineOscA = ctx.createOscillator();
    this.engineOscA.type = "sawtooth";
    this.engineOscA.frequency.value = 56;
    this.engineOscB = ctx.createOscillator();
    this.engineOscB.type = "triangle";
    this.engineOscB.frequency.value = 84;
    const bGain = ctx.createGain();
    bGain.gain.value = 0.5;
    this.engineOscA.connect(this.engineFilter);
    this.engineOscB.connect(bGain).connect(this.engineFilter);
    this.engineOscA.start();
    this.engineOscB.start();

    this.rainGain.gain.setTargetAtTime(0.055 * this.rainLevel, ctx.currentTime, 1.5);
  }

  setEngineActive(active: boolean) {
    if (!this.ctx || !this.engineGain) return;
    this.engineGain.gain.setTargetAtTime(active ? 0.11 : 0.0, this.ctx.currentTime, 0.35);
  }

  setSpeed(ratio: number, boosting: boolean) {
    if (!this.ctx || !this.engineOscA || !this.engineOscB || !this.engineFilter) return;
    const t = this.ctx.currentTime;
    const base = 48 + ratio * 118 + (boosting ? 30 : 0);
    this.engineOscA.frequency.setTargetAtTime(base, t, 0.1);
    this.engineOscB.frequency.setTargetAtTime(base * 1.502, t, 0.1);
    this.engineFilter.frequency.setTargetAtTime(280 + ratio * 1250 + (boosting ? 700 : 0), t, 0.12);
  }

  setRain(level: number) {
    this.rainLevel = level;
    if (!this.ctx || !this.rainGain) return;
    this.rainGain.gain.setTargetAtTime(0.012 + level * 0.075, this.ctx.currentTime, 0.8);
  }

  thunder() {
    if (!this.ctx || !this.noiseBuffer || !this.thunderGain) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.55;
    const lp = ctx.createBiquadFilter();
    lp.type = "lowpass";
    lp.frequency.value = 260;
    lp.Q.value = 0.8;
    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.exponentialRampToValueAtTime(0.75, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.18, now + 1.1);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 3.4);
    src.connect(lp).connect(g).connect(this.thunderGain);
    src.start(now);
    src.stop(now + 3.6);
    // a little crack
    const crack = ctx.createBufferSource();
    crack.buffer = this.noiseBuffer;
    const cg = ctx.createGain();
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 1400;
    bp.Q.value = 0.6;
    cg.gain.setValueAtTime(0.2, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.3);
    crack.connect(bp).connect(cg).connect(this.thunderGain);
    crack.start(now);
    crack.stop(now + 0.35);
  }

  private startMusic() {
    if (!this.ctx || !this.musicBus || this.running) return;
    this.running = true;
    this.nextNoteTime = this.ctx.currentTime + 0.2;
    this.step = 0;
    this.musicTimer = window.setInterval(() => this.schedule(), 90);
  }

  private schedule() {
    const ctx = this.ctx;
    if (!ctx || !this.musicBus) return;
    const spb = 0.24; // ~125bpm 16ths
    while (this.nextNoteTime < ctx.currentTime + 0.35) {
      this.playStep(this.step, this.nextNoteTime);
      this.nextNoteTime += spb;
      this.step = (this.step + 1) % 64;
    }
  }

  private playStep(step: number, when: number) {
    const ctx = this.ctx!;
    const bus = this.musicBus!;
    const bar = Math.floor(step / 8) % 4;
    // A minor / F / C / G
    const roots = [55, 43.65, 65.4, 49];
    const chords = [
      [220, 261.63, 329.63],
      [174.61, 220, 261.63],
      [196, 261.63, 329.63],
      [196, 246.94, 293.66],
    ];
    // sub pulse
    if (step % 8 === 0) {
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      o.frequency.value = roots[bar];
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(0.5, when + 0.035);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.85);
      o.connect(g).connect(bus);
      o.start(when);
      o.stop(when + 0.9);
    }
    // pad every 8 steps
    if (step % 8 === 0) {
      for (const f of chords[bar]) {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        const lp = ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 1500;
        o.type = "sawtooth";
        o.frequency.value = f / 2;
        o.detune.value = (Math.random() - 0.5) * 14;
        g.gain.setValueAtTime(0.0001, when);
        g.gain.linearRampToValueAtTime(0.055, when + 0.5);
        g.gain.linearRampToValueAtTime(0.0001, when + 1.9);
        o.connect(lp).connect(g).connect(bus);
        o.start(when);
        o.stop(when + 2.0);
      }
    }
    // arp plucks
    const arpPattern = [0, 2, 1, 2, 0, 1, 2, 1];
    if (step % 2 === 0) {
      const notes = chords[bar];
      const f = notes[arpPattern[(step / 2) % 8] % notes.length] * 2;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      const lp = ctx.createBiquadFilter();
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(4200, when);
      lp.frequency.exponentialRampToValueAtTime(900, when + 0.22);
      o.type = "triangle";
      o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, when);
      g.gain.exponentialRampToValueAtTime(step % 8 === 0 ? 0.14 : 0.07, when + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
      o.connect(lp).connect(g).connect(bus);
      o.start(when);
      o.stop(when + 0.33);
    }
    // sparse hats via noise
    if (step % 4 === 2 && this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      src.playbackRate.value = 2.2;
      const hp = ctx.createBiquadFilter();
      hp.type = "highpass";
      hp.frequency.value = 7200;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.055, when);
      g.gain.exponentialRampToValueAtTime(0.0001, when + 0.05);
      src.connect(hp).connect(g).connect(bus);
      src.start(when);
      src.stop(when + 0.07);
    }
  }

  private beep(freq: number, when: number, dur: number, type: OscillatorType, vol: number, slideTo?: number) {
    const ctx = this.ctx;
    if (!ctx || !this.sfxBus) return;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, when);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, when + dur);
    g.gain.setValueAtTime(0.0001, when);
    g.gain.exponentialRampToValueAtTime(vol, when + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, when + dur);
    o.connect(g).connect(this.sfxBus);
    o.start(when);
    o.stop(when + dur + 0.02);
  }

  pickup(chain = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const f = 660 + Math.min(chain, 8) * 42;
    this.beep(f, t, 0.12, "sine", 0.22);
    this.beep(f * 1.5, t + 0.07, 0.18, "sine", 0.16);
    this.beep(f * 2, t + 0.13, 0.22, "triangle", 0.09);
  }

  gate() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [392, 523.25, 659.25, 783.99].forEach((f, i) => {
      this.beep(f, t + i * 0.065, 0.5, "triangle", 0.16);
      this.beep(f * 2, t + i * 0.065, 0.3, "sine", 0.05);
    });
  }

  boost() {
    if (!this.ctx || !this.noiseBuffer || !this.sfxBus) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 1.6;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(400, ctx.currentTime);
    bp.frequency.exponentialRampToValueAtTime(3200, ctx.currentTime + 0.5);
    bp.Q.value = 1.2;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.16, ctx.currentTime + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.start();
    src.stop(ctx.currentTime + 0.75);
  }

  crash() {
    if (!this.ctx || !this.noiseBuffer || !this.sfxBus) return;
    const ctx = this.ctx;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.playbackRate.value = 0.5;
    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.value = 500;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.55, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    src.connect(bp).connect(g).connect(this.sfxBus);
    src.start(t);
    src.stop(t + 0.55);
    this.beep(90, t, 0.34, "sine", 0.5, 38);
    this.beep(300, t + 0.02, 0.16, "square", 0.12, 120);
  }

  nearMiss() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.beep(1400, t, 0.08, "sine", 0.07);
    this.beep(2100, t + 0.06, 0.14, "sine", 0.045);
  }

  click() {
    if (!this.ctx) return;
    this.beep(880, this.ctx.currentTime, 0.05, "triangle", 0.1);
  }

  confirm() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.beep(523, t, 0.1, "triangle", 0.14);
    this.beep(784, t + 0.08, 0.2, "triangle", 0.14);
  }

  gameOver() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    [440, 349, 293, 220].forEach((f, i) => {
      this.beep(f, t + i * 0.16, 0.7, "sawtooth", 0.1);
      this.beep(f / 2, t + i * 0.16, 0.8, "sine", 0.16);
    });
  }

  horn() {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.beep(415, t, 0.22, "square", 0.11);
    this.beep(523, t, 0.22, "square", 0.09);
    this.beep(415, t + 0.28, 0.3, "square", 0.11);
    this.beep(523, t + 0.28, 0.3, "square", 0.09);
  }

  setVolumes(master: number, music: number, sfx: number) {
    this.volumes = { master, music, sfx };
    if (!this.ctx || !this.master || !this.musicBus || !this.sfxBus) return;
    this.master.gain.setTargetAtTime(this.muted ? 0 : master, this.ctx.currentTime, 0.1);
    this.musicBus.gain.setTargetAtTime(music * 0.5, this.ctx.currentTime, 0.1);
    this.sfxBus.gain.setTargetAtTime(sfx, this.ctx.currentTime, 0.1);
  }

  setMuted(m: boolean) {
    this.muted = m;
    this.setVolumes(this.volumes.master, this.volumes.music, this.volumes.sfx);
  }

  stop() {
    if (this.musicTimer) window.clearInterval(this.musicTimer);
    this.musicTimer = null;
    this.running = false;
    if (this.ctx) void this.ctx.close().catch(() => undefined);
    this.ctx = null;
  }
}
