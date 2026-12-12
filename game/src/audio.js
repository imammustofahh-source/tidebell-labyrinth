// All sound is synthesised with WebAudio: bronze bell partials, gem chimes,
// flood gurgles, sentry warnings, and a slow harbour music loop built from
// a minor scale, soft pads and a distant bell. No audio files, no network.

const SCALE = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
const CHORDS = [
  [110, 164.81, 220, 261.63],
  [87.31, 130.81, 174.61, 220],
  [98, 146.83, 196, 246.94],
  [82.41, 123.47, 164.81, 207.65],
];

export class SoundEngine {
  constructor(settings) {
    this.settings = settings;
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.soundGain = null;
    this.musicTimer = null;
    this.chordIndex = 0;
    this.melodyStep = 0;
    this.bellCount = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return false;
    try {
      this.ctx = new AudioCtor();
    } catch {
      return false;
    }
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.9;
    this.master.connect(this.ctx.destination);
    this.musicGain = this.ctx.createGain();
    this.musicGain.gain.value = this.settings.musicVolume * 0.5;
    this.musicGain.connect(this.master);
    this.soundGain = this.ctx.createGain();
    this.soundGain.gain.value = this.settings.soundVolume;
    this.soundGain.connect(this.master);
    return true;
  }

  applySettings(settings) {
    this.settings = settings;
    if (!this.ctx) return;
    this.musicGain.gain.value = settings.music ? settings.musicVolume * 0.5 : 0;
    this.soundGain.gain.value = settings.sound ? settings.soundVolume : 0;
  }

  tone(freq, duration, options = {}) {
    if (!this.ensure() || !this.settings.sound) return;
    const now = this.ctx.currentTime + (options.delay || 0);
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = options.type || 'sine';
    osc.frequency.setValueAtTime(freq, now);
    if (options.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(options.slideTo, now + duration);
    }
    const peak = options.volume || 0.16;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(peak, now + (options.attack || 0.012));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(options.music ? this.musicGain : this.soundGain);
    osc.start(now);
    osc.stop(now + duration + 0.05);
  }

