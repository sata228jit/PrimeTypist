// Realistic multi-layered procedural Foley & ambient Web Audio synthesizer for idle screen effects

let sharedCtx: AudioContext | null = null;
let noiseBufferCache: AudioBuffer | null = null;

function getSharedContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!sharedCtx) {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    sharedCtx = new AudioCtx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function unlockIdleAudio() {
  const ctx = getSharedContext();
  if (ctx && ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
}

function getPinkBrownNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (noiseBufferCache && noiseBufferCache.sampleRate === ctx.sampleRate) {
    return noiseBufferCache;
  }
  const length = ctx.sampleRate * 3;
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  for (let i = 0; i < length; i++) {
    const white = Math.random() * 2 - 1;
    b0 = 0.997 * b0 + white * 0.029;
    b1 = 0.985 * b1 + white * 0.032;
    b2 = 0.95 * b2 + white * 0.048;
    b3 = 0.85 * b3 + white * 0.11;
    const pink = b0 + b1 + b2 + b3 + white * 0.08;
    data[i] = Math.max(-1, Math.min(1, pink * 0.35));
  }
  noiseBufferCache = buffer;
  return buffer;
}

function playFilteredNoise(
  ctx: AudioContext,
  startOffset: number,
  duration: number,
  filterType: BiquadFilterType,
  freqStart: number,
  freqEnd: number,
  q: number,
  peakGain: number
) {
  const now = ctx.currentTime + startOffset;
  const src = ctx.createBufferSource();
  src.buffer = getPinkBrownNoiseBuffer(ctx);
  src.loop = true;

  const filter = ctx.createBiquadFilter();
  filter.type = filterType;
  filter.frequency.setValueAtTime(Math.max(20, freqStart), now);
  filter.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + Math.max(0.03, duration));
  filter.Q.setValueAtTime(q, now);

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0005, now);
  gain.gain.linearRampToValueAtTime(peakGain, now + Math.min(0.04, duration * 0.2));
  gain.gain.exponentialRampToValueAtTime(0.0005, now + duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(now, Math.random() * 1.5);
  src.stop(now + duration + 0.03);
}

/** Real heavy monster footstep: chest-rattling low thump + gravel/earth crunch */
export function playRealMonsterStepSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(76, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.28);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.28, now + 0.015);
    subGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.3);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.32);

    // Dirt / stone crunch
    playFilteredNoise(ctx, 0, 0.22, 'lowpass', 520, 140, 1.2, 0.16);
  } catch {
    // Ignore audio context errors
  }
}

/** Real guttural beast/monster roar using formant-filtered vocal cords + raspy air breath */
export function playRealMonsterRoarSound(enabled: boolean, pitchFactor = 1) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const dur = 0.95;

    const throatFilter = ctx.createBiquadFilter();
    throatFilter.type = 'bandpass';
    throatFilter.frequency.setValueAtTime(340 * pitchFactor, now);
    throatFilter.frequency.linearRampToValueAtTime(840 * pitchFactor, now + 0.22);
    throatFilter.frequency.exponentialRampToValueAtTime(220 * pitchFactor, now + dur);
    throatFilter.Q.setValueAtTime(2.6, now);

    const masterGain = ctx.createGain();
    masterGain.gain.setValueAtTime(0.001, now);
    masterGain.gain.linearRampToValueAtTime(0.24, now + 0.08);
    masterGain.gain.setValueAtTime(0.2, now + 0.45);
    masterGain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    throatFilter.connect(masterGain);
    masterGain.connect(ctx.destination);

    // Dual detuned vocal-cord sawtooths + vibrato growl
    [72 * pitchFactor, 108 * pitchFactor].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      osc.frequency.linearRampToValueAtTime(freq * 1.18, now + 0.18);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.56, now + dur);
      osc.connect(throatFilter);
      osc.start(now);
      osc.stop(now + dur + 0.04);
    });

    // Sub rumble + hot breath snarl
    playFilteredNoise(ctx, 0.02, dur * 0.92, 'bandpass', 1200 * pitchFactor, 360 * pitchFactor, 1.1, 0.22);
  } catch {
    // Ignore
  }
}

