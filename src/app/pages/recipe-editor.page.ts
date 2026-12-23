import { Component, DestroyRef, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime } from 'rxjs';
import { z } from 'zod';
import { AuthService } from '../core/auth/auth.service';
import { RecipeCategory } from '../features/recipes/recipe.model';
import { RecipeDraft, RecipeService } from '../features/recipes/recipe.service';
import { ImageService, ProcessedImage } from '../features/recipes/image.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

const categoryOptions: Array<{ value: RecipeCategory; label: string }> = [
  { value: 'soups', label: 'Супи' }, { value: 'main', label: 'Основни' },
  { value: 'salads', label: 'Салати' }, { value: 'desserts', label: 'Десерти' },
  { value: 'pastries', label: 'Печива' }, { value: 'side-dishes', label: 'Гарнитури' },
  { value: 'sauces', label: 'Сосове' }, { value: 'other', label: 'Други' },
];

interface PasteIngredient {
  name: string;
  amount: number | null;
  unit: string;
  quantityText: string;
}

const localDraftSchema = z.object({
  title: z.string(), description: z.string(), category: z.enum(['soups', 'main', 'salads', 'desserts', 'pastries', 'side-dishes', 'sauces', 'other']),
  tags: z.string(), prepMinutes: z.number().nullable(), cookMinutes: z.number().nullable(), baseServings: z.number().nullable(),
  notes: z.string(),
  ingredients: z.array(z.object({ id: z.string(), name: z.string(), amount: z.number().nullable(), unit: z.string(), preparation: z.string(), quantityText: z.string(), scalable: z.boolean() })),
  instructions: z.array(z.object({ id: z.string(), instruction: z.string() })),
});

