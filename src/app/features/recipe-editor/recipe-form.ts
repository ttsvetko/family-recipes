import { FormBuilder, Validators } from '@angular/forms';
import type { RecipeCategory } from '../../domain/recipes/categories';

export class RecipeFormFactory {
  constructor(private readonly fb: FormBuilder) {}
  readonly levels = ['Лесна','Средна','Трудна'] as const;
  build() {
    return this.fb.group({
    difficulty: this.fb.control<typeof this.levels[number] | null>(null),
    title: ['', [Validators.required, Validators.pattern(/\S/), Validators.maxLength(160)]],
    description: ['', Validators.maxLength(2000)],
    category: this.fb.control<RecipeCategory>('other', Validators.required),
    tags: [''],
    prepMinutes: this.fb.control<number | null>(null, Validators.pattern(/^[0-9]+$/)),
    cookMinutes: this.fb.control<number | null>(null, Validators.pattern(/^[0-9]+$/)),
    baseServings: this.fb.control<number | null>(null, [Validators.min(1), Validators.max(100)]),
    ingredients: this.fb.array([this.createIngredientGroup()]),
    instructions: this.fb.array([this.createStepGroup()]),
    notes: ['', Validators.maxLength(4000)],
    });
  }

  createIngredientGroup(initial?: Partial<{ id: string; name: string; amount: number | null; unit: string; preparation: string; quantityText: string; scalable: boolean }>) {
    return this.fb.group({
      id: [initial?.id ?? createId()],
      name: [initial?.name ?? '', [Validators.maxLength(120), Validators.pattern(/\S/)]],
      amount: this.fb.control<number | null>(initial?.amount ?? null),
      unit: [initial?.unit ?? ''],
      preparation: [initial?.preparation ?? ''],
      quantityText: [initial?.quantityText ?? '', Validators.pattern(/\S/)],
      scalable: [initial?.scalable ?? true],
    });
  }

  createStepGroup(initial?: Partial<{ id: string; instruction: string }>) {
    return this.fb.group({ id: [initial?.id ?? createId()], instruction: [initial?.instruction ?? '', Validators.maxLength(4000)] });
  }
}

export function createId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