/** Real war-hammer beat: air whoosh -> heavy bone/iron slam -> monster recoil grunt */
export function playRealHammerBeatSound(enabled: boolean, heavyFinisher = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. Air whoosh before strike
    playFilteredNoise(ctx, 0, 0.11, 'bandpass', 380, 1450, 1.8, 0.14);

    // 2. Heavy iron hammer impact thud at +0.07s
    const hitT = now + 0.07;
    const punch = ctx.createOscillator();
    const punchGain = ctx.createGain();
    punch.type = 'sine';
    punch.frequency.setValueAtTime(heavyFinisher ? 210 : 175, hitT);
    punch.frequency.exponentialRampToValueAtTime(34, hitT + 0.28);
    punchGain.gain.setValueAtTime(0.001, hitT);
    punchGain.gain.linearRampToValueAtTime(heavyFinisher ? 0.34 : 0.26, hitT + 0.008);
    punchGain.gain.exponentialRampToValueAtTime(0.0005, hitT + 0.3);
    punch.connect(punchGain);
    punchGain.connect(ctx.destination);
    punch.start(hitT);
    punch.stop(hitT + 0.32);

    // 3. Anvil metallic ring overtones
    const partials = heavyFinisher ? [640, 1290, 2180] : [580, 1140];
    partials.forEach((f, idx) => {
      const mOsc = ctx.createOscillator();
      const mGain = ctx.createGain();
      mOsc.type = idx === 0 ? 'triangle' : 'sine';
      mOsc.frequency.setValueAtTime(f, hitT);
      mOsc.frequency.exponentialRampToValueAtTime(f * 0.92, hitT + 0.35);
      mGain.gain.setValueAtTime(idx === 0 ? 0.15 : 0.07, hitT);
      mGain.gain.exponentialRampToValueAtTime(0.0005, hitT + 0.38);
      mOsc.connect(mGain);
      mGain.connect(ctx.destination);
      mOsc.start(hitT);
      mOsc.stop(hitT + 0.4);
    });

    // 4. Crunch impact noise + short monster grunt
    playFilteredNoise(ctx, 0.07, 0.18, 'bandpass', 1800, 320, 0.9, 0.24);

    const grunt = ctx.createOscillator();
    const gruntGain = ctx.createGain();
    grunt.type = 'sawtooth';
    grunt.frequency.setValueAtTime(145, hitT + 0.04);
    grunt.frequency.exponentialRampToValueAtTime(58, hitT + 0.24);
    const gruntFilter = ctx.createBiquadFilter();
    gruntFilter.type = 'lowpass';
    gruntFilter.frequency.setValueAtTime(520, hitT + 0.04);
    gruntGain.gain.setValueAtTime(0.14, hitT + 0.04);
    gruntGain.gain.exponentialRampToValueAtTime(0.0005, hitT + 0.26);
    grunt.connect(gruntFilter);
    gruntFilter.connect(gruntGain);
    gruntGain.connect(ctx.destination);
    grunt.start(hitT + 0.04);
    grunt.stop(hitT + 0.27);
  } catch {
    // Ignore
  }
}

/** Real blinding light shockwave: luminous resonant beam + thunder boom + vaporizing fizzle */
export function playRealBlindingLightSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Deep atmospheric shockwave boom
    const sub = ctx.createOscillator();
    const subGain = ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(155, now);
    sub.frequency.exponentialRampToValueAtTime(28, now + 0.95);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.32, now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.0005, now + 1.0);
    sub.connect(subGain);
    subGain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.05);

    // Radiant celestial light shimmer chord (rising harmonic beam)
    [528, 792, 1056, 1584].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * 0.85, now);
      osc.frequency.exponentialRampToValueAtTime(freq, now + 0.18);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.1 : 0.055, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.45);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.5);
    });

    // Vaporization energy crackle tail
    playFilteredNoise(ctx, 0.01, 1.15, 'highpass', 2400, 750, 0.8, 0.22);
  } catch {
    // Ignore
  }
}

/** Real ice freezing sound: crisp spreading ice fracture crackles + cold crystalline shimmer */
export function playRealIceFreezeSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Spreading frost crackle snaps
    [0, 0.14, 0.32, 0.56].forEach((offset, idx) => {
      playFilteredNoise(ctx, offset, 0.16, 'highpass', 2800 + idx * 500, 1400, 1.6, 0.12);
    });

    // Chilling ice crystal ring
    [1760, 2637].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.08);
      gain.gain.setValueAtTime(0.001, now + idx * 0.08);
      gain.gain.linearRampToValueAtTime(0.05, now + idx * 0.08 + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.08);
      osc.stop(now + 0.8);
    });
  } catch {
    // Ignore
  }
}

