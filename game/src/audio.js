// Pure Web Audio API sound synthesizer: crowd swell, whistle, kicks, post clang, Zone shimmer, rain.

export function createAudio(initialMuted = false) {
  let ctx = null;
  let muted = initialMuted;
  let crowdGain = null;
  let crowdFilter = null;
  let rainGain = null;
  let initialized = false;

  function ensureContext() {
    if (initialized || typeof window === 'undefined') return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    try {
      ctx = new AudioCtx();
      initialized = true;
      setupAmbience();
    } catch {
      ctx = null;
    }
  }

  function createNoiseBuffer(seconds = 2) {
    if (!ctx) return null;
    const len = Math.floor(ctx.sampleRate * seconds);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    return buf;
  }

  function setupAmbience() {
    if (!ctx) return;
    const buf = createNoiseBuffer(2.5);
    if (!buf) return;

    const crowdSrc = ctx.createBufferSource();
    crowdSrc.buffer = buf;
    crowdSrc.loop = true;
    crowdFilter = ctx.createBiquadFilter();
    crowdFilter.type = 'bandpass';
    crowdFilter.frequency.value = 560;
    crowdFilter.Q.value = 0.8;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0;
    crowdSrc.connect(crowdFilter).connect(crowdGain).connect(ctx.destination);
    crowdSrc.start();

    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buf;
    rainSrc.loop = true;
    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'highpass';
    rainFilter.frequency.value = 2400;
    rainGain = ctx.createGain();
    rainGain.gain.value = 0;
    rainSrc.connect(rainFilter).connect(rainGain).connect(ctx.destination);
    rainSrc.start();
  }

  function unlock() {
    ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function setMuted(nextMuted) {
    muted = Boolean(nextMuted);
    if (muted && ctx) {
      if (crowdGain) crowdGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
      if (rainGain) rainGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  function updateAmbience(crowdLevel, rainLevel, active) {
    if (!ctx || muted || !crowdGain || !rainGain) return;
    const now = ctx.currentTime;
    const targetCrowd = active ? 0.018 + crowdLevel * 0.065 : 0.01;
    crowdGain.gain.setTargetAtTime(targetCrowd, now, 0.14);
    if (crowdFilter) crowdFilter.frequency.setTargetAtTime(480 + crowdLevel * 620, now, 0.14);
    rainGain.gain.setTargetAtTime(active ? rainLevel * 0.032 : 0, now, 0.25);
  }

  function playKick(power = 0.6, isZone = false) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = isZone ? 'sawtooth' : 'triangle';
    const startFreq = isZone ? 210 : 145 + power * 45;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + (isZone ? 0.24 : 0.12));

    gain.gain.setValueAtTime(isZone ? 0.28 : 0.14 + power * 0.1, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (isZone ? 0.26 : 0.13));

    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.28);

    if (isZone) playZoneStrikeWhoosh();
  }

  function playZoneStrikeWhoosh() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(360, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.18);
    osc.frequency.exponentialRampToValueAtTime(240, now + 0.42);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.46);
  }

  function playPass(chainCount = 1) {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    const base = 180 + Math.min(chainCount, 6) * 28;
    osc.frequency.setValueAtTime(base, now);
    osc.frequency.exponentialRampToValueAtTime(base * 0.55, now + 0.08);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  function playWhistle(kind = 'short') {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const bursts = kind === 'full' ? [0, 0.22, 0.46] : [0];
    const dur = kind === 'full' ? 0.18 : kind === 'foul' ? 0.34 : 0.22;

    for (let i = 0; i < bursts.length; i += 1) {
      const start = now + bursts[i];
      const length = i === 2 ? 0.42 : dur;
      const oscA = ctx.createOscillator();
      const oscB = ctx.createOscillator();
      const lfo = ctx.createOscillator();
      const lfoGain = ctx.createGain();
      const gain = ctx.createGain();

      oscA.type = 'sine';
      oscB.type = 'sine';
      oscA.frequency.setValueAtTime(2860, start);
      oscB.frequency.setValueAtTime(3040, start);
      lfo.frequency.setValueAtTime(42, start);
      lfoGain.gain.setValueAtTime(75, start);

      lfo.connect(lfoGain);
      lfoGain.connect(oscA.frequency);
      lfoGain.connect(oscB.frequency);

      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.12, start + 0.02);
      gain.gain.setValueAtTime(0.11, start + length - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, start + length);

      oscA.connect(gain);
      oscB.connect(gain);
      gain.connect(ctx.destination);

      lfo.start(start);
      oscA.start(start);
      oscB.start(start);
      lfo.stop(start + length + 0.02);
      oscA.stop(start + length + 0.02);
      oscB.stop(start + length + 0.02);
    }
  }

  function playGoalRoar() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const buf = createNoiseBuffer(1.8);
    if (buf) {
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(620, now);
      filter.frequency.exponentialRampToValueAtTime(1180, now + 0.45);
      filter.Q.value = 0.7;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.01, now);
      gain.gain.linearRampToValueAtTime(0.24, now + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.002, now + 1.6);
      src.connect(filter).connect(gain).connect(ctx.destination);
      src.start(now);
      src.stop(now + 1.65);
    }

    const notes = [261.6, 329.6, 392.0, 523.2];
    for (let i = 0; i < notes.length; i += 1) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      const t = now + i * 0.045;
      osc.frequency.setValueAtTime(notes[i], t);
      g.gain.setValueAtTime(0.08, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
      osc.connect(g).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.48);
    }
  }

  function playZoneShimmer() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const notes = [330, 440, 554.4, 659.3, 880];
    for (let i = 0; i < notes.length; i += 1) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + i * 0.055;
      osc.frequency.setValueAtTime(notes[i], t);
      gain.gain.setValueAtTime(0.09, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.4);
    }
  }

  function playPostClang() {
    if (!ctx || muted) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(760, now);
    osc.frequency.exponentialRampToValueAtTime(510, now + 0.16);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  return {
    unlock,
    setMuted,
    isMuted,
    updateAmbience,
    playKick,
    playPass,
    playWhistle,
    playGoalRoar,
    playZoneShimmer,
    playPostClang,
  };
}
