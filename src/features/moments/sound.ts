// Soft escalation sound: one gentle tone, made in code (no audio file needed).
// Browsers only allow sound after the user has touched the page once,
// so the desk view asks for one tap to "allow sound".

let ctx: AudioContext | null = null;

export function unlockSound(): void {
  ctx ??= new AudioContext();
  void ctx.resume();
}

export function soundUnlocked(): boolean {
  return ctx?.state === 'running';
}

export function playSoftTone(): void {
  if (!ctx || ctx.state !== 'running') return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = 'sine';
  osc.frequency.value = 660;
  // Fade in and out so it sounds like a chime, not a beep.
  const t = ctx.currentTime;
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(0.15, t + 0.05);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + 1.2);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + 1.3);
}