/** Real dragon fire breath & roaring bellow */
export function playRealDragonFireRoarSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;

    // Deep dragon roar
    playRealMonsterRoarSound(true, 0.78);

    // Turbulent roaring flame jet
    playFilteredNoise(ctx, 0.08, 1.25, 'bandpass', 460, 1650, 0.7, 0.24);
    playFilteredNoise(ctx, 0.2, 1.1, 'lowpass', 920, 280, 0.9, 0.18);
  } catch {
    // Ignore
  }
}

/** Real divine strike thunderbolt + golden Hanumanji temple bell + conch resonance */
export function playRealDivineStrikeSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Thunder crack + deep strike
    const bass = ctx.createOscillator();
    const bassGain = ctx.createGain();
    bass.type = 'sawtooth';
    bass.frequency.setValueAtTime(210, now);
    bass.frequency.exponentialRampToValueAtTime(38, now + 0.55);
    bassGain.gain.setValueAtTime(0.001, now);
    bassGain.gain.linearRampToValueAtTime(0.2, now + 0.02);
    bassGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
    bass.connect(bassGain);
    bassGain.connect(ctx.destination);
    bass.start(now);
    bass.stop(now + 0.62);

    playFilteredNoise(ctx, 0, 0.55, 'bandpass', 2200, 340, 0.85, 0.2);

    // Sacred bronze bell harmonics
    [528, 792, 1056, 1584].forEach((freq, idx) => {
      const bell = ctx.createOscillator();
      const bellGain = ctx.createGain();
      bell.type = idx % 2 === 0 ? 'triangle' : 'sine';
      bell.frequency.setValueAtTime(freq, now + 0.04 + idx * 0.025);
      bellGain.gain.setValueAtTime(0.001, now + 0.04 + idx * 0.025);
      bellGain.gain.linearRampToValueAtTime(0.075, now + 0.06 + idx * 0.025);
      bellGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.95 + idx * 0.06);
      bell.connect(bellGain);
      bellGain.connect(ctx.destination);
      bell.start(now + 0.04 + idx * 0.025);
      bell.stop(now + 1.05 + idx * 0.06);
    });
  } catch {
    // Ignore
  }
}

/** Real fierce dino call (screaming raptor/T-rex bark) */
export function playRealDinoRoarSound(enabled: boolean, pitchFactor = 1.15) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const dur = 0.55;

    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(240 * pitchFactor, now);
    osc.frequency.exponentialRampToValueAtTime(420 * pitchFactor, now + 0.14);
    osc.frequency.exponentialRampToValueAtTime(115 * pitchFactor, now + dur);

    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100 * pitchFactor, now);
    filter.frequency.exponentialRampToValueAtTime(420 * pitchFactor, now + dur);
    filter.Q.setValueAtTime(2.8, now);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.16, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + dur);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.03);

    playFilteredNoise(ctx, 0.02, dur * 0.85, 'bandpass', 1500, 480, 1.3, 0.12);
  } catch {
    // Ignore
  }
}

/** Real meteor impact explosion: falling atmospheric whistle + earth shock + debris */
export function playRealMeteorImpactSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const sub = ctx.createOscillator();
    const gain = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(175, now);
    sub.frequency.exponentialRampToValueAtTime(26, now + 0.85);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.28, now + 0.025);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.9);
    sub.connect(gain);
    gain.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 0.95);

    playFilteredNoise(ctx, 0, 0.9, 'lowpass', 1400, 160, 0.8, 0.28);
  } catch {
    // Ignore
  }
}

/** Real rolling thunder clap & storm rumble */
export function playRealThunderClapSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    playFilteredNoise(ctx, 0, 0.18, 'bandpass', 2600, 700, 0.9, 0.18);
    playFilteredNoise(ctx, 0.08, 1.35, 'lowpass', 540, 110, 0.7, 0.22);
  } catch {
    // Ignore
  }
}

/** Real crystalline glass shatter + falling shard tinkles */
export function playRealCrystalShatterSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Crisp noise glass snap
    playFilteredNoise(ctx, 0, 0.24, 'highpass', 3200, 1800, 1.1, 0.14);

    const freqs = [1580, 2240, 3120, 4180];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.018);
      osc.frequency.exponentialRampToValueAtTime(f * 0.68, now + 0.36 + idx * 0.04);
      gain.gain.setValueAtTime(0.001, now + idx * 0.018);
      gain.gain.linearRampToValueAtTime(0.06, now + idx * 0.018 + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.42 + idx * 0.04);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.018);
      osc.stop(now + 0.48 + idx * 0.04);
    });
  } catch {
    // Ignore
  }
}

