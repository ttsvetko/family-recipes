import {afterEach,expect,it,vi} from 'vitest';
import {CookingSession} from './cooking-session';

afterEach(()=>{sessionStorage.clear();vi.useRealTimers()});

it('matches a step by id after reorder and expires the timer across a reload',()=>{
  vi.useFakeTimers();
  const original=new CookingSession('a');
  original.clock.start();
  original.save('stir');
  vi.advanceTimersByTime(310000);
  const reopened=new CookingSession('a');
  expect(reopened.restore([{id:'boil'},{id:'stir'}])).toBe(1);
  expect(reopened.clock.display).toBe('00:00');
  const other=new CookingSession('b');
  expect(other.restore([{id:'boil'},{id:'stir'}])).toBe(0);
  expect(other.clock.display).toBe('05:00');
});

it('does not resume invalid timers',()=>{
  sessionStorage.setItem('family-recipes.cooking.a',JSON.stringify({duration:2,remaining:9999,deadline:Date.now()+5000}));
  const session=new CookingSession('a');
  session.restore([]);
  expect(session.clock.deadline).toBe(0);
  expect(session.clock.display).toBe('05:00');
});