@Component({
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatInputModule, MatSelectModule],
  template: `
    <main class="page editor-page">
      <a routerLink="/">← Към каталога</a>
      <header><p class="eyebrow">СЕМЕЕН ТЕФТЕР</p><h1>{{ isEditing() ? 'Редакция на рецепта' : 'Нова рецепта' }}</h1></header>
      @if (loading()) { <p role="status">Зареждане…</p> }
      @else {
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <mat-form-field appearance="outline"><mat-label>Име на рецептата</mat-label><input matInput formControlName="title" maxlength="160" required /></mat-form-field>
          <mat-form-field appearance="outline"><mat-label>Кратко описание</mat-label><textarea matInput formControlName="description" rows="3" maxlength="2000"></textarea></mat-form-field>
          <div class="two-columns">
            <mat-form-field appearance="outline"><mat-label>Категория</mat-label><mat-select formControlName="category">@for (option of categories; track option.value) { <mat-option [value]="option.value">{{ option.label }}</mat-option> }</mat-select></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Тагове, разделени със запетая</mat-label><input matInput formControlName="tags" placeholder="постно, бързо" /></mat-form-field>
          </div>
          <div class="two-columns">
            <mat-form-field appearance="outline"><mat-label>Подготовка (минути)</mat-label><input matInput type="number" min="1" max="1440" formControlName="prepMinutes" /></mat-form-field>
            <mat-form-field appearance="outline"><mat-label>Готвене (минути)</mat-label><input matInput type="number" min="1" max="1440" formControlName="cookMinutes" /></mat-form-field>
          </div>
          <mat-form-field appearance="outline"><mat-label>Базови порции</mat-label><input matInput type="number" min="1" max="100" formControlName="baseServings" required /></mat-form-field>

          <section>
            <div class="section-heading"><h2>Съставки</h2><button mat-stroked-button type="button" (click)="addIngredient()">+ Съставка</button></div>
            <label>Постави списък със съставки
              <mat-form-field appearance="outline"><mat-label>Съставки (по една на ред)</mat-label><textarea matInput rows="4" [value]="pasteText()" (input)="setPasteText($event)" placeholder="200 г боб&#10;1 л вода&#10;сол на вкус"></textarea></mat-form-field>
            </label>
            <button mat-stroked-button class="parse-button" type="button" [disabled]="!pasteText().trim()" (click)="previewIngredients()">Раздели и прегледай</button>
            @if (pastePreview().length > 0) {
              <div class="paste-preview">
                <p>Проверете резултата преди добавяне:</p>
                <ul>@for (item of pastePreview(); track $index) { <li>{{ item.amount ?? item.quantityText }} {{ item.unit }} {{ item.name }}</li> }</ul>
                <button mat-flat-button color="primary" type="button" (click)="confirmPaste()">Добави {{ pastePreview().length }} съставки</button>
              </div>
            }
            <div formArrayName="ingredients" class="form-list">
              @for (ingredient of ingredients.controls; track ingredient; let index = $index) {
                <div class="ingredient-fields" [formGroupName]="index">
                  <mat-form-field appearance="outline"><mat-label>Име</mat-label><input matInput formControlName="name" /></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Количество</mat-label><input matInput type="number" min="0" step="any" formControlName="amount" /></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Мярка</mat-label><input matInput formControlName="unit" placeholder="г, мл, бр." /></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Текстово количество</mat-label><input matInput formControlName="quantityText" placeholder="на вкус" /></mat-form-field>
                  <mat-form-field appearance="outline"><mat-label>Подготовка</mat-label><input matInput formControlName="preparation" placeholder="нарязан" /></mat-form-field>
                  <mat-checkbox class="check-label" formControlName="scalable">Мащабира се</mat-checkbox>
                  <button mat-button color="warn" type="button" (click)="removeIngredient(index)" aria-label="Премахни съставката">Премахни</button>
                </div>
              }
            </div>
          </section>

          <section>
            <div class="section-heading"><h2>Стъпки</h2><button mat-stroked-button type="button" (click)="addStep()">+ Стъпка</button></div>
            <div formArrayName="instructions" class="form-list">
              @for (step of instructions.controls; track step; let index = $index) {
                <div class="step-fields" [formGroupName]="index">
                  <span class="step-number">{{ index + 1 }}.</span>
                  <mat-form-field appearance="outline"><mat-label>Инструкция {{ index + 1 }}</mat-label><textarea matInput formControlName="instruction" rows="3" aria-label="Инструкция"></textarea></mat-form-field>
                  <button mat-button color="warn" type="button" (click)="removeStep(index)">Премахни</button>
                </div>
              }
            </div>
          </section>

          <mat-form-field appearance="outline"><mat-label>Бележки</mat-label><textarea matInput formControlName="notes" rows="4" maxlength="4000"></textarea></mat-form-field>
          <section class="image-section">
            <h2>Снимка</h2>
            <label>JPEG, PNG или WebP до 20 MB
              <input type="file" accept="image/webp,image/jpeg,image/png" (change)="selectImage($event)" />
            </label>
            @if (imagePreview(); as preview) {
              <img class="image-preview" [src]="preview" [alt]="form.controls.title.value || 'Преглед на снимката'" />
            }
            @if (processedImage(); as image) {
              <p class="image-size">{{ image.width }}×{{ image.height }} px · {{ formatBytes(image.originalSize) }} → {{ formatBytes(image.optimizedSize) }} WebP</p>
            }
            @if (imageMessage()) { <p class="message" role="alert">{{ imageMessage() }}</p> }
          </section>
          @if (message()) { <p class="message" role="alert">{{ message() }}</p> }
          <div class="form-actions">
            <a mat-button class="cancel-link" routerLink="/">Отказ</a>
            <button mat-flat-button color="primary" type="submit" [disabled]="saving()">{{ saving() ? 'Запазване…' : 'Запази рецептата' }}</button>
          </div>
        </form>
      }
    </main>
  `,
  styles: [
    `
      .editor-page { max-width: 54rem; }
      header { padding: 2rem 0 1rem; }
      h1 { margin: .25rem 0; }
      form { display: grid; gap: .75rem; }
      mat-form-field { width: 100%; }
      label { display: grid; gap: .4rem; font-weight: 650; }
      textarea { resize: vertical; }
      .two-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; }
      section { border-top: 1px solid var(--mat-sys-outline-variant); padding-top: 1rem; }
      h2 { font-size: 1.4rem; }
      .section-heading, .form-actions { display: flex; align-items: center; justify-content: space-between; gap: .75rem; }
      .form-list { display: grid; gap: .75rem; }
      .parse-button { margin: .65rem 0; }
      .paste-preview { margin: .5rem 0 1rem; padding: 1rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .paste-preview ul { margin: .5rem 0 1rem; padding-left: 1.25rem; }
      .ingredient-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .25rem .65rem; padding: .9rem; border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--mat-sys-corner-large); }
      .check-label { display: flex; align-items: center; gap: .5rem; min-height: 44px; }
      .step-fields { display: grid; grid-template-columns: auto 1fr auto; align-items: start; gap: .65rem; }
      .step-number { padding-top: .7rem; font-weight: 700; }
      .cancel-link { min-height: 48px; }
      .form-actions { justify-content: flex-end; padding: 1rem 0 3rem; }
      .message { color: var(--mat-sys-error); }
      .image-preview { display: block; width: min(100%, 28rem); max-height: 22rem; object-fit: cover; border-radius: .75rem; margin-top: .75rem; }
      .image-size { color: var(--mat-sys-on-surface-variant); }
      @media (max-width: 600px) { .two-columns, .ingredient-fields { grid-template-columns: 1fr; } }
    `,
  ],
})
export class RecipeEditorPage implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly recipes = inject(RecipeService);
  private readonly images = inject(ImageService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private draftKeyId = 'new';
  private existingImagePath: string | undefined;

  readonly categories = categoryOptions;
  readonly recipeId = signal<string | null>(null);
  readonly isEditing = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly pasteText = signal('');
  readonly pastePreview = signal<PasteIngredient[]>([]);
  readonly processedImage = signal<ProcessedImage | null>(null);
  readonly imagePreview = signal<string | null>(null);
  readonly imageMessage = signal('');
  readonly form = this.fb.group({
    title: ['', [Validators.required, Validators.maxLength(160)]],
    description: ['', Validators.maxLength(2000)],
    category: this.fb.control<RecipeCategory>('other', Validators.required),
    tags: [''],
    prepMinutes: this.fb.control<number | null>(null),
    cookMinutes: this.fb.control<number | null>(null),
    baseServings: [4, [Validators.required, Validators.min(1), Validators.max(100)]],
    ingredients: this.fb.array([this.createIngredientGroup()]),
    instructions: this.fb.array([this.createStepGroup()]),
    notes: ['', Validators.maxLength(4000)],
  });

  get ingredients(): FormArray { return this.form.controls.ingredients; }
  get instructions(): FormArray { return this.form.controls.instructions; }

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.draftKeyId = id;
      this.recipeId.set(id);
      this.isEditing.set(true);
      void this.loadRecipe(id).then(() => this.restoreDraft(id));
    } else {
      this.restoreDraft('new');
    }
    this.form.valueChanges.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.saveDraft());
  }

  ngOnDestroy(): void {
    const preview = this.imagePreview();
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeLeaving(event: BeforeUnloadEvent): void {
    if (this.form.dirty && !this.saving()) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  addIngredient(): void { this.ingredients.push(this.createIngredientGroup()); }
  removeIngredient(index: number): void { this.ingredients.removeAt(index); }
  addStep(): void { this.instructions.push(this.createStepGroup()); }
  removeStep(index: number): void { this.instructions.removeAt(index); }

  setPasteText(event: Event): void {
    this.pasteText.set((event.target as HTMLTextAreaElement).value);
    this.pastePreview.set([]);
  }

  previewIngredients(): void {
    this.pastePreview.set(
      this.pasteText().split(/\r?\n|;/).map((line) => parseIngredientLine(line)).filter((item) => item.name),
    );
  }

  confirmPaste(): void {
    for (const item of this.pastePreview()) {
      this.ingredients.push(this.createIngredientGroup({ ...item, scalable: true }));
    }
    this.pastePreview.set([]);
    this.pasteText.set('');
  }

  async selectImage(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    this.imageMessage.set('');
    try {
      const image = await this.images.process(file);
      const oldPreview = this.imagePreview();
      if (oldPreview?.startsWith('blob:')) URL.revokeObjectURL(oldPreview);
      this.processedImage.set(image);
      this.imagePreview.set(URL.createObjectURL(image.blob));
    } catch (error: unknown) {
      this.processedImage.set(null);
      this.imageMessage.set(error instanceof Error ? error.message : 'Снимката не може да се обработи.');
    }
  }

  formatBytes(size: number): string {
    return size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
  }

  async save(): Promise<void> {
    this.form.markAllAsTouched();
    if (this.form.invalid) {
      this.message.set('Попълнете задължителните полета и проверете стойностите.');
      return;
    }
    const authorUid = this.auth.currentUser()?.uid;
    if (!authorUid || !this.auth.isAuthorized()) {
      this.message.set('Нямате право да записвате рецепти.');
      return;
    }

    this.saving.set(true);
    this.message.set('');
    try {
      const raw = this.form.getRawValue();
      let draft: RecipeDraft = {
        title: (raw.title ?? '').trim(),
        description: (raw.description ?? '').trim() || undefined,
        category: raw.category ?? 'other',
        tags: (raw.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean),
        prepMinutes: raw.prepMinutes ?? undefined,
        cookMinutes: raw.cookMinutes ?? undefined,
        baseServings: raw.baseServings ?? 4,
        ingredients: raw.ingredients
          .filter((ingredient) => (ingredient.name ?? '').trim())
          .map((ingredient) => ({
            id: ingredient.id || createId(),
            name: (ingredient.name ?? '').trim(),
            amount: ingredient.amount,
            unit: (ingredient.unit ?? '').trim(),
            preparation: (ingredient.preparation ?? '').trim() || undefined,
            quantityText: (ingredient.quantityText ?? '').trim() || undefined,
            scalable: ingredient.scalable ?? true,
          })),
        instructions: raw.instructions
          .filter((step) => (step.instruction ?? '').trim())
          .map((step, index) => ({ id: step.id || createId(), order: index + 1, instruction: (step.instruction ?? '').trim() })),
        notes: (raw.notes ?? '').trim() || undefined,
        authorName: this.auth.currentUser()?.displayName ?? undefined,
      };

      const id = this.recipeId();
      let targetId = id;
      let uploadedPath: string | null = null;
      let documentSaved = false;
      try {
        const image = this.processedImage();
        if (image) {
          targetId ??= this.recipes.newId();
          uploadedPath = await this.images.upload(targetId, image.blob, !!this.existingImagePath);
          draft = { ...draft, imagePath: uploadedPath, imageAlt: draft.title };
        }
        if (id) await this.recipes.update(id, draft);
        else targetId = await this.recipes.createWithId(draft, authorUid, targetId ?? undefined);
        documentSaved = true;
        this.recipeId.set(targetId);

        if (id && uploadedPath && this.existingImagePath && uploadedPath !== this.existingImagePath) {
          try {
            await this.images.delete(this.existingImagePath);
          } catch {
            this.message.set('Рецептата е запазена, но старата снимка не можа да се изтрие.');
            return;
          }
        }
      } catch (error: unknown) {
        if (uploadedPath && !documentSaved) {
          try { await this.images.delete(uploadedPath); } catch { /* Leave cleanup failure for maintenance. */ }
        }
        throw error;
      }
      this.removeDraft();
      await this.router.navigate(['/recipes', targetId]);
    } catch (error: unknown) {
      this.message.set(error instanceof Error ? error.message : 'Рецептата не можа да се запази.');
    } finally {
      this.saving.set(false);
    }
  }

  private async loadRecipe(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const recipe = await this.recipes.getById(id);
      if (!recipe) {
        this.message.set('Рецептата не е намерена.');
        return;
      }
      this.form.patchValue({
        title: recipe.title,
        description: recipe.description ?? '',
        category: recipe.category,
        tags: recipe.tags.join(', '),
        prepMinutes: recipe.prepMinutes ?? null,
        cookMinutes: recipe.cookMinutes ?? null,
        baseServings: recipe.baseServings,
        notes: recipe.notes ?? '',
      });
      this.existingImagePath = recipe.imagePath;
      if (recipe.imagePath) {
        try { this.imagePreview.set(await this.images.downloadUrl(recipe.imagePath)); } catch { /* Editing stays available without a preview. */ }
      }
      this.ingredients.clear();
      recipe.ingredients.forEach((ingredient) => this.ingredients.push(this.createIngredientGroup(ingredient)));
      this.instructions.clear();
      recipe.instructions.forEach((step) => this.instructions.push(this.createStepGroup(step)));
    } catch (error: unknown) {
      this.message.set(error instanceof Error ? error.message : 'Рецептата не може да се зареди.');
    } finally {
      this.loading.set(false);
    }
  }

  private restoreDraft(key: string): void {
    try {
      const saved = localStorage.getItem(this.draftKey(key));
      if (!saved || !window.confirm('Намерена е локална чернова. Да я възстановя?')) return;
      const parsed = localDraftSchema.safeParse(JSON.parse(saved) as unknown);
      if (!parsed.success) {
        localStorage.removeItem(this.draftKey(key));
        return;
      }
      const draft = parsed.data;
      this.form.patchValue({
        title: draft.title, description: draft.description, category: draft.category, tags: draft.tags,
        prepMinutes: draft.prepMinutes, cookMinutes: draft.cookMinutes, baseServings: draft.baseServings ?? 4, notes: draft.notes,
      });
      this.ingredients.clear();
      draft.ingredients.forEach((ingredient) => this.ingredients.push(this.createIngredientGroup(ingredient)));
      this.instructions.clear();
      draft.instructions.forEach((step) => this.instructions.push(this.createStepGroup(step)));
      this.form.markAsDirty();
    } catch {
      // Local storage can be unavailable in private browsing; editing can continue without drafts.
    }
  }

  private saveDraft(): void {
    if (!this.form.dirty || this.saving() || typeof localStorage === 'undefined') return;
    try {
      localStorage.setItem(this.draftKey(this.draftKeyId), JSON.stringify(this.form.getRawValue()));
    } catch {
      this.message.set('Локалната чернова не можа да се запази.');
    }
  }

  private removeDraft(): void {
    if (typeof localStorage !== 'undefined') localStorage.removeItem(this.draftKey(this.draftKeyId));
  }

  private draftKey(id: string): string {
    return `family-recipes.recipe-draft.${id}`;
  }

  private createIngredientGroup(initial?: Partial<{ id: string; name: string; amount: number | null; unit: string; preparation: string; quantityText: string; scalable: boolean }>) {
    return this.fb.group({
      id: [initial?.id ?? createId()],
      name: [initial?.name ?? ''],
      amount: this.fb.control<number | null>(initial?.amount ?? null),
      unit: [initial?.unit ?? ''],
      preparation: [initial?.preparation ?? ''],
      quantityText: [initial?.quantityText ?? ''],
      scalable: [initial?.scalable ?? true],
    });
  }

  private createStepGroup(initial?: Partial<{ id: string; instruction: string }>) {
    return this.fb.group({ id: [initial?.id ?? createId()], instruction: [initial?.instruction ?? ''] });
  }
}

function createId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

function parseIngredientLine(line: string): PasteIngredient {
  const text = line.trim();
  const amountAndUnit = text.match(/^(\d+(?:[.,]\d+)?)\s*([^\s]*)\s+(.+)$/u);
  if (amountAndUnit) {
    return {
      amount: Number(amountAndUnit[1]?.replace(',', '.')),
      unit: amountAndUnit[2] ?? '',
      name: amountAndUnit[3]?.trim() ?? '',
      quantityText: '',
    };
  }
  const amountOnly = text.match(/^(\d+(?:[.,]\d+)?)\s+(.+)$/u);
  if (amountOnly) {
    return { amount: Number(amountOnly[1]?.replace(',', '.')), unit: '', name: amountOnly[2]?.trim() ?? '', quantityText: '' };
  }
  return { amount: null, unit: '', name: text, quantityText: '' };
}