/** Real subtle ambient texture cues for rain, bullets, coins */
export function playRealAmbientFXCue(
  enabled: boolean,
  kind: 'rain' | 'bullet' | 'coin' | 'strike'
) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    if (kind === 'rain') {
      playFilteredNoise(ctx, 0, 0.45, 'bandpass', 1800, 1200, 0.7, 0.055);
    } else if (kind === 'bullet') {
      playFilteredNoise(ctx, 0, 0.07, 'bandpass', 2400, 620, 1.8, 0.09);
    } else if (kind === 'coin') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2480 + Math.random() * 350, now);
      gain.gain.setValueAtTime(0.045, now);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.18);
    } else if (kind === 'strike') {
      playFilteredNoise(ctx, 0, 0.14, 'bandpass', 1900, 480, 1.4, 0.11);
    }
  } catch {
    // Ignore
  }
}

/** Real armored car engine rev + tire screech brake */
export function playRealArmoredCarRevSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const eng = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    eng.type = 'sawtooth';
    eng.frequency.setValueAtTime(54, now);
    eng.frequency.exponentialRampToValueAtTime(145, now + 0.35);
    eng.frequency.exponentialRampToValueAtTime(78, now + 0.72);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(420, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + 0.75);
    eng.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    eng.start(now);
    eng.stop(now + 0.78);

    // Tire screech brake at +0.28s
    playFilteredNoise(ctx, 0.28, 0.26, 'bandpass', 1850, 2350, 4.5, 0.11);
  } catch {
    // Ignore
  }
}

/** Real multi-weapon rapid gunfire barrage + metallic shell clinks */
export function playRealWeaponBarrageSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const shots = [0, 0.08, 0.16, 0.24, 0.33, 0.41, 0.5];
    shots.forEach((off, idx) => {
      playFilteredNoise(ctx, off, 0.09, 'bandpass', 1600 + (idx % 3) * 280, 420, 1.4, 0.19);
      const sub = ctx.createOscillator();
      const g = ctx.createGain();
      sub.type = 'triangle';
      sub.frequency.setValueAtTime(185, now + off);
      sub.frequency.exponentialRampToValueAtTime(45, now + off + 0.07);
      g.gain.setValueAtTime(0.16, now + off);
      g.gain.exponentialRampToValueAtTime(0.0005, now + off + 0.075);
      sub.connect(g);
      g.connect(ctx.destination);
      sub.start(now + off);
      sub.stop(now + off + 0.08);
    });
  } catch {
    // Ignore
  }
}

/** Real feathered winged savior swoop + radiant wing-shield deflection ring */
export function playRealWingSwoopShieldSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Two deep sweeping wing-flap air whooshes
    playFilteredNoise(ctx, 0, 0.34, 'bandpass', 280, 920, 1.1, 0.24);
    playFilteredNoise(ctx, 0.26, 0.36, 'bandpass', 320, 1100, 1.2, 0.2);

    // Metallic bullet-deflect ricochets off golden wing shield
    [1640, 2180, 2860].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + 0.1 + idx * 0.09);
      osc.frequency.exponentialRampToValueAtTime(f * 1.35, now + 0.24 + idx * 0.09);
      g.gain.setValueAtTime(0.075, now + 0.1 + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.35 + idx * 0.09);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(now + 0.1 + idx * 0.09);
      osc.stop(now + 0.37 + idx * 0.09);
    });

    // Angelic shield bloom chord
    [440, 659.25, 880, 1318.5].forEach((freq) => {
      const chord = ctx.createOscillator();
      const cg = ctx.createGain();
      chord.type = 'triangle';
      chord.frequency.setValueAtTime(freq, now + 0.08);
      cg.gain.setValueAtTime(0.001, now + 0.08);
      cg.gain.linearRampToValueAtTime(0.055, now + 0.18);
      cg.gain.exponentialRampToValueAtTime(0.0005, now + 1.35);
      chord.connect(cg);
      cg.connect(ctx.destination);
      chord.start(now + 0.08);
      chord.stop(now + 1.4);
    });
  } catch {
    // Ignore
  }
}

