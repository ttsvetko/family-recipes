import {signal} from '@angular/core';

export class StepProgress {
  readonly completed = signal(new Set<string>());
  private readonly key: string;

  constructor(recipeId: string) {
    this.key = 'family-recipes.steps.' + recipeId;
    try {
      const ids: unknown = JSON.parse(sessionStorage.getItem(this.key) ?? '[]');
      if (Array.isArray(ids) && ids.every(id => typeof id === 'string')) this.completed.set(new Set(ids));
    } catch { /* Start empty when no session is available. */ }
  }

  toggle(id:string) {
    const next = new Set(this.completed());
    if (!next.delete(id)) next.add(id);
    this.completed.set(next);
    try { sessionStorage.setItem(this.key, JSON.stringify([...next])); } catch { /* Keep in memory. */ }
  }
}
