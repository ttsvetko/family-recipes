import { signal } from '@angular/core';

type Operation =
  | 'каталог'
  | 'невалидна рецепта'
  | 'запис'
  | 'импорт'
  | 'снимка'
  | 'обновяване'
  | 'локално съхранение'
  | 'архив'
  | 'зареждане';
export const events = signal<{ time: string; operation: Operation }[]>([]);
export function recordIssue(operation: Operation) {
  events.update((previous) => [{ time: new Date().toISOString(), operation }, ...previous].slice(0, 50));
}

export const vitals = signal<Partial<Record<'LCP' | 'CLS' | 'INP', number>>>({});
export async function watchVitals() {
  const { onLCP, onCLS, onINP } = await import('web-vitals');
  const update = ({ name, value }: { name: string; value: number }) =>
    vitals.update((previous) => ({ ...previous, [name]: Number(value.toFixed(3)) }));
  for (const observe of [onLCP, onCLS, onINP]) observe(update, { reportAllChanges: true });
}