  noise(duration, options = {}) {
    if (!this.ensure() || !this.settings.sound) return;
    const now = this.ctx.currentTime + (options.delay || 0);
    const length = Math.floor(this.ctx.sampleRate * duration);
    const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = options.filterType || 'lowpass';
    filter.frequency.setValueAtTime(options.from || 900, now);
    filter.frequency.exponentialRampToValueAtTime(options.to || 240, now + duration);
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(options.volume || 0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(this.soundGain);
    source.start(now);
  }

  bell(big = false) {
    // Bronze partials: hum, prime, tierce, quint and nominal.
    this.bellCount += 1;
    const base = big ? 174.61 : 261.63 + (this.bellCount % 5) * 29.4;
    const partials = [
      { ratio: 0.5, volume: 0.2, decay: 3.4 },
      { ratio: 1.0, volume: 0.26, decay: 2.8 },
      { ratio: 1.19, volume: 0.12, decay: 1.9 },
      { ratio: 1.5, volume: 0.1, decay: 1.5 },
      { ratio: 2.0, volume: 0.14, decay: 1.2 },
      { ratio: 2.74, volume: 0.05, decay: 0.7 },
    ];
    for (const partial of partials) {
      this.tone(base * partial.ratio, partial.decay * (big ? 1.5 : 1), {
        volume: partial.volume,
        attack: 0.004,
      });
    }
    this.noise(0.18, { volume: 0.05, from: 3200, to: 900, filterType: 'bandpass' });
  }

  gem() {
    const note = SCALE[Math.floor(Math.random() * SCALE.length)] * 2;
    this.tone(note, 0.34, { volume: 0.1, type: 'triangle' });
    this.tone(note * 1.5, 0.26, { volume: 0.05, delay: 0.05, type: 'sine' });
  }

  key() {
    this.tone(880, 0.16, { volume: 0.1, type: 'square' });
    this.tone(1318.5, 0.3, { volume: 0.1, delay: 0.09, type: 'square' });
  }

  gate() {
    this.noise(0.7, { volume: 0.14, from: 420, to: 120 });
    this.tone(98, 0.8, { volume: 0.16, slideTo: 65, type: 'triangle' });
    this.tone(196, 0.5, { volume: 0.06, delay: 0.12 });
  }

  chest() {
    this.noise(0.3, { volume: 0.1, from: 700, to: 200 });
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      this.tone(freq, 0.4, { volume: 0.09, delay: 0.1 + i * 0.09, type: 'triangle' });
    });
  }

  scroll() {
    this.noise(0.35, { volume: 0.05, from: 2400, to: 1400, filterType: 'highpass' });
    this.tone(440, 0.5, { volume: 0.05, delay: 0.08 });
  }

  portal() {
    this.tone(320, 0.55, { volume: 0.12, slideTo: 1280, type: 'sine' });
    this.tone(1280, 0.5, { volume: 0.08, delay: 0.3, slideTo: 420 });
  }

  trap() {
    this.tone(196, 0.22, { volume: 0.14, slideTo: 98, type: 'sawtooth' });
    this.noise(0.2, { volume: 0.1, from: 1600, to: 400 });
  }

  shrine() {
    [392, 523.25, 659.25].forEach((freq, i) => {
      this.tone(freq, 0.9, { volume: 0.08, delay: i * 0.14 });
    });
  }

  hurt() {
    this.tone(220, 0.4, { volume: 0.18, slideTo: 110, type: 'sawtooth' });
    this.noise(0.3, { volume: 0.1, from: 900, to: 200 });
  }

  splash() {
    this.noise(0.28, { volume: 0.07, from: 1400, to: 500 });
  }

  step(inWater) {
    if (inWater) {
      this.noise(0.12, { volume: 0.035, from: 900, to: 380 });
    } else {
      this.noise(0.05, { volume: 0.018, from: 500, to: 220 });
    }
  }

  warning() {
    this.tone(659.25, 0.3, { volume: 0.08, type: 'triangle' });
    this.tone(659.25, 0.3, { volume: 0.08, delay: 0.36, type: 'triangle' });
  }

  unlock() {
    this.bell(true);
    [523.25, 659.25, 783.99].forEach((freq, i) => {
      this.tone(freq, 0.7, { volume: 0.09, delay: 0.2 + i * 0.16, type: 'triangle' });
    });
  }

  victory() {
    this.bell(true);
    SCALE.forEach((freq, i) => {
      this.tone(freq * 2, 0.8, { volume: 0.09, delay: 0.25 + i * 0.16, type: 'triangle' });
    });
  }

  defeat() {
    [392, 329.63, 261.63, 196].forEach((freq, i) => {
      this.tone(freq, 1.1, { volume: 0.11, delay: i * 0.34 });
    });
    this.noise(1.6, { volume: 0.08, from: 800, to: 160 });
  }

  click() {
    this.tone(740, 0.07, { volume: 0.05, type: 'triangle' });
  }

  startMusic() {
    if (!this.ensure() || this.musicTimer) return;
    const playBar = () => {
      if (!this.settings.music) return;
      const chord = CHORDS[this.chordIndex % CHORDS.length];
      this.chordIndex += 1;
      for (const freq of chord) {
        this.tone(freq, 4.6, {
          volume: 0.045, attack: 1.1, music: true, type: 'triangle',
        });
      }
      // A sparse melody: mostly rests, so the bells stay the headline.
      for (let step = 0; step < 4; step += 1) {
        this.melodyStep += 1;
        if (this.melodyStep % 3 === 0) continue;
        const note = SCALE[(this.melodyStep * 3 + this.chordIndex) % SCALE.length];
        this.tone(note, 1.4, {
          volume: 0.035, delay: step * 1.05 + 0.2, attack: 0.05, music: true,
        });
      }
      if (this.chordIndex % 4 === 0) {
        this.tone(174.61, 3.6, { volume: 0.05, delay: 0.4, music: true });
        this.tone(87.31, 3.6, { volume: 0.05, delay: 0.4, music: true });
      }
    };
    playBar();
    this.musicTimer = window.setInterval(playBar, 4200);
  }

  stopMusic() {
    if (this.musicTimer) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}
