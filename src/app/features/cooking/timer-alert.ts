// Unlock audio during the Start gesture. A timer callback alone may not start audio.
export class TimerAlert {
  private audio?: AudioContext;
  private pending = false;

  prepare() {
    this.pending = false;
    try {
      this.audio ??= new AudioContext();
      void this.audio.resume().catch(() => {});
    } catch { /* The visual alert and vibration still work without Web Audio. */ }
  }

  finish() {
    this.pending = true;
    this.notifyIfVisible();
  }

  notifyIfVisible() {
    if (!this.pending || document.hidden) return;
    this.pending = false;
    try { navigator.vibrate?.([250, 150, 250, 150, 350]); } catch { /* Optional hardware. */ }
    const audio = this.audio;
    if (!audio || audio.state === 'closed') return;
    if (audio.state !== 'running') void audio.resume().catch(() => {});
    for (const delay of [0, .4, .8]) {
      const start = audio.currentTime + delay;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = 880;
      gain.gain.setValueAtTime(0, start);
      gain.gain.linearRampToValueAtTime(.22, start + .015);
      gain.gain.exponentialRampToValueAtTime(.001, start + .32);
      tone.connect(gain).connect(audio.destination);
      tone.start(start);
      tone.stop(start + .33);
    }
  }

  close() {
    this.pending = false;
    void this.audio?.close().catch(() => {});
  }
}
