/**
 * Synthesised order bell on one shared AudioContext.
 *
 * Browsers refuse to play sound before the first tap on a page, so whether the
 * bell can actually be heard is exposed as a small store: claiming "sound on"
 * while the browser mutes it is how orders get missed.
 */
let context: AudioContext | null = null;
const listeners = new Set<() => void>();

export function subscribeAudio(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function isAudioReady() {
  return context?.state === "running";
}

/** Must be called from a tap or key press. */
export function unlockAudio() {
  try {
    if (!context) {
      context = new AudioContext();
      context.onstatechange = () => {
        for (const listener of listeners) listener();
      };
    }
    if (context.state !== "running") void context.resume().catch(() => {});
  } catch {
    // No audio device or blocked by policy; the visual alert still works.
  }
}

function tone(ctx: AudioContext, frequency: number, start: number, length: number) {
  const oscillator = ctx.createOscillator();
  const gain = ctx.createGain();
  oscillator.type = "triangle";
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.5, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
  oscillator.connect(gain);
  gain.connect(ctx.destination);
  oscillator.start(start);
  oscillator.stop(start + length);
}

/** One "ding-dong", loud enough to carry over a coffee machine. */
export function playOrderBell() {
  if (!context || context.state !== "running") return;
  tone(context, 1046.5, context.currentTime, 0.4);
  tone(context, 784, context.currentTime + 0.2, 0.6);
}
