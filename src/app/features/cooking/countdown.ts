export class Countdown {
  duration = 300;
  remaining = 300000;
  deadline = 0;

  tick(now = Date.now()) {
    if (!this.deadline) return;
    this.remaining = Math.max(0, this.deadline - now);
    if (!this.remaining) this.deadline = 0;
  }

  start() {
    if (this.remaining && !this.deadline) this.deadline = Date.now() + this.remaining;
  }

  pause() {
    this.tick();
    this.deadline = 0;
  }

  reset(seconds = this.duration) {
    if (!Number.isInteger(seconds) || seconds < 1 || seconds > 86400) return;
    this.deadline = 0;
    this.duration = seconds;
    this.remaining = seconds * 1000;
  }

  get display() {
    const seconds = Math.ceil(this.remaining / 1000);
    return [Math.floor(seconds / 60), seconds % 60].map(n => String(n).padStart(2,'0')).join(':');
  }
}
