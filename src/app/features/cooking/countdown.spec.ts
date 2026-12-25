import { expect, it, vi } from 'vitest';
import { Countdown } from './countdown';

it('keeps elapsed time across sleep and excludes paused time', () => {
  vi.useFakeTimers();
  try {
    const clock = new Countdown();
    expect(clock.deadline).toBe(0);
    clock.start();
    vi.advanceTimersByTime(90500);
    clock.pause();
    vi.advanceTimersByTime(600000);
    clock.start();
    vi.advanceTimersByTime(209499);
    clock.tick();
    expect(clock.display).toBe('00:01');
    vi.advanceTimersByTime(5000);
    clock.tick();
    expect(clock.display).toBe('00:00');
    expect(clock.deadline).toBe(0);
    clock.reset(86401);
    expect(clock.remaining).toBe(0);
    clock.reset();
    expect(clock.display).toBe('05:00');
  } finally { vi.useRealTimers(); }
});