/** Real UFO tractor beam warble + sci-fi plasma blast */
export function playRealUfoBeamSound(enabled: boolean, blast = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const lfo = ctx.createOscillator();
    const lfoG = ctx.createGain();
    const gain = ctx.createGain();
    osc.type = blast ? 'sawtooth' : 'sine';
    osc.frequency.setValueAtTime(blast ? 680 : 340, now);
    osc.frequency.exponentialRampToValueAtTime(blast ? 78 : 520, now + (blast ? 0.45 : 0.75));
    lfo.frequency.setValueAtTime(14, now);
    lfoG.gain.setValueAtTime(blast ? 40 : 28, now);
    lfo.connect(lfoG);
    lfoG.connect(osc.frequency);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(blast ? 0.18 : 0.11, now + 0.05);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + (blast ? 0.5 : 0.8));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    lfo.start(now);
    osc.stop(now + 0.85);
    lfo.stop(now + 0.85);
    if (blast) playFilteredNoise(ctx, 0, 0.42, 'lowpass', 1100, 180, 0.9, 0.22);
  } catch {
    // Ignore
  }
}

/** Real crashing ocean tidal wave / Kraken sea roar */
export function playRealOceanCrashSound(enabled: boolean, heavy = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    playFilteredNoise(ctx, 0, heavy ? 1.25 : 0.85, 'bandpass', 420, heavy ? 1400 : 880, 0.65, heavy ? 0.25 : 0.16);
    if (heavy) {
      playFilteredNoise(ctx, 0.12, 1.0, 'lowpass', 520, 130, 0.8, 0.22);
    }
  } catch {
    // Ignore
  }
}

/** Real cyber glitch virus alarm + firewall purge pulse */
export function playRealCyberGlitchSound(enabled: boolean, purge = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    if (!purge) {
      [780, 520, 1140, 440].forEach((f, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'square';
        o.frequency.setValueAtTime(f, now + i * 0.065);
        g.gain.setValueAtTime(0.065, now + i * 0.065);
        g.gain.exponentialRampToValueAtTime(0.0005, now + i * 0.065 + 0.055);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + i * 0.065);
        o.stop(now + i * 0.065 + 0.06);
      });
    } else {
      const sweep = ctx.createOscillator();
      const g = ctx.createGain();
      sweep.type = 'triangle';
      sweep.frequency.setValueAtTime(220, now);
      sweep.frequency.exponentialRampToValueAtTime(1760, now + 0.35);
      g.gain.setValueAtTime(0.16, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.52);
      sweep.connect(g);
      g.connect(ctx.destination);
      sweep.start(now);
      sweep.stop(now + 0.54);
      playFilteredNoise(ctx, 0.04, 0.38, 'highpass', 1800, 900, 1.1, 0.14);
    }
  } catch {
    // Ignore
  }
}

/** Real volcano seismic rumble + magma eruption */
export function playRealVolcanoEruptSound(enabled: boolean, erupt = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const sub = ctx.createOscillator();
    const g = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(erupt ? 120 : 62, now);
    sub.frequency.exponentialRampToValueAtTime(24, now + (erupt ? 1.1 : 0.7));
    g.gain.setValueAtTime(erupt ? 0.28 : 0.16, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + (erupt ? 1.15 : 0.72));
    sub.connect(g);
    g.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.18);
    playFilteredNoise(ctx, 0, erupt ? 1.1 : 0.65, 'lowpass', erupt ? 1250 : 380, 110, 0.7, erupt ? 0.26 : 0.16);
  } catch {
    // Ignore
  }
}

/** Real spinning shuriken whoosh & katana steel cut */
export function playRealShurikenSlashSound(enabled: boolean, finisher = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    playFilteredNoise(ctx, 0, finisher ? 0.28 : 0.14, 'bandpass', finisher ? 3200 : 2100, 540, 2.0, finisher ? 0.22 : 0.14);
    const steel = ctx.createOscillator();
    const g = ctx.createGain();
    steel.type = 'triangle';
    steel.frequency.setValueAtTime(finisher ? 1850 : 1240, now);
    steel.frequency.exponentialRampToValueAtTime(finisher ? 680 : 420, now + (finisher ? 0.36 : 0.15));
    g.gain.setValueAtTime(finisher ? 0.16 : 0.09, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + (finisher ? 0.38 : 0.16));
    steel.connect(g);
    g.connect(ctx.destination);
    steel.start(now);
    steel.stop(now + 0.4);
  } catch {
    // Ignore
  }
}

