const NOTES = [523.25, 783.99];

/** Two short bells, made here so that they need no file. */
export function chime(volume: number): void {
  if (volume <= 0 || typeof AudioContext === "undefined") return;
  const context = new AudioContext();
  // Until the person touches the page, some browsers let nothing sound.
  if (context.state === "suspended") {
    void context.close();
    return;
  }
  const start = context.currentTime;
  NOTES.forEach((frequency, index) => {
    const at = start + index * 0.16;
    const [bell, fade] = [context.createOscillator(), context.createGain()];
    bell.type = "triangle";
    bell.frequency.value = frequency;
    fade.gain.setValueAtTime(0, at);
    fade.gain.linearRampToValueAtTime(0.25 * volume, at + 0.01);
    fade.gain.exponentialRampToValueAtTime(0.0001, at + 0.9);
    bell.connect(fade).connect(context.destination);
    bell.start(at);
    bell.stop(at + 1);
    if (index === NOTES.length - 1) bell.onended = () => void context.close();
  });
}
