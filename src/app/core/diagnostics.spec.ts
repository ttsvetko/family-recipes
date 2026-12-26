import { it, expect } from 'vitest';
import { events, recordIssue } from './diagnostics';
it('keeps only the latest 50 category and time pairs', () => {
  events.set([]);
  recordIssue('импорт');
  for (let i = 0; i < 50; i++) recordIssue('запис');
  expect(events()).toHaveLength(50);
  expect(events().every((e) => e.operation === 'запис' && Object.keys(e).length === 2)).toBe(true);
  events.set([]);
});
