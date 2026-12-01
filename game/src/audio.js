// Void Harvest — synthesised sound effects (WebAudio, no audio files).
// Every effect is built from oscillators and filtered noise at play time,
// so the game ships no sound assets and stays silent until the player
// first interacts (browsers require a gesture before audio starts).

export class SoundBank {
  constructor() {
    this.context = null;
    this.muted = false;
    this.master = null;
  }

  // Call from a user gesture; safe to call repeatedly.
  unlock() {
    if (this.context) {
      if (this.context.state === 'suspended') void this.context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return;
      this.context = new AudioContext();
      this.master = this.context.createGain();
      this.master.gain.value = 0.35;
      this.master.connect(this.context.destination);
    } catch {
      this.context = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  tone({ frequency, endFrequency, duration, type, volume, delay = 0 }) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime + delay;
      const osc = this.context.createOscillator();
      const gain = this.context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(frequency, now);
      if (endFrequency !== undefined) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), now + duration);
      }
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      osc.connect(gain);
      gain.connect(this.master);
      osc.start(now);
      osc.stop(now + duration + 0.02);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  noise({ duration, volume, lowpass, delay = 0 }) {
    if (!this.context || this.muted) return;
    try {
      const now = this.context.currentTime + delay;
      const length = Math.max(1, Math.floor(this.context.sampleRate * duration));
      const buffer = this.context.createBuffer(1, length, this.context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      const filter = this.context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = this.context.createGain();
      gain.gain.setValueAtTime(volume, now);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.master);
      source.start(now);
    } catch {
      // Audio is decoration; a failure never breaks the game.
    }
  }

  shoot() {
    this.tone({ frequency: 880, endFrequency: 220, duration: 0.09, type: 'square', volume: 0.12 });
  }

  pickup(combo) {
    // The pickup chirp climbs with the combo, so a chain sounds rewarding.
    const base = 520 + Math.min(combo, 12) * 45;
    this.tone({ frequency: base, endFrequency: base * 1.6, duration: 0.12, type: 'sine', volume: 0.22 });
    this.tone({ frequency: base * 2, duration: 0.08, type: 'triangle', volume: 0.08, delay: 0.03 });
  }

  explosion() {
    this.noise({ duration: 0.35, volume: 0.3, lowpass: 900 });
    this.tone({ frequency: 160, endFrequency: 40, duration: 0.3, type: 'sawtooth', volume: 0.18 });
  }

  shipHit() {
    this.noise({ duration: 0.5, volume: 0.4, lowpass: 600 });
    this.tone({ frequency: 220, endFrequency: 45, duration: 0.45, type: 'sawtooth', volume: 0.25 });
  }

  dash() {
    this.noise({ duration: 0.16, volume: 0.18, lowpass: 2400 });
    this.tone({ frequency: 300, endFrequency: 900, duration: 0.14, type: 'sine', volume: 0.1 });
  }

  waveStart() {
    this.tone({ frequency: 392, duration: 0.12, type: 'triangle', volume: 0.18 });
    this.tone({ frequency: 523, duration: 0.12, type: 'triangle', volume: 0.18, delay: 0.11 });
    this.tone({ frequency: 659, duration: 0.2, type: 'triangle', volume: 0.2, delay: 0.22 });
  }

  gameOver() {
    this.tone({ frequency: 392, duration: 0.25, type: 'triangle', volume: 0.2 });
    this.tone({ frequency: 311, duration: 0.25, type: 'triangle', volume: 0.2, delay: 0.22 });
    this.tone({ frequency: 233, duration: 0.5, type: 'triangle', volume: 0.22, delay: 0.44 });
  }
}
