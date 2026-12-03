class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private warmBus: BiquadFilterNode | null = null;
  private reverbSend: DelayNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;

  private titleBootPlayed = false;

  public muted = false;
  public masterVolume = 0.78;
  public sfxEnabled = true;
  public musicEnabled = true;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        const ctx = new AudioCtx();
        this.ctx = ctx;

        const master = ctx.createGain();
        master.gain.value = this.masterVolume;

        const comp = ctx.createDynamicsCompressor();
        comp.threshold.value = -14;
        comp.ratio.value = 3.2;

        // Clear 90s-2001 console presence filter (warm lows, bright melodic highs)
        const warm = ctx.createBiquadFilter();
        warm.type = 'lowpass';
        warm.frequency.value = 7800;
        warm.Q.value = 0.65;

        // Lush 16-bit/32-bit console hall echo
        const delay = ctx.createDelay(0.5);
        delay.delayTime.value = 0.17;
        const delayFb = ctx.createGain();
        delayFb.gain.value = 0.25;
        const delayTone = ctx.createBiquadFilter();
        delayTone.type = 'lowpass';
        delayTone.frequency.value = 2600;
        const delayWet = ctx.createGain();
        delayWet.gain.value = 0.26;

        delay.connect(delayTone);
        delayTone.connect(delayFb);
        delayFb.connect(delay);
        delayTone.connect(delayWet);
        delayWet.connect(master);

        warm.connect(comp);
        comp.connect(master);
        master.connect(ctx.destination);

        this.masterGain = master;
        this.warmBus = warm;
        this.reverbSend = delay;

        // Pre-generate 1 second of textured noise for retro percussion, wood, and breath
        const len = ctx.sampleRate;
        const buf = ctx.createBuffer(1, len, ctx.sampleRate);
        const data = buf.getChannelData(0);
        let last = 0;
        for (let i = 0; i < len; i++) {
          const white = Math.random() * 2 - 1;
          last = (last + 0.08 * white) / 1.08;
          data[i] = white * 0.5 + last * 1.3;
        }
        this.noiseBuffer = buf;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.03
      );
    }
    return this.ctx;
  }

  private getOut(): { ctx: AudioContext; bus: AudioNode; reverb: AudioNode } | null {
    if (!this.sfxEnabled || this.muted) return null;
    const ctx = this.ensureContext();
    if (!ctx || !this.warmBus || !this.reverbSend) return null;
    return { ctx, bus: this.warmBus, reverb: this.reverbSend };
  }

  public unlock(playBootIfFirst = false) {
    const firstInit = !this.titleBootPlayed;
    this.ensureContext();
    if (playBootIfFirst && firstInit && !this.muted && this.sfxEnabled) {
      this.titleBootPlayed = true;
      this.playTitleBoot();
    }
    this.syncMusicLoop();
  }

  public configure(opts: {
    muted?: boolean;
    masterVolume?: number;
    sfxEnabled?: boolean;
    musicEnabled?: boolean;
  }) {
    if (opts.muted !== undefined) this.muted = opts.muted;
    if (opts.masterVolume !== undefined) this.masterVolume = opts.masterVolume;
    if (opts.sfxEnabled !== undefined) this.sfxEnabled = opts.sfxEnabled;
    if (opts.musicEnabled !== undefined) this.musicEnabled = opts.musicEnabled;

    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(
        this.muted ? 0 : this.masterVolume,
        this.ctx.currentTime,
        0.03
      );
    }
    this.syncMusicLoop();
  }

  public setMuted(muted: boolean) {
    this.configure({ muted });
  }

  public stopMusic() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  // 1990-2001 Console Marimba / Kalimba-Synth Voice (Crash / Spyro / Mario 64 era)
  private playRetroLeadNote(ctx: AudioContext, freq: number, duration = 0.34, vol = 0.085) {
    if (!this.warmBus || !this.reverbSend) return;
    const now = ctx.currentTime;

    const carrier = ctx.createOscillator();
    const harmonic = ctx.createOscillator();
    const harmGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const noteGain = ctx.createGain();

    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(freq, now);

    // Subtle 2x / 3x wooden chime attack like SNES/PS1 sample instruments
    harmonic.type = 'sine';
    harmonic.frequency.setValueAtTime(freq * 2, now);
    harmGain.gain.setValueAtTime(0.32, now);
    harmGain.gain.exponentialRampToValueAtTime(0.015, now + 0.14);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(Math.min(5200, freq * 5), now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(900, freq * 2), now + duration);

    noteGain.gain.setValueAtTime(0.0008, now);
    noteGain.gain.linearRampToValueAtTime(vol, now + 0.012);
    noteGain.gain.exponentialRampToValueAtTime(0.0008, now + duration);

    carrier.connect(filter);
    harmonic.connect(harmGain);
    harmGain.connect(filter);
    filter.connect(noteGain);

    noteGain.connect(this.warmBus);
    noteGain.connect(this.reverbSend);

    carrier.start(now);
    harmonic.start(now);
    carrier.stop(now + duration + 0.02);
    harmonic.stop(now + duration + 0.02);
  }

  // Punchy 90s Console Synth Bass
  private playRetroBassNote(ctx: AudioContext, freq: number, duration = 0.24) {
    if (!this.warmBus) return;
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'sawtooth';
    osc2.frequency.setValueAtTime(freq, now);

    filter.type = 'lowpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(freq * 4.5, now);
    filter.frequency.exponentialRampToValueAtTime(freq * 1.4, now + duration);

    const g2 = ctx.createGain();
    g2.gain.value = 0.38;

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.11, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(gain);
    gain.connect(this.warmBus);

    osc1.start(now);
    osc2.start(now);
    osc1.stop(now + duration + 0.02);
    osc2.stop(now + duration + 0.02);
  }

  // Soft 16-bit Percussion Tick / Shaker for bouncy adventure groove
  private playRetroPerc(ctx: AudioContext, accent: boolean) {
    if (!this.warmBus || !this.noiseBuffer) return;
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const bp = ctx.createBiquadFilter();
    bp.type = accent ? 'bandpass' : 'highpass';
    bp.frequency.value = accent ? 1750 : 4200;
    bp.Q.value = 1.6;
    const g = ctx.createGain();
    g.gain.setValueAtTime(accent ? 0.045 : 0.02, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + (accent ? 0.065 : 0.035));
    n.connect(bp);
    bp.connect(g);
    g.connect(this.warmBus);
    n.start(now);
    n.stop(now + 0.07);
  }

  // Warm 90s Console Brass-Synth Voice (for intro fanfares & victories)
  private playRetroBrassNote(ctx: AudioContext, freq: number, startOffset: number, duration: number, vol = 0.12) {
    if (!this.warmBus || !this.reverbSend) return;
    const t = ctx.currentTime + startOffset;

    const oscA = ctx.createOscillator();
    const oscB = ctx.createOscillator();
    const sub = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    oscA.type = 'sawtooth';
    oscB.type = 'sawtooth';
    sub.type = 'triangle';

    oscA.frequency.setValueAtTime(freq, t);
    oscA.detune.value = -9;
    oscB.frequency.setValueAtTime(freq, t);
    oscB.detune.value = 9;
    sub.frequency.setValueAtTime(freq * 0.5, t);

    const subGain = ctx.createGain();
    subGain.gain.value = 0.55;

    filter.type = 'lowpass';
    filter.Q.value = 2.2;
    filter.frequency.setValueAtTime(freq * 1.8, t);
    filter.frequency.exponentialRampToValueAtTime(Math.min(5400, freq * 5.2), t + 0.06);
    filter.frequency.exponentialRampToValueAtTime(freq * 2.4, t + duration);

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(vol, t + 0.025);
    gain.gain.setValueAtTime(vol * 0.85, t + duration * 0.65);
    gain.gain.exponentialRampToValueAtTime(0.0008, t + duration);

    oscA.connect(filter);
    oscB.connect(filter);
    sub.connect(subGain);
    subGain.connect(filter);
    filter.connect(gain);

    gain.connect(this.warmBus);
    gain.connect(this.reverbSend);

    oscA.start(t);
    oscB.start(t);
    sub.start(t);
    oscA.stop(t + duration + 0.03);
    oscB.stop(t + duration + 0.03);
    sub.stop(t + duration + 0.03);
  }

  private syncMusicLoop() {
    if (this.muted || !this.musicEnabled) {
      this.stopMusic();
      return;
    }
    if (this.musicTimer !== null || typeof window === 'undefined') return;

    // Bouncy, nostalgic 1990-2001 Platformer Adventure Groove (32 steps, ~120 BPM)
    const melody = [
      523.25, 0, 659.25, 783.99,
      659.25, 783.99, 880.0, 0,
      783.99, 0, 659.25, 587.33,
      523.25, 587.33, 659.25, 0,

      698.46, 0, 880.0, 1046.5,
      880.0, 0, 783.99, 659.25,
      587.33, 659.25, 783.99, 659.25,
      523.25, 0, 392.0, 0,
    ];
    const bass = [
      130.81, 0, 196.0, 0,
      130.81, 0, 196.0, 220.0,
      164.81, 0, 196.0, 0,
      130.81, 0, 146.83, 164.81,

      174.61, 0, 220.0, 0,
      146.83, 0, 196.0, 0,
      196.0, 0, 146.83, 164.81,
      130.81, 130.81, 98.0, 0,
    ];
    const harmony = [
      0, 392.0, 0, 523.25,
      0, 392.0, 0, 440.0,
      0, 392.0, 0, 440.0,
      0, 329.63, 0, 392.0,

      0, 440.0, 0, 523.25,
      0, 392.0, 0, 493.88,
      0, 392.0, 0, 493.88,
      0, 329.63, 0, 261.63,
    ];

    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled) return;
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.musicStep % melody.length;
      this.musicStep++;

      const note = melody[idx];
      const bassNote = bass[idx];
      const harmNote = harmony[idx];

      if (note > 0) {
        this.playRetroLeadNote(ctx, note, 0.38, 0.085);
      }
      if (bassNote > 0) {
        this.playRetroBassNote(ctx, bassNote, 0.25);
      }
      if (harmNote > 0) {
        this.playRetroLeadNote(ctx, harmNote, 0.26, 0.036);
      }
      if (idx % 2 === 0) {
        this.playRetroPerc(ctx, idx % 4 === 2);
      }
    }, 245);
  }

  // Classic 90s-2001 Console Title Screen Boot Chime (PS1 / Dreamcast / SNES crystal shimmer)
  public playTitleBoot() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx } = audio;
    const chord = [392.0, 493.88, 587.33, 783.99, 987.77];
    chord.forEach((freq, i) => {
      this.playRetroLeadNote(ctx, freq, 0.85, 0.085);
      if (i < 4) {
        this.playRetroBrassNote(ctx, freq * 0.5, i * 0.055, 0.65, 0.055);
      }
    });
  }

  // Sonorous 1990-2001 Adventure Start Fanfare ("¡Comenzar Aventura!")
  public playStartFanfare() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx } = audio;
    // Classic uplifting brass + marimba arpeggio fanfare
    const steps: [number, number, number][] = [
      [523.25, 0.0, 0.14],
      [659.25, 0.1, 0.14],
      [783.99, 0.2, 0.16],
      [1046.5, 0.32, 0.58],
    ];
    for (const [freq, offset, dur] of steps) {
      this.playRetroBrassNote(ctx, freq, offset, dur, 0.115);
      window.setTimeout(() => {
        if (this.ctx === ctx) this.playRetroLeadNote(ctx, freq, dur + 0.15, 0.095);
      }, offset * 1000);
    }
    this.playRetroBrassNote(ctx, 523.25, 0.32, 0.58, 0.075);
    this.playRetroBassNote(ctx, 130.81, 0.35);
    // Classic 80s arcade Boing! punctuation
    window.setTimeout(() => this.playBoing(true), 420);
  }

  // Iconic 1980s Arcade/Console "BOING!" (elastic spring sweep + 80s pulse warmth + wobble)
  public playBoing(energetic = true) {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;
    const dur = energetic ? 0.34 : 0.28;

    const oscSquare = ctx.createOscillator();
    const oscTri = ctx.createOscillator();
    oscSquare.type = 'square';
    oscTri.type = 'triangle';

    const fStart = energetic ? 200 : 175;
    const fPeak = energetic ? 680 : 540;
    const fEnd = energetic ? 790 : 620;

    oscSquare.frequency.setValueAtTime(fStart, now);
    oscSquare.frequency.exponentialRampToValueAtTime(fPeak, now + 0.08);
    oscSquare.frequency.exponentialRampToValueAtTime(fEnd, now + dur);

    oscTri.frequency.setValueAtTime(fStart * 0.5, now);
    oscTri.frequency.exponentialRampToValueAtTime(fPeak * 0.5, now + 0.08);
    oscTri.frequency.exponentialRampToValueAtTime(fEnd * 0.5, now + dur);

    // Classic 1980s spring wobble vibrato ("bo-o-o-ing!")
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    lfo.frequency.value = 26;
    lfoGain.gain.setValueAtTime(48, now);
    lfoGain.gain.exponentialRampToValueAtTime(6, now + dur);
    lfo.connect(lfoGain);
    lfoGain.connect(oscSquare.frequency);
    lfoGain.connect(oscTri.frequency);

    const sqGain = ctx.createGain();
    sqGain.gain.value = 0.28;
    const triGain = ctx.createGain();
    triGain.gain.value = 0.72;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 3.2;
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(3800, now + 0.08);
    filter.frequency.exponentialRampToValueAtTime(1900, now + dur);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, now);
    env.gain.linearRampToValueAtTime(0.24, now + 0.015);
    env.gain.setValueAtTime(0.2, now + 0.12);
    env.gain.exponentialRampToValueAtTime(0.0008, now + dur);

    oscSquare.connect(sqGain);
    oscTri.connect(triGain);
    sqGain.connect(filter);
    triGain.connect(filter);
    filter.connect(env);
    env.connect(bus);
    env.connect(reverb);

    oscSquare.start(now);
    oscTri.start(now);
    lfo.start(now);
    oscSquare.stop(now + dur + 0.03);
    oscTri.stop(now + dur + 0.03);
    lfo.stop(now + dur + 0.03);
  }

  // Soft wooden tap for UI buttons
  public playUiClick() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus } = audio;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.045);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.09, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.07);
    osc.connect(gain);
    gain.connect(bus);
    osc.start(now);
    osc.stop(now + 0.08);
  }

  // Classic 1980s Arcade / NES Platformer Jump + Double-Jump Boing
  public playJump(doubleJump = false) {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;

    const sq = ctx.createOscillator();
    const tri = ctx.createOscillator();
    const sqGain = ctx.createGain();
    const triGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();

    sq.type = 'square';
    tri.type = 'triangle';

    const f0 = doubleJump ? 340 : 230;
    const f1 = doubleJump ? 820 : 590;
    sq.frequency.setValueAtTime(f0, now);
    sq.frequency.exponentialRampToValueAtTime(f1, now + 0.14);

    tri.frequency.setValueAtTime(f0, now);
    tri.frequency.exponentialRampToValueAtTime(f1, now + 0.14);

    sqGain.gain.value = 0.25;
    triGain.gain.value = 0.75;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.17);

    sq.connect(sqGain);
    tri.connect(triGain);
    sqGain.connect(filter);
    triGain.connect(filter);
    filter.connect(gain);
    gain.connect(bus);
    gain.connect(reverb);

    sq.start(now);
    tri.start(now);
    sq.stop(now + 0.18);
    tri.stop(now + 0.18);

    if (doubleJump) {
      // Classic 80s spring Boing! on double jump
      window.setTimeout(() => this.playBoing(true), 28);
    }
  }

  // Soft padded paw landing thump
  public playLand() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus } = audio;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 340;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.075);
      src.connect(lp);
      lp.connect(g);
      g.connect(bus);
      src.start(now);
      src.stop(now + 0.085);
    }
  }

  // Elastic spring bounce with gentle vibrato
  public playBounce() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoGain = ctx.createGain();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(660, now + 0.22);

    lfo.frequency.value = 18;
    lfoGain.gain.value = 28;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.26);

    osc.connect(gain);
    gain.connect(bus);
    gain.connect(reverb);

    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.28);
    lfo.stop(now + 0.28);
  }

  // Natural airy wind-swirl spin (filtered noise + soft warm whistle, never harsh)
  public playSpin() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;

    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.Q.value = 2.2;
      bp.frequency.setValueAtTime(380, now);
      bp.frequency.exponentialRampToValueAtTime(1250, now + 0.11);
      bp.frequency.exponentialRampToValueAtTime(420, now + 0.26);

      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.19, now + 0.06);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.27);

      n.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      ng.connect(reverb);
      n.start(now);
      n.stop(now + 0.28);
    }

    const chime = ctx.createOscillator();
    const cg = ctx.createGain();
    chime.type = 'sine';
    chime.frequency.setValueAtTime(520, now + 0.03);
    chime.frequency.exponentialRampToValueAtTime(780, now + 0.16);
    cg.gain.setValueAtTime(0.001, now + 0.03);
    cg.gain.linearRampToValueAtTime(0.06, now + 0.06);
    cg.gain.exponentialRampToValueAtTime(0.0008, now + 0.22);
    chime.connect(cg);
    cg.connect(bus);
    chime.start(now + 0.03);
    chime.stop(now + 0.23);
  }

  // Warm celesta star sparkle
  public playStar(combo = 0) {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;
    const base = 659.25 * Math.pow(1.059, Math.min(combo, 7));

    [base, base * 1.25].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.05;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.11, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain);
      gain.connect(bus);
      gain.connect(reverb);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Authentic wooden crate knock & crunch
  public playCrateBreak() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus } = audio;
    const now = ctx.currentTime;

    // Resonant wooden knock
    const wood = ctx.createOscillator();
    const wg = ctx.createGain();
    wood.type = 'sine';
    wood.frequency.setValueAtTime(290, now);
    wood.frequency.exponentialRampToValueAtTime(115, now + 0.09);
    wg.gain.setValueAtTime(0.16, now);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    wood.connect(wg);
    wg.connect(bus);
    wood.start(now);
    wood.stop(now + 0.11);

    // Crisp wood splinter noise
    if (this.noiseBuffer) {
      const n = ctx.createBufferSource();
      n.buffer = this.noiseBuffer;
      const bp = ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = 1100;
      bp.Q.value = 1.4;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(0.18, now);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
      n.connect(bp);
      bp.connect(ng);
      ng.connect(bus);
      n.start(now);
      n.stop(now + 0.12);
    }
  }

  // Warm crystal shield deflection resonance
  public playDeflect() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus, reverb } = audio;
    const now = ctx.currentTime;
    [523.25, 783.99, 1046.5].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const t = now + i * 0.04;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.1, t + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0008, t + 0.28);
      osc.connect(gain);
      gain.connect(bus);
      gain.connect(reverb);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  // Joyful Cart Unlock turbo fanfare + 80s spring Boing!
  public playCartUnlock() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx } = audio;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.playRetroBrassNote(ctx, freq, i * 0.08, 0.34, 0.09);
      window.setTimeout(() => {
        if (this.ctx === ctx) this.playRetroLeadNote(ctx, freq, 0.6, 0.09);
      }, i * 80);
    });
    window.setTimeout(() => this.playBoing(true), 260);
  }

  // Classic 1980s descending arcade bonk when bumped
  public playHit() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx, bus } = audio;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(340, now);
    osc.frequency.exponentialRampToValueAtTime(95, now + 0.28);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.Q.value = 2.4;
    filter.frequency.setValueAtTime(1500, now);
    filter.frequency.exponentialRampToValueAtTime(420, now + 0.28);

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);

    osc.connect(filter);
    filter.connect(g);
    g.connect(bus);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  // Triumphant stage clear fanfare + 80s power Boing!
  public playVictory() {
    const audio = this.getOut();
    if (!audio) return;
    const { ctx } = audio;
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      const dur = i === notes.length - 1 ? 0.75 : 0.25;
      this.playRetroBrassNote(ctx, freq, i * 0.1, dur, 0.105);
      window.setTimeout(() => {
        if (this.ctx === ctx) this.playRetroLeadNote(ctx, freq, dur + 0.2, 0.095);
      }, i * 100);
    });
    window.setTimeout(() => this.playBoing(true), 420);
  }
}

export const soundEngine = new SoundEngine();
