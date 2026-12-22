export function createChime() {
  let context: AudioContext | null = null;
  const audio = () => (context ??= new AudioContext());

  return {
    // Browsers only allow sound after a user gesture, so call this from a click.
    prime() {
      void audio().resume();
    },
    play() {
      const ctx = audio();
      [659.25, 880].forEach((frequency, i) => {
        const at = ctx.currentTime + i * 0.18;
        const gain = ctx.createGain();
        const tone = ctx.createOscillator();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(0.15, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
        tone.connect(gain).connect(ctx.destination);
        tone.start(at);
        tone.stop(at + 1);
      });
    },
  };
}
