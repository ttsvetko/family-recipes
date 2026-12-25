import {afterEach, expect, it, vi} from 'vitest';
import {TimerAlert} from './timer-alert';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('delivers the alert once on returning to a hidden timer without audio support', () => {
  const vibrate = vi.fn();
  vi.stubGlobal('navigator', {vibrate});
  vi.stubGlobal('AudioContext', undefined);
  const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
  const alarm = new TimerAlert();
  alarm.prepare();
  alarm.finish();
  expect(vibrate).not.toHaveBeenCalled();
  hidden.mockReturnValue(false);
  alarm.notifyIfVisible();
  alarm.notifyIfVisible();
  expect(vibrate).toHaveBeenCalledOnce();
});

it('plays three short beeps without vibration and releases the audio context', () => {
  vi.stubGlobal('navigator', {});
  vi.spyOn(document, 'hidden', 'get').mockReturnValue(false);
  const start = vi.fn();
  const stop = vi.fn();
  const close = vi.fn(async () => {});
  vi.stubGlobal('AudioContext', class {
    currentTime = 0;
    state = 'running';
    resume = async () => {};
    close = close;
    createOscillator() {
      return {frequency:{value:0}, connect:(node:unknown)=>node, start, stop};
    }
    createGain() {
      return {gain:{setValueAtTime:vi.fn(),linearRampToValueAtTime:vi.fn(),exponentialRampToValueAtTime:vi.fn()},connect:vi.fn()};
    }
  });
  const alarm = new TimerAlert();
  alarm.prepare();
  alarm.finish();
  alarm.close();
  expect(start.mock.calls).toEqual([[0],[.4],[.8]]);
  expect(stop).toHaveBeenCalledTimes(3);
  expect(close).toHaveBeenCalledOnce();
});