/** Real Giant Mech charge hum + mega plasma laser cannon */
export function playRealMechLaserSound(enabled: boolean, fire = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    if (!fire) {
      osc.frequency.setValueAtTime(110, now);
      osc.frequency.exponentialRampToValueAtTime(740, now + 0.55);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.14, now + 0.45);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.6);
    } else {
      osc.frequency.setValueAtTime(980, now);
      osc.frequency.exponentialRampToValueAtTime(52, now + 0.68);
      g.gain.setValueAtTime(0.24, now);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
      playFilteredNoise(ctx, 0, 0.65, 'bandpass', 2200, 320, 0.9, 0.24);
    }
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.75);
  } catch {
    // Ignore
  }
}

/** Real eerie phantom ghost wind howl + sunrise chime */
export function playRealGhostHowlSound(enabled: boolean, dawn = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    if (!dawn) {
      playFilteredNoise(ctx, 0, 0.95, 'bandpass', 480, 960, 4.2, 0.14);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(320, now);
      o.frequency.linearRampToValueAtTime(580, now + 0.4);
      o.frequency.exponentialRampToValueAtTime(210, now + 0.95);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.08, now + 0.25);
      g.gain.exponentialRampToValueAtTime(0.0005, now + 0.98);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(now);
      o.stop(now + 1.0);
    } else {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = 'sine';
        o.frequency.setValueAtTime(f, now + idx * 0.05);
        g.gain.setValueAtTime(0.075, now + idx * 0.05);
        g.gain.exponentialRampToValueAtTime(0.0005, now + 0.9 + idx * 0.08);
        o.connect(g);
        g.connect(ctx.destination);
        o.start(now + idx * 0.05);
        o.stop(now + 1.05 + idx * 0.08);
      });
    }
  } catch {
    // Ignore
  }
}

/** Real Phoenix fiery screech + wing blaze */
export function playRealPhoenixCrySound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;
    const cry = ctx.createOscillator();
    const g = ctx.createGain();
    cry.type = 'sawtooth';
    cry.frequency.setValueAtTime(740, now);
    cry.frequency.exponentialRampToValueAtTime(1480, now + 0.16);
    cry.frequency.exponentialRampToValueAtTime(520, now + 0.65);
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(1350, now);
    bp.Q.setValueAtTime(2.4, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.16, now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.72);
    cry.connect(bp);
    bp.connect(g);
    g.connect(ctx.destination);
    cry.start(now);
    cry.stop(now + 0.75);
    playFilteredNoise(ctx, 0.05, 0.85, 'bandpass', 540, 1750, 0.8, 0.22);
  } catch {
    // Ignore
  }
}

/** Real fiery explosion breaking solid frozen ice sheet */
export function playRealFrozenNameFireBreakSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. Deep explosive bass shockwave breaking solid ice
    const boom = ctx.createOscillator();
    const boomGain = ctx.createGain();
    boom.type = 'sawtooth';
    boom.frequency.setValueAtTime(140, now);
    boom.frequency.exponentialRampToValueAtTime(26, now + 0.9);
    boomGain.gain.setValueAtTime(0.001, now);
    boomGain.gain.linearRampToValueAtTime(0.32, now + 0.02);
    boomGain.gain.exponentialRampToValueAtTime(0.0005, now + 0.95);
    boom.connect(boomGain);
    boomGain.connect(ctx.destination);
    boom.start(now);
    boom.stop(now + 1.0);

    // 2. Blazing fire eruption whoosh
    playFilteredNoise(ctx, 0, 1.35, 'bandpass', 380, 1750, 0.65, 0.26);
    playFilteredNoise(ctx, 0.08, 1.1, 'lowpass', 980, 220, 0.8, 0.22);

    // 3. Thick frozen ice chunks cracking & shattering outward
    playFilteredNoise(ctx, 0.01, 0.42, 'highpass', 2600, 1200, 1.2, 0.2);
    [1380, 1960, 2790, 3620].forEach((freq, idx) => {
      const ice = ctx.createOscillator();
      const ig = ctx.createGain();
      ice.type = idx % 2 === 0 ? 'triangle' : 'sine';
      ice.frequency.setValueAtTime(freq, now + idx * 0.025);
      ice.frequency.exponentialRampToValueAtTime(freq * 0.64, now + 0.36 + idx * 0.05);
      ig.gain.setValueAtTime(0.075, now + idx * 0.025);
      ig.gain.exponentialRampToValueAtTime(0.0005, now + 0.45 + idx * 0.05);
      ice.connect(ig);
      ig.connect(ctx.destination);
      ice.start(now + idx * 0.025);
      ice.stop(now + 0.5 + idx * 0.05);
    });
  } catch {
    // Ignore
  }
}

