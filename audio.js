/* ==========================================================================
   NEON FLAP AUDIO SYNTHESIZER
   Uses Web Audio API to synthesize retro synth/arcade sound effects on-the-fly.
   ========================================================================== */

class AudioSynth {
  constructor() {
    this.ctx = null;
    this.isMuted = false;
    this.bgmInterval = null;
    this.musicOsc = null;
    this.musicFilter = null;
  }

  // Lazy initialize the audio context (must be triggered by user action)
  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API not supported", e);
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopMusic();
    } else {
      this.init();
      this.startMusic();
    }
    return this.isMuted;
  }

  // Synthesize JUMP sound (upward frequency sweep)
  playJump() {
    this.init();
    if (this.isMuted || !this.ctx) return;

    const time = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, time);
    // Sweet sweep upwards
    osc.frequency.exponentialRampToValueAtTime(550, time + 0.15);

    gainNode.gain.setValueAtTime(0.15, time);
    gainNode.gain.exponentialRampToValueAtTime(0.01, time + 0.15);

    osc.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.16);
  }

  // Synthesize POINT scoring sound (clean retro harmonic chime)
  playPoint() {
    this.init();
    if (this.isMuted || !this.ctx) return;

    const time = this.ctx.currentTime;
    const duration = 0.25;

    // Harmonic notes (e.g. E5 followed quickly by B5/E6)
    const playChimeNode = (freq, startTime, vol) => {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, startTime);

      gainNode.gain.setValueAtTime(vol, startTime);
      gainNode.gain.exponentialRampToValueAtTime(0.005, startTime + duration);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.05);
    };

    playChimeNode(659.25, time, 0.08); // E5
    playChimeNode(987.77, time + 0.06, 0.06); // B5
  }

  // Synthesize HIT/EXPLOSION sound (low noise-like boom)
  playHit() {
    this.init();
    if (this.isMuted || !this.ctx) return;

    const time = this.ctx.currentTime;
    
    // Low frequency sweep
    const osc = this.ctx.createOscillator();
    const gainNode = this.ctx.createGain();
    const filter = this.ctx.createBiquadFilter();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(250, time);
    osc.frequency.linearRampToValueAtTime(30, time + 0.35);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, time);
    filter.frequency.exponentialRampToValueAtTime(10, time + 0.35);

    gainNode.gain.setValueAtTime(0.25, time);
    gainNode.gain.exponentialRampToValueAtTime(0.01, time + 0.35);

    osc.connect(filter);
    filter.connect(gainNode);
    gainNode.connect(this.ctx.destination);

    osc.start(time);
    osc.stop(time + 0.4);

    // Add white noise burst
    try {
      const bufferSize = this.ctx.sampleRate * 0.25; // 0.25 seconds
      const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      const noiseSource = this.ctx.createBufferSource();
      noiseSource.buffer = buffer;

      const noiseFilter = this.ctx.createBiquadFilter();
      noiseFilter.type = 'bandpass';
      noiseFilter.frequency.value = 300;

      const noiseGain = this.ctx.createGain();
      noiseGain.gain.setValueAtTime(0.12, time);
      noiseGain.gain.exponentialRampToValueAtTime(0.01, time + 0.25);

      noiseSource.connect(noiseFilter);
      noiseFilter.connect(noiseGain);
      noiseGain.connect(this.ctx.destination);

      noiseSource.start(time);
      noiseSource.stop(time + 0.26);
    } catch(e) {
      // Fallback if buffer creation fails
    }
  }

  // Synthesize POWER-UP sound (arpeggiated cyber surge)
  playPowerUp() {
    this.init();
    if (this.isMuted || !this.ctx) return;

    const time = this.ctx.currentTime;
    const notes = [329.63, 392.00, 523.25, 659.25, 783.99]; // E4, G4, C5, E5, G5
    const step = 0.06;

    notes.forEach((freq, idx) => {
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, time + (idx * step));

      gainNode.gain.setValueAtTime(0.08, time + (idx * step));
      gainNode.gain.exponentialRampToValueAtTime(0.005, time + (idx * step) + 0.12);

      osc.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(time + (idx * step));
      osc.stop(time + (idx * step) + 0.15);
    });
  }

  // Cyber ambient synth music loop
  startMusic() {
    this.init();
    if (this.isMuted || !this.ctx) return;
    this.stopMusic();

    let step = 0;
    const bassline = [
      110.00, 110.00, 110.00, 110.00, // A2
      82.41,  82.41,  82.41,  82.41,  // E2
      130.81, 130.81, 130.81, 130.81, // C3
      98.00,  98.00,  98.00,  98.00   // G2
    ];

    const playStep = () => {
      if (this.isMuted || !this.ctx) return;

      const time = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gainNode = this.ctx.createGain();
      const filter = this.ctx.createBiquadFilter();

      // Cyber bass note style
      osc.type = 'triangle';
      const rootFreq = bassline[step % bassline.length];
      osc.frequency.setValueAtTime(rootFreq, time);

      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(150, time);

      // Low frequency plucking effect
      gainNode.gain.setValueAtTime(0.06, time);
      gainNode.gain.exponentialRampToValueAtTime(0.001, time + 0.35);

      osc.connect(filter);
      filter.connect(gainNode);
      gainNode.connect(this.ctx.destination);

      osc.start(time);
      osc.stop(time + 0.38);

      step++;
    };

    // Play a note every 400ms
    this.bgmInterval = setInterval(playStep, 400);
  }

  stopMusic() {
    if (this.bgmInterval) {
      clearInterval(this.bgmInterval);
      this.bgmInterval = null;
    }
  }
}

// Export a single instance to be used globally
const audio = new AudioSynth();
