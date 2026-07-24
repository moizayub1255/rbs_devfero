// Generates a short, pleasant two-tone "ping" using the Web Audio API
// so no external audio file is required.
let ctx;

export function playNotificationSound() {
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    const now = ctx.currentTime;

    const tones = [
      { freq: 880, start: 0, dur: 0.09 },
      { freq: 1174.66, start: 0.09, dur: 0.14 },
    ];

    tones.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0, now + start);
      gain.gain.linearRampToValueAtTime(0.18, now + start + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain).connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.02);
    });
  } catch (e) {
    // Audio not available — fail silently
  }
}