/** Real razor claws scraping sharply across glass + tense creaking */
export function playRealScreenScrapeSound(enabled: boolean, secondSwipe = false) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. High-Q metallic/nail-on-glass screech sweeps (staggered slightly for multi-claw friction)
    const freqs = secondSwipe ? [2180, 2940, 3620] : [2450, 3180, 3890];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const bp = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      const offset = idx * 0.035;
      const dur = 0.52;

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f * 0.92, now + offset);
      osc.frequency.linearRampToValueAtTime(f * 1.08, now + offset + 0.18);
      osc.frequency.exponentialRampToValueAtTime(f * 0.72, now + offset + dur);

      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(f, now + offset);
      bp.Q.setValueAtTime(6.5, now + offset);

      gain.gain.setValueAtTime(0.0005, now + offset);
      gain.gain.linearRampToValueAtTime(0.075, now + offset + 0.04);
      gain.gain.setValueAtTime(0.06, now + offset + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + offset + dur);

      osc.connect(bp);
      bp.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + dur + 0.03);
    });

    // 2. Jagged glass scratch friction noise
    playFilteredNoise(ctx, 0, 0.58, 'bandpass', secondSwipe ? 3400 : 2800, 1450, 2.2, 0.19);

    // 3. Low glass-panel tension groan
    const groan = ctx.createOscillator();
    const gg = ctx.createGain();
    groan.type = 'triangle';
    groan.frequency.setValueAtTime(92, now);
    groan.frequency.exponentialRampToValueAtTime(54, now + 0.55);
    gg.gain.setValueAtTime(0.001, now);
    gg.gain.linearRampToValueAtTime(0.14, now + 0.08);
    gg.gain.exponentialRampToValueAtTime(0.0005, now + 0.58);
    groan.connect(gg);
    gg.connect(ctx.destination);
    groan.start(now);
    groan.stop(now + 0.62);
  } catch {
    // Ignore
  }
}

/** Real dimensional glass tear + terrifying apex monster emergence roar */
export function playRealPortalTearAndMonsterOutSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. Heavy screen-rip bass shockwave
    const slam = ctx.createOscillator();
    const sg = ctx.createGain();
    slam.type = 'sine';
    slam.frequency.setValueAtTime(135, now);
    slam.frequency.exponentialRampToValueAtTime(24, now + 0.85);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.36, now + 0.02);
    sg.gain.exponentialRampToValueAtTime(0.0005, now + 0.9);
    slam.connect(sg);
    sg.connect(ctx.destination);
    slam.start(now);
    slam.stop(now + 0.95);

    // 2. Glass tearing apart
    playRealCrystalShatterSound(true);

    // 3. Terrifying deep multi-layered apex monster roar
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(240, now + 0.08);
    filter.frequency.linearRampToValueAtTime(690, now + 0.34);
    filter.frequency.exponentialRampToValueAtTime(160, now + 1.35);
    filter.Q.setValueAtTime(2.4, now + 0.08);

    const mg = ctx.createGain();
    mg.gain.setValueAtTime(0.001, now + 0.08);
    mg.gain.linearRampToValueAtTime(0.28, now + 0.18);
    mg.gain.setValueAtTime(0.24, now + 0.65);
    mg.gain.exponentialRampToValueAtTime(0.0005, now + 1.4);

    filter.connect(mg);
    mg.connect(ctx.destination);

    [52, 78, 114].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + 0.08);
      osc.frequency.linearRampToValueAtTime(freq * 1.24, now + 0.3);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.52, now + 1.38);
      osc.connect(filter);
      osc.start(now + 0.08);
      osc.stop(now + 1.42);
    });

    playFilteredNoise(ctx, 0.08, 1.25, 'bandpass', 1050, 260, 0.9, 0.25);
  } catch {
    // Ignore
  }
}

