import { AnomalyType, ArtifactId, FactionId, GameSettings, RadioMode, WeaponId } from './types';

export class AudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private radioGain: GainNode | null = null;
  private rainSource: AudioBufferSourceNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private rainGain: GainNode | null = null;
  private sirenOsc: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenLfo: OscillatorNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted = false;
  private unlocked = false;
  private settings: GameSettings['audio'] = {
    masterVolume: 70,
    sfxVolume: 80,
    ambientVolume: 65,
    radioVolume: 50,
  };
  private geigerTimer = 0;
  private detectorTimer = 0;
  private guitarTimer = 0;
  private guitarChordIdx = 0;
  private heartbeatTimer = 0;
  private anomalyHumOsc: OscillatorNode | null = null;
  private anomalyHumGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private droneGain: GainNode | null = null;
  private radioStaticSource: AudioBufferSourceNode | null = null;
  private radioStaticFilter: BiquadFilterNode | null = null;
  private radioStaticGain: GainNode | null = null;
  private radioNoteTimer = 0;
  private radioNoteStep = 0;
  private radioTrackIdx = 0;
  private radioEerieTimer = 2.5;
  private radioActive = false;
  private radioMode: RadioMode = 'mix';

  public unlock(): void {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();
      this.radioGain = this.ctx.createGain();

      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.radioGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createNoiseBuffer(2.0);
      this.startRainLoop();
      this.applyVolumes();
      this.unlocked = true;
    } catch {
      // Ignore audio init errors in restricted headless environments
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(m: boolean): void {
    this.muted = m;
    this.applyVolumes();
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    this.applyVolumes();
    return this.muted;
  }

  public updateSettings(audio: GameSettings['audio']): void {
    this.settings = { ...audio };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.masterGain || !this.sfxGain || !this.ambientGain || !this.radioGain) return;
    const now = this.ctx.currentTime;
    const m = this.muted ? 0 : this.settings.masterVolume / 100;
    this.masterGain.gain.setTargetAtTime(m, now, 0.04);
    this.sfxGain.gain.setTargetAtTime(this.settings.sfxVolume / 100, now, 0.04);
    this.ambientGain.gain.setTargetAtTime(this.settings.ambientVolume / 100, now, 0.04);
    this.radioGain.gain.setTargetAtTime(this.settings.radioVolume / 100, now, 0.04);
  }

  private createNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < len; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.95 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.18) * 1.4;
    }
    return buf;
  }

  private startRainLoop(): void {
    if (!this.ctx || !this.noiseBuffer || !this.ambientGain) return;
    this.rainSource = this.ctx.createBufferSource();
    this.rainSource.buffer = this.noiseBuffer;
    this.rainSource.loop = true;

    this.rainFilter = this.ctx.createBiquadFilter();
    this.rainFilter.type = 'lowpass';
    this.rainFilter.frequency.value = 1800;

    this.rainGain = this.ctx.createGain();
    this.rainGain.gain.value = 0.0;

    this.rainSource.connect(this.rainFilter);
    this.rainFilter.connect(this.rainGain);
    this.rainGain.connect(this.ambientGain);
    this.rainSource.start();
  }

  public updateAmbience(params: {
    dt: number;
    raining: boolean;
    inShelter: boolean;
    radiation: number;
    hp: number;
    detectorActive: boolean;
    detectorHz: number;
    nearCampfire: boolean;
    emissionWarning: boolean;
    emissionActive: boolean;
    radioOn?: boolean;
    radioMode?: RadioMode;
    anomalyIntensity?: number;
  }): void {
    if (!this.ctx || !this.unlocked || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Rain volume and indoor muffling (low-pass drops strongly when inside shelter)
    if (this.rainGain && this.rainFilter) {
      const targetRain = params.raining ? (params.inShelter ? 0.032 : 0.14) : 0.012;
      const targetCutoff = params.inShelter ? 320 : params.raining ? 2200 : 650;
      this.rainGain.gain.setTargetAtTime(targetRain, now, 0.2);
      this.rainFilter.frequency.setTargetAtTime(targetCutoff, now, 0.2);
    }

    // Low HP muffled heartbeat
    if (params.hp > 0 && params.hp < 35) {
      this.heartbeatTimer -= params.dt;
      if (this.heartbeatTimer <= 0) {
        const urgency = 1 - params.hp / 35;
        this.playHeartbeat(0.16 + urgency * 0.22);
        this.heartbeatTimer = Math.max(0.45, 0.95 - urgency * 0.45);
      }
    }

    // Emission siren
    if (params.emissionWarning || params.emissionActive) {
      this.ensureSiren(params.emissionActive ? 0.14 : 0.09);
    } else {
      this.stopSiren();
    }

    // Geiger counter clicks scaled by radiation
    if (params.radiation > 4) {
      this.geigerTimer -= params.dt;
      if (this.geigerTimer <= 0) {
        this.playGeigerClick();
        const rate = Math.max(0.055, 0.65 - (params.radiation / 100) * 0.58);
        this.geigerTimer = rate * (0.45 + Math.random() * 1.1);
      }
    }

    // Artifact detector sine beep (1..8 Hz)
    if (params.detectorActive && params.detectorHz > 0) {
      this.detectorTimer -= params.dt;
      if (this.detectorTimer <= 0) {
        const pitch = 1100 + Math.min(1, params.detectorHz / 8) * 300;
        this.playDetectorBeep(pitch);
        this.detectorTimer = 1 / params.detectorHz;
      }
    }

    // Campfire ambient acoustic guitar chords (skip duplicate melody when personal radio guitar plays)
    const radioPlayingGuitar = Boolean(params.radioOn && (params.radioMode === 'mix' || params.radioMode === 'guitar'));
    if (params.nearCampfire && !radioPlayingGuitar) {
      this.guitarTimer -= params.dt;
      if (this.guitarTimer <= 0) {
        this.playGuitarChord();
        this.guitarTimer = 2.6 + Math.random() * 1.8;
      }
    }

    // Personal stalker radio playback (acoustic guitar tunes + eerie anomaly static)
    this.updateRadio({
      dt: params.dt,
      on: Boolean(params.radioOn),
      mode: params.radioMode ?? 'mix',
      anomalyIntensity: params.anomalyIntensity ?? 0,
      emissionActive: params.emissionWarning || params.emissionActive,
    });
  }

  public getRadioTrackName(mode: RadioMode): string {
    if (mode === 'static') return 'Хвиля 148.6 · Перешкоди';
    const names = [
      '«Нічне багаття» (Am)',
      '«Дорога на Янтар» (Dm)',
      '«Кордон у дощі» (Em)',
    ];
    return names[this.radioTrackIdx % names.length];
  }

  public setRadioEnabled(on: boolean, mode: RadioMode): void {
    this.radioActive = on;
    this.radioMode = mode;
    if (!on && this.radioStaticGain && this.ctx) {
      this.radioStaticGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.08);
    }
    if (on) {
      this.radioNoteTimer = 0.08;
      this.radioEerieTimer = 1.4;
      this.playRadioStaticBurst();
    }
  }

  private ensureRadioStaticLoop(): void {
    if (this.radioStaticSource || !this.ctx || !this.noiseBuffer || !this.radioGain) return;
    this.radioStaticSource = this.ctx.createBufferSource();
    this.radioStaticSource.buffer = this.noiseBuffer;
    this.radioStaticSource.loop = true;

    this.radioStaticFilter = this.ctx.createBiquadFilter();
    this.radioStaticFilter.type = 'bandpass';
    this.radioStaticFilter.frequency.value = 1850;
    this.radioStaticFilter.Q.value = 1.8;

    this.radioStaticGain = this.ctx.createGain();
    this.radioStaticGain.gain.value = 0;

    this.radioStaticSource.connect(this.radioStaticFilter);
    this.radioStaticFilter.connect(this.radioStaticGain);
    this.radioStaticGain.connect(this.radioGain);
    this.radioStaticSource.start();
  }

  private updateRadio(params: {
    dt: number;
    on: boolean;
    mode: RadioMode;
    anomalyIntensity: number;
    emissionActive: boolean;
  }): void {
    if (!this.ctx || !this.radioGain || this.muted || this.ctx.state !== 'running') return;
    this.radioActive = params.on;
    this.radioMode = params.mode;

    if (!params.on) {
      if (this.radioStaticGain) {
        this.radioStaticGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.1);
      }
      return;
    }

    this.ensureRadioStaticLoop();
    const now = this.ctx.currentTime;
    const interference = Math.min(1, params.anomalyIntensity * 0.8 + (params.emissionActive ? 0.65 : 0));

    // Continuous vinyl/shortwave static hiss bed
    if (this.radioStaticGain && this.radioStaticFilter) {
      const baseStatic =
        params.mode === 'static' ? 0.085 : params.mode === 'mix' ? 0.032 : 0.008;
      const flicker = 0.78 + 0.22 * Math.sin(now * 7.3) * Math.cos(now * 2.9);
      this.radioStaticGain.gain.setTargetAtTime(
        (baseStatic + interference * 0.07) * flicker,
        now,
        0.08
      );
      this.radioStaticFilter.frequency.setTargetAtTime(
        1350 + interference * 1100 + Math.sin(now * 1.4) * 380,
        now,
        0.12
      );
    }

    // Fingerpicked acoustic guitar melodies
    if (params.mode === 'guitar' || params.mode === 'mix') {
      this.radioNoteTimer -= params.dt;
      if (this.radioNoteTimer <= 0) {
        this.playRadioGuitarNote();
        this.radioNoteTimer = 0.42 + (this.radioNoteStep % 4 === 0 ? 0.14 : 0);
      }
    }

    // Eerie anomaly carrier whistles & distant number-station pulses
    if (params.mode === 'static' || params.mode === 'mix' || interference > 0.25) {
      this.radioEerieTimer -= params.dt;
      if (this.radioEerieTimer <= 0) {
        this.playEerieRadioSweep(interference);
        this.radioEerieTimer =
          params.mode === 'static'
            ? 1.5 + Math.random() * 2.1
            : 3.4 + Math.random() * 3.8 - interference * 1.8;
      }
    }
  }

  private playRadioGuitarNote(): void {
    if (!this.ctx || !this.radioGain || this.muted) return;
    // Three melancholic minor fingerpicking patterns (frequencies in Hz)
    const tracks: number[][][] = [
      // Track 0: «Нічне багаття» (Em - Cmaj7 - Am - B7)
      [
        [164.81, 246.94, 329.63, 293.66],
        [130.81, 196.0, 246.94, 329.63],
        [110.0, 164.81, 220.0, 261.63],
        [123.47, 185.0, 246.94, 311.13],
      ],
      // Track 1: «Дорога на Янтар» (Dm - Bbmaj7 - Gm - A7)
      [
        [146.83, 220.0, 261.63, 349.23],
        [116.54, 174.61, 220.0, 293.66],
        [98.0, 196.0, 233.08, 293.66],
        [110.0, 164.81, 220.0, 277.18],
      ],
      // Track 2: «Кордон у дощі» (Am - F - C - G)
      [
        [110.0, 164.81, 261.63, 246.94],
        [87.31, 174.61, 220.0, 261.63],
        [130.81, 196.0, 261.63, 329.63],
        [98.0, 146.83, 246.94, 293.66],
      ],
    ];

    const pattern = tracks[this.radioTrackIdx % tracks.length];
    const barIdx = Math.floor(this.radioNoteStep / 4) % pattern.length;
    const noteIdx = this.radioNoteStep % 4;
    const freq = pattern[barIdx][noteIdx];

    this.radioNoteStep++;
    if (this.radioNoteStep >= 32) {
      this.radioNoteStep = 0;
      this.radioTrackIdx = (this.radioTrackIdx + 1) % tracks.length;
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const harm = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();

    // Plucked acoustic body blend (warm triangle + subtle 2nd harmonic sine)
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, now);
    harm.type = 'sine';
    harm.frequency.setValueAtTime(freq * 2, now);

    const hGain = this.ctx.createGain();
    hGain.gain.setValueAtTime(noteIdx === 0 ? 0.35 : 0.2, now);

    f.type = 'bandpass';
    f.frequency.setValueAtTime(noteIdx === 0 ? 780 : 1220, now);
    f.Q.value = 0.7;

    const dur = noteIdx === 0 ? 1.55 : 0.95;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(noteIdx === 0 ? 0.12 : 0.085, now + 0.014);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(f);
    harm.connect(hGain);
    hGain.connect(f);
    f.connect(g);
    g.connect(this.radioGain);

    osc.start(now);
    harm.start(now);
    osc.stop(now + dur + 0.04);
    harm.stop(now + dur + 0.04);
  }

  private playEerieRadioSweep(intensity: number): void {
    if (!this.ctx || !this.radioGain || this.muted) return;
    const now = this.ctx.currentTime;
    const roll = Math.random();
    if (roll < 0.55) {
      // Shortwave anomaly carrier sweep
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const f0 = 480 + Math.random() * 900;
      const f1 = f0 + (Math.random() - 0.5) * (420 + intensity * 520);
      osc.frequency.setValueAtTime(f0, now);
      osc.frequency.exponentialRampToValueAtTime(Math.max(120, f1), now + 0.65);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.024 + intensity * 0.028, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      osc.connect(g);
      g.connect(this.radioGain);
      osc.start(now);
      osc.stop(now + 0.76);
    } else {
      // Distant radio static burst crackle
      this.playRadioStaticBurst();
    }
  }

  public playHeartbeat(vol: number): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.17].forEach((delay, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(idx === 0 ? 64 : 52, now + delay);
      osc.frequency.exponentialRampToValueAtTime(28, now + delay + 0.14);
      g.gain.setValueAtTime(0.001, now + delay);
      g.gain.linearRampToValueAtTime(idx === 0 ? vol : vol * 0.72, now + delay + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + delay + 0.16);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + delay);
      osc.stop(now + delay + 0.18);
    });
  }

  public playCasingClink(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(3400 + Math.random() * 750, now);
    osc.frequency.exponentialRampToValueAtTime(2200, now + 0.045);
    g.gain.setValueAtTime(0.026, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.05);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.055);
  }

  private ensureSiren(targetGain: number): void {
    if (!this.ctx || !this.ambientGain) return;
    if (!this.sirenOsc) {
      this.sirenOsc = this.ctx.createOscillator();
      this.sirenOsc.type = 'sawtooth';
      this.sirenOsc.frequency.value = 330;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 780;

      this.sirenLfo = this.ctx.createOscillator();
      this.sirenLfo.type = 'sine';
      this.sirenLfo.frequency.value = 0.28;

      const lfoGain = this.ctx.createGain();
      lfoGain.gain.value = 110;

      this.sirenGain = this.ctx.createGain();
      this.sirenGain.gain.value = 0.001;

      this.sirenLfo.connect(lfoGain);
      lfoGain.connect(this.sirenOsc.frequency);
      this.sirenOsc.connect(filter);
      filter.connect(this.sirenGain);
      this.sirenGain.connect(this.ambientGain);

      this.sirenOsc.start();
      this.sirenLfo.start();
    }
    this.sirenGain?.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.35);
  }

  private stopSiren(): void {
    if (!this.sirenOsc) return;
    try {
      this.sirenGain?.gain.setTargetAtTime(0, this.ctx!.currentTime, 0.2);
      const osc = this.sirenOsc;
      const lfo = this.sirenLfo;
      this.sirenOsc = null;
      this.sirenLfo = null;
      this.sirenGain = null;
      setTimeout(() => {
        try {
          osc.stop();
          lfo?.stop();
        } catch {
          // Already stopped
        }
      }, 450);
    } catch {
      this.sirenOsc = null;
    }
  }

  public playGunshot(weaponId: WeaponId, volumeScale = 1): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';

    const gain = this.ctx.createGain();
    const jitter = 0.92 + Math.random() * 0.16;

    let dur = 0.12;
    let startFreq = 2200;
    let endFreq = 240;
    let vol = 0.34;

    if (weaponId === 'pm') {
      dur = 0.095;
      startFreq = 2400 * jitter;
      endFreq = 320;
      vol = 0.28;
    } else if (weaponId === 'shotgun') {
      dur = 0.24;
      startFreq = 1600 * jitter;
      endFreq = 140;
      vol = 0.48;
    } else if (weaponId === 'ak74m') {
      dur = 0.11;
      startFreq = 2600 * jitter;
      endFreq = 260;
      vol = 0.32;
    } else if (weaponId === 'vss') {
      dur = 0.07;
      startFreq = 1100 * jitter;
      endFreq = 240;
      vol = 0.16;
    }

    filter.frequency.setValueAtTime(startFreq, now);
    filter.frequency.exponentialRampToValueAtTime(Math.max(80, endFreq), now + dur);

    gain.gain.setValueAtTime(vol * volumeScale, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    src.start(now, Math.random() * 0.8, dur + 0.02);

    // Subtle low punch oscillator
    if (weaponId !== 'vss') {
      const punch = this.ctx.createOscillator();
      const pGain = this.ctx.createGain();
      punch.type = 'triangle';
      punch.frequency.setValueAtTime(weaponId === 'shotgun' ? 130 : 170, now);
      punch.frequency.exponentialRampToValueAtTime(42, now + 0.07);
      pGain.gain.setValueAtTime(vol * 0.45 * volumeScale, now);
      pGain.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
      punch.connect(pGain);
      pGain.connect(this.sfxGain);
      punch.start(now);
      punch.stop(now + 0.08);
    }
  }

  public playEmptyClick(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(920, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.03);
    g.gain.setValueAtTime(0.08, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.04);
  }

  public playReload(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [0, 0.25].forEach((offset, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(i === 0 ? 420 : 620, now + offset);
      osc.frequency.exponentialRampToValueAtTime(180, now + offset + 0.06);
      g.gain.setValueAtTime(0.11, now + offset);
      g.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.07);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + offset);
      osc.stop(now + offset + 0.08);
    });
  }

  public playBoltClink(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [1800, 2400].forEach((freq, idx) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq * (0.96 + Math.random() * 0.08), now + idx * 0.015);
      g.gain.setValueAtTime(0.11, now + idx * 0.015);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.14 + idx * 0.04);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + idx * 0.015);
      osc.stop(now + 0.2);
    });
  }

  public playDoorCreak(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const filter = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(95, now);
    osc.frequency.linearRampToValueAtTime(145, now + 0.16);
    osc.frequency.linearRampToValueAtTime(75, now + 0.3);
    filter.type = 'bandpass';
    filter.frequency.value = 340;
    filter.Q.value = 4;
    g.gain.setValueAtTime(0.09, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    osc.connect(filter);
    filter.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.34);
  }

  public playGeigerClick(): void {
    if (!this.ctx || !this.ambientGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.value = 3200 + Math.random() * 1400;
    g.gain.setValueAtTime(0.06, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.008);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.01);
  }

  public playDetectorBeep(freq: number): void {
    if (!this.ctx || !this.ambientGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0.085, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.06);
    osc.connect(g);
    g.connect(this.ambientGain);
    osc.start(now);
    osc.stop(now + 0.065);
  }

  public playAnomaly(type: AnomalyType): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    if (type === 'electro') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1400, now);
      osc.frequency.exponentialRampToValueAtTime(120, now + 0.22);
      g.gain.setValueAtTime(0.22, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.26);
    } else if (type === 'burner') {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.setValueAtTime(600, now);
      f.frequency.exponentialRampToValueAtTime(220, now + 0.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(now, 0, 0.48);
    } else if (type === 'vortex') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(180, now);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.45);
      g.gain.setValueAtTime(0.32, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.5);
    } else {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const f = this.ctx.createBiquadFilter();
      f.type = 'highpass';
      f.frequency.value = 1200;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      src.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      src.start(now, 0.1, 0.27);
    }
  }

  public playThunder(): void {
    if (!this.ctx || !this.ambientGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.setValueAtTime(340, now);
    f.frequency.exponentialRampToValueAtTime(65, now + 1.4);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.45, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    src.connect(f);
    f.connect(g);
    g.connect(this.ambientGain);
    src.start(now, 0, 1.55);
  }

  public playPickup(): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    [520, 740].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      g.gain.setValueAtTime(0.12, now + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.09);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.1);
    });
  }

  public playHit(heavy = false): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = heavy ? 'sawtooth' : 'triangle';
    osc.frequency.setValueAtTime(heavy ? 180 : 280, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + (heavy ? 0.15 : 0.08));
    g.gain.setValueAtTime(heavy ? 0.22 : 0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.16 : 0.09));
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  public playFootstep(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 320 + Math.random() * 140;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.04, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 1.2, 0.05);
  }

  public playGuitarChord(): void {
    if (!this.ctx || !this.radioGain || this.muted) return;
    // Melancholic minor chords reminiscent of Stalker campfire melodies
    const chords = [
      [164.81, 196.0, 246.94, 329.63], // Em
      [146.83, 220.0, 261.63, 329.63], // Dm/Am feel
      [130.81, 196.0, 246.94, 329.63], // Cmaj7
      [123.47, 185.0, 246.94, 293.66], // Bm
    ];
    const chord = chords[this.guitarChordIdx % chords.length];
    this.guitarChordIdx++;
    const now = this.ctx.currentTime;
    chord.forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const f = this.ctx!.createBiquadFilter();
      const g = this.ctx!.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      f.type = 'lowpass';
      f.frequency.setValueAtTime(1100, now + i * 0.045);
      f.frequency.exponentialRampToValueAtTime(320, now + i * 0.045 + 1.5);
      g.gain.setValueAtTime(0.001, now + i * 0.045);
      g.gain.linearRampToValueAtTime(0.065, now + i * 0.045 + 0.025);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 1.6);
      osc.connect(f);
      f.connect(g);
      g.connect(this.radioGain!);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 1.65);
    });
  }

  public playTypeTick(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.value = 1400 + Math.random() * 520;
    g.gain.setValueAtTime(0.025, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.014);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + 0.016);
  }

  public playRadioStaticBurst(): void {
    if (!this.ctx || !this.radioGain || !this.noiseBuffer || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = 2100;
    f.Q.value = 1.6;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.075, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    src.connect(f);
    f.connect(g);
    g.connect(this.radioGain);
    src.start(now, Math.random() * 1.1, 0.16);
  }

  public playHealShimmer(): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.055);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.08, now + i * 0.055 + 0.22);
      g.gain.setValueAtTime(0.001, now + i * 0.055);
      g.gain.linearRampToValueAtTime(0.07, now + i * 0.055 + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.055 + 0.28);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now + i * 0.055);
      osc.stop(now + i * 0.055 + 0.3);
    });
  }

  public setAnomalyHum(intensity: number): void {
    if (!this.ctx || !this.ambientGain || this.muted || this.ctx.state !== 'running') return;
    if (intensity <= 0.02) {
      if (this.anomalyHumGain) {
        this.anomalyHumGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.12);
      }
      return;
    }
    if (!this.anomalyHumOsc) {
      this.anomalyHumOsc = this.ctx.createOscillator();
      this.anomalyHumOsc.type = 'sawtooth';
      this.anomalyHumOsc.frequency.value = 62;
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 220;
      this.anomalyHumGain = this.ctx.createGain();
      this.anomalyHumGain.gain.value = 0.001;
      this.anomalyHumOsc.connect(f);
      f.connect(this.anomalyHumGain);
      this.anomalyHumGain.connect(this.ambientGain);
      this.anomalyHumOsc.start();
    }
    this.anomalyHumOsc.frequency.setTargetAtTime(55 + intensity * 48, this.ctx.currentTime, 0.1);
    this.anomalyHumGain?.gain.setTargetAtTime(Math.min(0.11, intensity * 0.11), this.ctx.currentTime, 0.1);
  }

  public setCutsceneDrone(active: boolean): void {
    if (!this.ctx || !this.ambientGain) return;
    if (!active) {
      if (this.droneGain) {
        this.droneGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.35);
      }
      return;
    }
    if (this.muted || this.ctx.state !== 'running') return;
    if (!this.droneOsc1) {
      this.droneOsc1 = this.ctx.createOscillator();
      this.droneOsc2 = this.ctx.createOscillator();
      this.droneOsc1.type = 'sawtooth';
      this.droneOsc2.type = 'triangle';
      this.droneOsc1.frequency.value = 55; // A1 moody drone
      this.droneOsc2.frequency.value = 82.41; // E2 fifth
      const f = this.ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.value = 260;
      this.droneGain = this.ctx.createGain();
      this.droneGain.gain.value = 0.001;
      this.droneOsc1.connect(f);
      this.droneOsc2.connect(f);
      f.connect(this.droneGain);
      this.droneGain.connect(this.ambientGain);
      this.droneOsc1.start();
      this.droneOsc2.start();
    }
    this.droneGain?.gain.setTargetAtTime(0.14, this.ctx.currentTime, 0.5);
  }

  public playNvgToggle(on: boolean): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    // Relay click
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'square';
    click.frequency.setValueAtTime(on ? 1400 : 720, now);
    click.frequency.exponentialRampToValueAtTime(220, now + 0.03);
    cg.gain.setValueAtTime(0.09, now);
    cg.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    click.connect(cg);
    cg.connect(this.sfxGain);
    click.start(now);
    click.stop(now + 0.04);

    // Phosphor tube capacitor whine on power-up
    const whine = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    whine.type = 'sine';
    if (on) {
      whine.frequency.setValueAtTime(1400, now + 0.02);
      whine.frequency.exponentialRampToValueAtTime(6400, now + 0.34);
      wg.gain.setValueAtTime(0.001, now + 0.02);
      wg.gain.linearRampToValueAtTime(0.05, now + 0.09);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.44);
      whine.connect(wg);
      wg.connect(this.sfxGain);
      whine.start(now + 0.02);
      whine.stop(now + 0.46);
    } else {
      whine.frequency.setValueAtTime(4200, now);
      whine.frequency.exponentialRampToValueAtTime(480, now + 0.22);
      wg.gain.setValueAtTime(0.04, now);
      wg.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      whine.connect(wg);
      wg.connect(this.sfxGain);
      whine.start(now);
      whine.stop(now + 0.26);
    }
  }

  public playArtifactSound(id: ArtifactId): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const now = this.ctx.currentTime;
    if (id === 'medusa') {
      // Deep watery hum + soft chime
      const hum = this.ctx.createOscillator();
      const hg = this.ctx.createGain();
      hum.type = 'sine';
      hum.frequency.setValueAtTime(110, now);
      hum.frequency.linearRampToValueAtTime(148, now + 0.35);
      hg.gain.setValueAtTime(0.001, now);
      hg.gain.linearRampToValueAtTime(0.11, now + 0.08);
      hg.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
      hum.connect(hg);
      hg.connect(this.sfxGain);
      hum.start(now);
      hum.stop(now + 0.54);
      const chime = this.ctx.createOscillator();
      const chg = this.ctx.createGain();
      chime.type = 'triangle';
      chime.frequency.setValueAtTime(659, now + 0.06);
      chg.gain.setValueAtTime(0.08, now + 0.06);
      chg.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
      chime.connect(chg);
      chg.connect(this.sfxGain);
      chime.start(now + 0.06);
      chime.stop(now + 0.48);
    } else if (id === 'flash') {
      // High-freq electric crackles
      [0, 0.06, 0.13].forEach((off, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(2200 + i * 700, now + off);
        osc.frequency.exponentialRampToValueAtTime(420, now + off + 0.06);
        g.gain.setValueAtTime(0.09, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.07);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + off);
        osc.stop(now + off + 0.08);
      });
    } else if (id === 'soul') {
      // Muted double heartbeat thump
      [0, 0.16].forEach((off, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(i === 0 ? 78 : 66, now + off);
        osc.frequency.exponentialRampToValueAtTime(34, now + off + 0.12);
        g.gain.setValueAtTime(i === 0 ? 0.2 : 0.14, now + off);
        g.gain.exponentialRampToValueAtTime(0.001, now + off + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + off);
        osc.stop(now + off + 0.15);
      });
    } else if (id === 'bubble') {
      // Glass shimmer + rising bubble pops
      [340, 560, 880].forEach((freq, i) => {
        const osc = this.ctx!.createOscillator();
        const g = this.ctx!.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + i * 0.065);
        osc.frequency.exponentialRampToValueAtTime(freq * 1.45, now + i * 0.065 + 0.11);
        g.gain.setValueAtTime(0.07, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.001, now + i * 0.065 + 0.14);
        osc.connect(g);
        g.connect(this.sfxGain!);
        osc.start(now + i * 0.065);
        osc.stop(now + i * 0.065 + 0.16);
      });
    } else {
      // Goldfish: metallic resonance + gravity hum
      const grav = this.ctx.createOscillator();
      const gg = this.ctx.createGain();
      grav.type = 'sawtooth';
      const f = this.ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = 310;
      f.Q.value = 3.2;
      grav.frequency.setValueAtTime(98, now);
      grav.frequency.exponentialRampToValueAtTime(147, now + 0.45);
      gg.gain.setValueAtTime(0.11, now);
      gg.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      grav.connect(f);
      f.connect(gg);
      gg.connect(this.sfxGain);
      grav.start(now);
      grav.stop(now + 0.64);
      [587.3, 880].forEach((freq) => {
        const m = this.ctx!.createOscillator();
        const mg = this.ctx!.createGain();
        m.type = 'triangle';
        m.frequency.value = freq;
        mg.gain.setValueAtTime(0.06, now);
        mg.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
        m.connect(mg);
        mg.connect(this.sfxGain!);
        m.start(now);
        m.stop(now + 0.58);
      });
    }
  }

  public playDogSound(kind: 'growl' | 'whimper' | 'bark'): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    if (kind === 'growl') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const f = this.ctx.createBiquadFilter();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(86 + Math.random() * 24, now);
      osc.frequency.linearRampToValueAtTime(58, now + 0.28);
      f.type = 'bandpass';
      f.frequency.value = 260;
      f.Q.value = 2.4;
      g.gain.setValueAtTime(0.09, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
      osc.connect(f);
      f.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === 'bark') {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(240 + Math.random() * 70, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.11);
      g.gain.setValueAtTime(0.11, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.13);
    } else {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(620, now);
      osc.frequency.exponentialRampToValueAtTime(340, now + 0.22);
      g.gain.setValueAtTime(0.07, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.24);
      osc.connect(g);
      g.connect(this.sfxGain);
      osc.start(now);
      osc.stop(now + 0.25);
    }
  }

  public playBloodsuckerRoar(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const f = this.ctx.createBiquadFilter();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'square';
    osc.frequency.setValueAtTime(145, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.56);
    osc2.frequency.setValueAtTime(215, now);
    osc2.frequency.exponentialRampToValueAtTime(62, now + 0.56);
    f.type = 'lowpass';
    f.frequency.setValueAtTime(920, now);
    f.frequency.exponentialRampToValueAtTime(240, now + 0.58);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.08);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    osc.connect(f);
    osc2.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 0.62);
    osc2.stop(now + 0.62);

    const n = this.ctx.createBufferSource();
    n.buffer = this.noiseBuffer;
    const nf = this.ctx.createBiquadFilter();
    nf.type = 'bandpass';
    nf.frequency.value = 540;
    const ng = this.ctx.createGain();
    ng.gain.setValueAtTime(0.14, now);
    ng.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    n.connect(nf);
    nf.connect(ng);
    ng.connect(this.sfxGain);
    n.start(now, Math.random() * 0.5, 0.54);
  }

  public playHorrorStinger(): void {
    if (!this.ctx || !this.sfxGain || !this.noiseBuffer || this.muted) return;
    const now = this.ctx.currentTime;
    // Dissonant metallic screech + radio crackle
    [116.54, 123.47, 622.25, 659.25].forEach((freq) => {
      const osc = this.ctx!.createOscillator();
      const g = this.ctx!.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 0.94, now + 0.85);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.065, now + 0.04);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(g);
      g.connect(this.sfxGain!);
      osc.start(now);
      osc.stop(now + 0.92);
    });
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 1800;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    src.connect(f);
    f.connect(g);
    g.connect(this.sfxGain);
    src.start(now, Math.random() * 0.6, 0.42);
  }

  public speakDialogueLine(
    text: string,
    npcName: string,
    faction: FactionId,
    onEnd?: () => void
  ): void {
    this.stopSpeech();
    if (this.muted) {
      onEnd?.();
      return;
    }
    const lower = npcName.toLowerCase();
    let pitch = 0.95;
    let rate = 1.0;
    if (lower.includes('сидорович') || faction === 'duty') {
      pitch = 0.72;
      rate = 0.88;
    } else if (faction === 'bandit') {
      pitch = 0.92;
      rate = 1.15;
    } else if (lower.includes('сахаров') || faction === 'spark') {
      pitch = 1.08;
      rate = 0.94;
    } else if (faction === 'freedom') {
      pitch = 1.0;
      rate = 1.06;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        const utter = new SpeechSynthesisUtterance(text);
        const voices = window.speechSynthesis.getVoices();
        const ukVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('uk')) ??
          voices.find((v) => v.lang.toLowerCase().startsWith('pl') || v.lang.toLowerCase().startsWith('ru')) ??
          voices[0];
        if (ukVoice) utter.voice = ukVoice;
        utter.lang = ukVoice?.lang ?? 'uk-UA';
        utter.pitch = pitch;
        utter.rate = rate;
        utter.volume = Math.max(0.15, Math.min(1, 0.7));
        utter.onend = () => onEnd?.();
        utter.onerror = () => {
          this.playRadioStaticBurst();
          onEnd?.();
        };
        window.speechSynthesis.speak(utter);
        return;
      } catch {
        // Fall through to synthesized radio fallback
      }
    }
    this.playRadioStaticBurst();
    onEnd?.();
  }

  public stopSpeech(): void {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore
      }
    }
  }

  public dispose(): void {
    this.stopSpeech();
    this.stopSiren();
    try {
      this.rainSource?.stop();
      this.radioStaticSource?.stop();
      this.anomalyHumOsc?.stop();
      this.droneOsc1?.stop();
      this.droneOsc2?.stop();
      this.ctx?.close();
    } catch {
      // Ignore cleanup errors
    }
    this.ctx = null;
    this.radioStaticSource = null;
    this.radioStaticGain = null;
    this.unlocked = false;
  }
}