/** Real celestial conch, sacred Om drone & temple bell shimmer when God appears */
export function playRealDivineGodAppearSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. Sacred deep bronze drone / conch resonance (136.1 Hz Om fundamental + octave)
    [136.1, 204.15, 272.2].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx === 0 ? 0.14 : 0.07, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.8);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.85);
    });

    // 2. Soft heavenly wind / parting clouds shimmer
    playFilteredNoise(ctx, 0, 1.1, 'bandpass', 420, 1180, 1.8, 0.08);

    // 3. Ascending sacred harp / temple chime notes
    [544.4, 680.5, 816.6, 1088.8].forEach((f, idx) => {
      const chime = ctx.createOscillator();
      const cg = ctx.createGain();
      chime.type = 'sine';
      const t = now + 0.14 + idx * 0.14;
      chime.frequency.setValueAtTime(f, t);
      cg.gain.setValueAtTime(0.001, t);
      cg.gain.linearRampToValueAtTime(0.065, t + 0.02);
      cg.gain.exponentialRampToValueAtTime(0.0005, t + 1.1);
      chime.connect(cg);
      cg.connect(ctx.destination);
      chime.start(t);
      chime.stop(t + 1.15);
    });
  } catch {
    // Ignore
  }
}

/** Real uplifting radiant blessing chord + temple bell strike */
export function playRealDivineBlessingSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // Uplifting radiant major choir chord (C4-E4-G4-C5-E5-G5)
    [261.63, 329.63, 392.0, 523.25, 659.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = idx < 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(idx < 3 ? 0.085 : 0.055, now + 0.12);
      gain.gain.setValueAtTime(idx < 3 ? 0.075 : 0.045, now + 0.75);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 1.75);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.8);
    });

    // Sacred temple bell resonance ring
    [1046.5, 1567.98].forEach((f, idx) => {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = 'sine';
      bell.frequency.setValueAtTime(f, now + idx * 0.06);
      bg.gain.setValueAtTime(0.08, now + idx * 0.06);
      bg.gain.exponentialRampToValueAtTime(0.0005, now + 1.5);
      bell.connect(bg);
      bg.connect(ctx.destination);
      bell.start(now + idx * 0.06);
      bell.stop(now + 1.55);
    });
  } catch {
    // Ignore
  }
}

/** Real ticking time-bomb LED countdown beep + fuse hiss */
export function playRealBombTickSound(enabled: boolean, urgencyLevel: 1 | 2 | 3 = 1) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    const beeps = urgencyLevel === 3 ? [0, 0.14, 0.28] : urgencyLevel === 2 ? [0, 0.22] : [0];
    const baseFreq = urgencyLevel === 3 ? 2150 : urgencyLevel === 2 ? 1780 : 1480;
    beeps.forEach((off) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(baseFreq, now + off);
      gain.gain.setValueAtTime(0.001, now + off);
      gain.gain.linearRampToValueAtTime(0.085, now + off + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + off + 0.075);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + off);
      osc.stop(now + off + 0.085);
    });

    // Sizzling fuse spark noise
    playFilteredNoise(ctx, 0, 0.32, 'highpass', 3400, 1900, 1.4, 0.075);
  } catch {
    // Ignore
  }
}

/** Real massive bomb explosion blast: shockwave crack + deep sub-bass boom + fiery shrapnel roar */
export function playRealBombExplosionBlastSound(enabled: boolean) {
  if (!enabled) return;
  try {
    const ctx = getSharedContext();
    if (!ctx || ctx.state === 'suspended') return;
    const now = ctx.currentTime;

    // 1. Sharp shockwave blast snap
    playFilteredNoise(ctx, 0, 0.22, 'highpass', 2400, 900, 1.0, 0.28);

    // 2. Massive chest-thumping sub-bass detonation boom
    const sub = ctx.createOscillator();
    const sg = ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(145, now);
    sub.frequency.exponentialRampToValueAtTime(22, now + 1.25);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.38, now + 0.015);
    sg.gain.exponentialRampToValueAtTime(0.0005, now + 1.35);
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320, now);
    sub.connect(lp);
    lp.connect(sg);
    sg.connect(ctx.destination);
    sub.start(now);
    sub.stop(now + 1.4);

    // 3. Long fiery blast roar + rolling rubble rumble
    playFilteredNoise(ctx, 0.01, 1.45, 'lowpass', 1650, 120, 0.7, 0.32);
    playFilteredNoise(ctx, 0.08, 1.15, 'bandpass', 950, 240, 0.9, 0.2);
  } catch {
    // Ignore
  }
}


