import { MatDialog, MatDialogModule, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { Component, computed, DestroyRef, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, firstValueFrom } from 'rxjs';
import { ImportSession, localDraftSchema, ImportDraft } from '../features/recipes/import-session';
import { AiImportComponent } from '../features/recipes/ai-import.component';
import { ImportWarningsComponent } from '../features/recipes/import-warnings.component';
import { reviewWarnings } from '../features/recipes/ai-import';
import { ImportPermissionService } from '../core/auth/import-permission.service';
import { AuthService } from '../core/auth/auth.service';
import { categoryOptions, RecipeCategory } from '../features/recipes/categories';
import { RecipeDraft, RecipeService } from '../features/recipes/recipe.service';
import { ImageService, ProcessedImage } from '../features/recipes/image.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

interface PasteIngredient {
  name: string;
  amount: number | null;
  unit: string;
  quantityText: string;
}

@Component({
  standalone: true,
  imports: [MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>{{ data.title }}</h2>
    <mat-dialog-content>{{ data.message }}</mat-dialog-content>
    <mat-dialog-actions>
      <button mat-button [mat-dialog-close]="false">Отказ</button>
      <button mat-flat-button [mat-dialog-close]="true">{{ data.action }}</button>
    </mat-dialog-actions>
  `,
})
class EditorConfirmation {
  readonly data = inject<{ title:string; message:string; action:string }>(MAT_DIALOG_DATA);
}

@Component({
  standalone: true,
  imports: [MatAutocompleteModule, ImportWarningsComponent, AiImportComponent, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  template: `
    <main class="page editor-page">
      <div class="editor-navigation">
        <a mat-stroked-button routerLink="/">
        <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">arrow_back</mat-icon>
        Към каталога
        </a>
        @if (!importMode && !isEditing() && importPermission.allowed()) {
          <a mat-button routerLink="/import"><mat-icon fontSet="material-symbols-outlined">auto_awesome</mat-icon>Импорт от AI</a>
        }
      </div>
      <header class="kitchen-banner"><h1>{{ importMode ? (reviewing() ? 'Преглед на рецептата' : 'Импорт от AI') : isEditing() ? 'Редакция на рецепта' : 'Нова рецепта' }}</h1></header>
      @if (loading()) { <p role="status">Зареждане…</p> }
      @else if (importMode && !canImport()) {
        <p role="alert">Нямате достъп до импорта с този профил.</p>
      } @else {
        @if (availableDraft(); as draft) {
          <mat-card class="draft-notice" appearance="outlined">
            <mat-card-content>
              Имате чернова за „{{ draft.title.trim() || 'Нова рецепта' }}“ на това устройство.
            </mat-card-content>
            <mat-card-actions>
              <button mat-button type="button" (click)="restoreDraft(draft)">Възстанови</button>
              <button mat-button type="button" (click)="discardDraft()">Изтрий черновата</button>
            </mat-card-actions>
          </mat-card>
        }
        @if (importMode) {
          @if (session; as progress) {
            @if (progress.storageError()) { <p role="alert">{{ progress.storageError() }}</p> }
            <app-ai-import [session]="progress" [hidden]="reviewing()" (selected)="applyImport($event)" (importAll)="importAll()" />
          }
        }
        @if (!importMode || reviewing()) {
        @if (activeIndex !== null) {
          <button mat-button type="button" [disabled]="saving()" (click)="backToImport()">Назад към импорта</button>
          @if (sourceWarnings().length) {
            <app-import-warnings title="Предупреждения от импорта" [messages]="sourceWarnings()" />
          }
        }
        <form [formGroup]="form" (ngSubmit)="save()" novalidate>
          <mat-card appearance="outlined">
            <mat-card-content>
              @if (imagePreview(); as preview) {
                <img class="image-preview" [src]="preview" [alt]="form.controls.title.value || 'Преглед на снимката'" />
              }
              @if (processedImage(); as image) {
                <p class="image-size">{{ image.width }}×{{ image.height }} px · {{ formatBytes(image.originalSize) }} → {{ formatBytes(image.optimizedSize) }} WebP</p>
              }
              @if (imageMessage()) { <p class="message" role="alert">{{ imageMessage() }}</p> }
              <input hidden #photo type="file" accept="image/webp,image/jpeg,image/png" (change)="selectImage($event)" />
              <button type="button" class="photo-action" [disabled]="processing() || saving()" mat-stroked-button (click)="photo.click()">
                <mat-icon fontSet="material-symbols-outlined">add_photo_alternate</mat-icon>
                {{imagePreview() ? 'Смени снимката' : 'Добави снимка'}}
              </button>
              <p class="image-size">JPEG, PNG или WebP до 20 MB</p>
              <mat-form-field appearance="outline"><mat-label>Име на рецептата</mat-label><input matInput formControlName="title" maxlength="160" required /><mat-error>Въведете име на рецептата.</mat-error></mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Кратко описание</mat-label><textarea matInput formControlName="description" rows="3" maxlength="2000"></textarea></mat-form-field>
              <div class="two-columns">
                <mat-form-field appearance="outline"><mat-label>Категория</mat-label><mat-select formControlName="category">@for (option of categories; track option.value) { <mat-option [value]="option.value">{{ option.label }}</mat-option> }</mat-select></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Тагове, разделени със запетая</mat-label><input matInput formControlName="tags" placeholder="постно, бързо" /></mat-form-field>
              </div>
              <div class="two-columns">
                <mat-form-field appearance="outline"><mat-label>Подготовка (минути)</mat-label><input matInput type="number" min="1" max="1440" formControlName="prepMinutes" /><mat-error>Въведете от 1 до 1440 минути.</mat-error></mat-form-field>
                <mat-form-field appearance="outline"><mat-label>Готвене (минути)</mat-label><input matInput type="number" min="1" max="1440" formControlName="cookMinutes" /><mat-error>Въведете от 1 до 1440 минути.</mat-error></mat-form-field>
              </div>
              <div class="two-columns">
              <mat-form-field appearance="outline">
                <mat-label>Трудност</mat-label>
                <mat-select formControlName="difficulty">
                  <mat-option>Без оценка</mat-option>
                  @for (level of levels; track level) { <mat-option [value]="level">{{level}}</mat-option> }
                </mat-select>
              </mat-form-field>
              <mat-form-field appearance="outline"><mat-label>Базови порции</mat-label><input matInput type="number" min="1" max="100" formControlName="baseServings" /><mat-error>Въведете от 1 до 100 порции.</mat-error></mat-form-field></div>
            </mat-card-content>
          </mat-card>
          <mat-card appearance="outlined">
            <mat-card-content>
              <h2><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">grocery</mat-icon>Съставки</h2>
              <details>
                <summary>Постави списък със съставки</summary>
                  <mat-form-field appearance="outline"><mat-label>Съставки (по една на ред)</mat-label><textarea matInput rows="4" [value]="pasteText()" (input)="setPasteText($event)" placeholder="200 г боб&#10;1 л вода&#10;сол на вкус"></textarea></mat-form-field>
                <button mat-stroked-button class="parse-button" type="button" [disabled]="!pasteText().trim()" (click)="previewIngredients()">Раздели и прегледай</button>
                @if (pastePreview().length > 0) {
                  <div class="paste-preview">
                    <p>Проверете резултата преди добавяне:</p>
                    <ul>@for (item of pastePreview(); track $index) { <li>{{ item.amount ?? item.quantityText }} {{ item.unit }} {{ item.name }}</li> }</ul>
                    <button mat-flat-button color="primary" type="button" (click)="confirmPaste()">Добави {{ pastePreview().length }} съставки</button>
                  </div>
                }
              </details>
              <div formArrayName="ingredients" class="form-list">
                @for (ingredient of ingredients.controls; track ingredient; let index = $index) {
                  <div class="ingredient-fields" [formGroupName]="index">
                    <mat-form-field appearance="outline"><mat-label>Име</mat-label><input matInput formControlName="name" maxlength="120" [required]="ingredient.value.amount != null || !!ingredient.value.quantityText || !!ingredient.value.unit || !!ingredient.value.preparation" /><mat-error>Въведете име до 120 знака.</mat-error></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>Количество</mat-label><input matInput type="number" min="0" step="any" formControlName="amount" /><mat-error>Въведете неотрицателно число.</mat-error></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>Мярка</mat-label><input matInput formControlName="unit" maxlength="40" [matAutocomplete]="units" placeholder="г, мл, бр." />
                      <mat-autocomplete #units="matAutocomplete">
                        @for (unit of measures; track unit) { <mat-option [value]="unit">{{unit}}</mat-option> }
                      </mat-autocomplete></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>Текстово количество</mat-label><input matInput formControlName="quantityText" maxlength="80" [required]="!!ingredient.value.name?.trim() && ingredient.value.amount == null" placeholder="на вкус" /><mat-error>Добавете количество или „на вкус“.</mat-error></mat-form-field>
                    <mat-form-field appearance="outline"><mat-label>Подготовка</mat-label><input matInput formControlName="preparation" maxlength="200" placeholder="нарязан" /></mat-form-field>
                    <mat-checkbox class="check-label" formControlName="scalable">Мащабира се</mat-checkbox>
                    <div class="row-actions">
                      <button mat-icon-button type="button" aria-label="Премести нагоре" [disabled]="index === 0" (click)="move(ingredients,index,-1)"><mat-icon fontSet="material-symbols-outlined">arrow_upward</mat-icon></button>
                      <button mat-icon-button type="button" aria-label="Премести надолу" [disabled]="index === ingredients.length - 1" (click)="move(ingredients,index,1)"><mat-icon fontSet="material-symbols-outlined">arrow_downward</mat-icon></button>
                    <button mat-button color="warn" type="button" (click)="removeIngredient(index)" aria-label="Премахни съставката">Премахни</button>
                    </div>
                  </div>
                }
              </div>
              <button mat-stroked-button type="button" (click)="addIngredient()">
                <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">add</mat-icon>
                Добави съставка
              </button>
            </mat-card-content>
          </mat-card>
          <mat-card appearance="outlined">
            <mat-card-content>
              <h2><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">skillet</mat-icon>Стъпки</h2>
              <div formArrayName="instructions" class="form-list">
                @for (step of instructions.controls; track step; let index = $index) {
                  <div class="step-fields" [formGroupName]="index">
                    <mat-form-field appearance="outline"><mat-label>Стъпка {{ index + 1 }}</mat-label><textarea matInput formControlName="instruction" maxlength="4000" rows="3"></textarea><mat-error>Въведете стъпка до 4000 знака.</mat-error></mat-form-field>
                    <div class="row-actions">
                      <button mat-icon-button type="button" aria-label="Премести нагоре" [disabled]="index === 0" (click)="move(instructions,index,-1)"><mat-icon fontSet="material-symbols-outlined">arrow_upward</mat-icon></button>
                      <button mat-icon-button type="button" aria-label="Премести надолу" [disabled]="index === instructions.length - 1" (click)="move(instructions,index,1)"><mat-icon fontSet="material-symbols-outlined">arrow_downward</mat-icon></button>
                    <button mat-icon-button type="button" (click)="removeStep(index)" [attr.aria-label]="'Премахни стъпка ' + (index + 1)">
                      <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">delete_outline</mat-icon>
                    </button>
                    </div>
                  </div>
                }
              </div>
              <button mat-stroked-button type="button" (click)="addStep()">
                <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">add</mat-icon>
                Добави стъпка
              </button>
            </mat-card-content>
          </mat-card>
          <mat-card appearance="outlined">
            <mat-card-content>
              <h2><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">photo_camera</mat-icon>Бележки</h2>
              <mat-form-field appearance="outline"><mat-label>Бележки</mat-label><textarea matInput formControlName="notes" rows="4" maxlength="4000"></textarea></mat-form-field>
            </mat-card-content>
          </mat-card>
          @if (message()) { <p class="message" role="alert">{{ message() }}</p> }
          @if (isEditing() && loaded()) {
            <button mat-button class="delete-recipe" type="button" [disabled]="saving()" (click)="deleteRecipe()">
              <mat-icon fontSet="material-symbols-outlined">delete_outline</mat-icon>Изтрий
            </button>
          }
          @if (!isEditing() || hasEdits()) {
            <div class="form-actions" [class.edit-actions]="isEditing()">
              @if (activeIndex !== null) {
                <button mat-button type="button" [disabled]="saving()" (click)="backToImport()">Към списъка</button>
              } @else {
                <a mat-button routerLink="/" [disabled]="saving() || processing()">Отказ</a>
              }
              <button mat-flat-button type="submit" [disabled]="saving() || processing()">
                {{ saving() ? 'Запазване…' : isEditing() ? 'Запази' : 'Запази рецептата' }}
              </button>
            </div>
          }
        </form>
        }
      }
    </main>
  `,
  styles: [
    `
      .editor-page { width: min(100% - 2rem, 54rem); margin: 0 auto; padding: 1.5rem 0 3rem; }
      .draft-notice { margin-bottom:1rem; }
      .draft-notice mat-card-actions { flex-wrap:wrap; }
      .editor-navigation { display:flex; flex-wrap:wrap; gap:.5rem; justify-content:space-between; }
      header.kitchen-banner { margin: 1.25rem 0; }
      .row-actions { display:flex; flex-wrap:wrap; grid-column:1/-1; justify-content:flex-end; }
      .photo-action { margin-block:.5rem; }
      .image-size { margin:0 0 1rem; font:var(--mat-sys-body-small); }
      h1 { margin: 0; overflow-wrap: anywhere; }
      form, .form-list { display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
      .form-list:not(:empty) { margin-bottom: 1rem; }
      mat-form-field, input[type=file] { width: 100%; min-width: 0; }
      label { display: grid; grid-template-columns: minmax(0, 1fr); gap: .5rem; }
      textarea { resize: vertical; }
      .two-columns { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 1rem; }
      h2 { display: flex; align-items: center; gap: .65rem; margin: .25rem 0 1.25rem; font-size: 1.25rem; font-weight: 700; }
      h2 mat-icon, summary { color: var(--mat-sys-primary); }
      summary { cursor: pointer; padding-block: .75rem; font-weight: 600; }
      details { margin-bottom: 1rem; padding-inline: .75rem; background: var(--mat-sys-surface-container-low); border-radius: var(--mat-sys-corner-medium); }
      details[open] summary { margin-bottom: .5rem; }
      .delete-recipe { justify-self:start; }
      .form-actions { display:flex; flex-wrap:wrap; align-items:center; justify-content:flex-end; gap:.75rem; padding-top:1rem; }
      form:has(.edit-actions) { padding-bottom:5rem; }
      .edit-actions {
        position:fixed;
        z-index:2;
        right:1rem;
        bottom:1rem;
        padding:.75rem 1rem;
        background:var(--mat-sys-surface-container);
        border-radius:var(--mat-sys-corner-medium);
        box-shadow:var(--mat-sys-level2);
      }
      @media (max-width:760px) {
        .edit-actions { inset-inline:0; bottom:var(--mobile-nav-space); border-radius:0; }
      }
      .paste-preview { margin: .5rem 0 1rem; padding: 1rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .paste-preview ul { margin: .5rem 0 1rem; padding-left: 1.25rem; }
      .ingredient-fields { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: .25rem .65rem; padding: .9rem; border: 1px solid var(--mat-sys-outline-variant); border-radius: var(--mat-sys-corner-large); }
      .check-label { display: flex; align-items: center; gap: .5rem; min-height: 44px; }
      .step-fields { display: grid; grid-template-columns: minmax(0, 1fr); align-items: start; gap: .65rem; }

      .message { color: var(--mat-sys-error); }
      .image-preview { display: block; width: min(100%, 28rem); max-height: 22rem; object-fit: cover; border-radius: var(--mat-sys-corner-medium); margin-top: .75rem; }
      .image-size { color: var(--mat-sys-on-surface-variant); }
      @media (max-width: 600px) { .editor-page { width: calc(100% - 1rem); } .two-columns, .ingredient-fields { grid-template-columns: minmax(0, 1fr); } .ingredient-fields { padding: .75rem; } }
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
  private readonly draftOwner = this.auth.currentUser()?.uid;
  private readonly draftRecipeId = this.route.snapshot.paramMap.get('id');
  private readonly pendingDraft = signal<ImportDraft | null>(null);
  readonly availableDraft = computed(() => this.ownsDraft() ? this.pendingDraft() : null);
  private existingImagePath: string | undefined;

  readonly importPermission = inject(ImportPermissionService);
  readonly importMode = this.route.snapshot.data['aiImport'] === true;
  private readonly importUserId = this.importMode ? this.draftOwner : undefined;
  private readonly draftKey = this.importMode
    ? 'family-recipes.recipe-draft.import.' + this.importUserId
    : 'family-recipes.recipe-draft.v2.' + JSON.stringify([this.draftOwner, this.draftRecipeId]);
  readonly importedBy = signal<string | null>(null);
  readonly reviewing = signal(false);
  readonly sourceWarnings = signal<string[]>([]);
  readonly canImport = computed(() => !!this.importUserId && this.auth.isAuthorized()
    && this.importUserId === this.auth.currentUser()?.uid);

  readonly session = this.importUserId ? new ImportSession(this.importUserId) : null;
  activeIndex: number | null = null;

  async importAll(): Promise<void> {
    const session = this.session;
    const user = this.auth.currentUser();
    if (!session || !user || !this.canImport() || this.reviewing() || session.busy()) return;
    const remaining = session.rows().length - session.saved();
    const warning = 'Включени са и черновите и рецептите с предупреждения, дори ако липсват стъпки. Вече записаните ще бъдат пропуснати.';
    if (!remaining || !window.confirm(`Да запазя оставащите рецепти в каталога (брой: ${remaining})?\n\n${warning}`)) return;
    await session.importRemaining(
      draft => this.recipes.create({ ...draft, authorName: user.displayName ?? undefined }, user.uid),
      () => !this.destroyRef.destroyed && this.canImport(),
      createId,
    );
  }

  backToImport(): void {
    if (this.saving()) return;
    if (this.processedImage() && !window.confirm('Снимката няма да се запази в черновата. Да продължа ли?')) return;
    this.saveDraft();
    this.closeReview();
  }

  private closeReview(): void {
    this.activeIndex = null;
    this.recipeId.set(null);
    this.importedBy.set(null);
    this.form.markAsPristine();
    this.reviewing.set(false);
    window.scrollTo(0, 0);
  }

  applyImport(index: number): void {
    const item = this.session?.batch()?.recipes[index];
    const row = this.session?.rows()[index];
    if (!this.canImport() || this.saving() || !item || !row || row.saved) return;
    this.activeIndex = index;
    const preview = this.imagePreview();
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
    this.imagePreview.set(null);
    this.processedImage.set(null);
    this.imageMessage.set('');
    this.pasteText.set('');
    this.pastePreview.set([]);
    this.message.set('');
    this.sourceWarnings.set(reviewWarnings(item));
    this.importedBy.set(this.importUserId ?? null);
    this.reviewing.set(true);
    window.scrollTo(0, 0);
    if (row.draft) {
      this.fillDraft(row.draft);
      return;
    }
    this.form.patchValue({
      title: item.title, description: item.description ?? '', category: item.category,
      tags: item.tags.join(', '), prepMinutes: item.prepMinutes ?? null,
      difficulty: null,
      cookMinutes: item.cookMinutes ?? null, baseServings: item.baseServings, notes: item.notes ?? '',
    });
    this.ingredients.clear();
    item.ingredients.forEach(ingredient => this.ingredients.push(this.createIngredientGroup(ingredient)));
    this.instructions.clear();
    item.instructions.forEach(step => this.instructions.push(this.createStepGroup(step)));
    this.form.markAsDirty();
    this.form.markAllAsTouched();
    this.saveDraft();
  }

  readonly categories = categoryOptions;
  readonly recipeId = signal<string | null>(null);
  readonly isEditing = signal(false);
  readonly loading = signal(false);
  readonly saving = signal(false);
  readonly message = signal('');
  readonly pasteText = signal('');
  readonly pastePreview = signal<PasteIngredient[]>([]);
  readonly processedImage = signal<ProcessedImage | null>(null);
  private readonly fieldsChanged = signal(false);
  readonly hasEdits = computed(() => this.loaded() && (this.fieldsChanged() || !!this.processedImage()));
  readonly imagePreview = signal<string | null>(null);
  readonly imageMessage = signal('');
  private readonly dialog = inject(MatDialog);
  readonly loaded = signal(false);
  readonly processing = signal(false);
  readonly levels = ['Лесна','Средна','Трудна'] as const;
  readonly measures = ['г','кг','мл','л','бр.','ч.л.','с.л.','ч.ч.','щипка','връзка'];
  readonly form = this.fb.group({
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

  get ingredients(): FormArray { return this.form.controls.ingredients; }
  get instructions(): FormArray { return this.form.controls.instructions; }

  ngOnInit(): void {
    const id = this.draftRecipeId;
    if (id) {
      this.recipeId.set(id);
      this.isEditing.set(true);
      void this.loadRecipe(id).then(() => {
        if (!this.loaded() || this.destroyRef.destroyed) return;
        // FormGroup.dirty stays true even after the user restores the original values.
        const original = JSON.stringify(this.form.getRawValue());
        this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          const changed = JSON.stringify(this.form.getRawValue()) !== original;
          if (!changed && this.fieldsChanged()) this.removeDraft();
          this.fieldsChanged.set(changed);
        });
        this.findDraft();
      });
    } else {
      if (!this.session?.batch()) this.findDraft();
    }
    this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      if (this.form.dirty) this.pendingDraft.set(null);
    });
    this.form.valueChanges.pipe(debounceTime(350), takeUntilDestroyed(this.destroyRef)).subscribe(() => this.saveDraft());
  }

  ngOnDestroy(): void {
    if (this.activeIndex !== null) this.saveDraft();
    const preview = this.imagePreview();
    if (preview?.startsWith('blob:')) URL.revokeObjectURL(preview);
  }

  @HostListener('window:beforeunload', ['$event'])
  warnBeforeLeaving(event: BeforeUnloadEvent): void {
    if (this.session?.busy()) {
      event.preventDefault();
      event.returnValue = '';
      return;
    }
    this.saveDraft();
    if (this.hasUnsavedChanges() && !this.saving() && (this.activeIndex === null || this.processedImage() || this.session?.storageError())) {
      event.preventDefault();
      event.returnValue = '';
    }
  }

  private hasUnsavedChanges(): boolean {
    return this.form.dirty && (!this.isEditing() || this.hasEdits());
  }

  async canLeave(): Promise<boolean> {
    if (this.session?.busy() || this.saving() || this.processing()) return false;
    if (!this.hasUnsavedChanges()) return true;
    const leave = await firstValueFrom(this.dialog.open(EditorConfirmation, {data: {
      title:'Незаписани промени', message:'Да напуснете ли формата? Избраната снимка няма да се запази в черновата.', action:'Напусни'
    }}).afterClosed());
    if (leave) this.saveDraft();
    return !!leave;
  }

  async deleteRecipe(): Promise<void> {
    const id = this.recipeId();
    if (!id || !this.loaded() || this.saving()) return;
    const confirmed = await firstValueFrom(this.dialog.open(EditorConfirmation, {data: {
      title:'Изтриване на рецепта', message:'Да изтриете ли „' + this.form.controls.title.value + '“ за всички?', action:'Изтрий'
    }}).afterClosed());
    if (!confirmed) return;
    this.saving.set(true);
    try {
      await this.recipes.delete(id);
      this.form.markAsPristine();
      this.removeDraft();
      if (this.existingImagePath?.startsWith('recipe-images/' + id + '/')) {
        try { await this.images.delete(this.existingImagePath); }
        catch { this.message.set('Рецептата е изтрита, но снимката остана в хранилището.'); this.loaded.set(false); return; }
      }
      this.saving.set(false);
      await this.router.navigate(['/']);
    } catch { this.message.set('Рецептата не можа да се изтрие.'); }
    finally { this.saving.set(false); }
  }

  move(rows: FormArray, index: number, offset: number): void {
    const target = index + offset;
    if (target < 0 || target >= rows.length) return;
    const row = rows.at(index);
    rows.removeAt(index);
    rows.insert(target, row);
    rows.markAsDirty();
  }

  addIngredient(): void { this.form.markAsDirty(); this.ingredients.push(this.createIngredientGroup()); }
  removeIngredient(index: number): void { this.form.markAsDirty(); this.ingredients.removeAt(index); }
  addStep(): void { this.form.markAsDirty(); this.instructions.push(this.createStepGroup()); }
  removeStep(index: number): void { this.form.markAsDirty(); this.instructions.removeAt(index); }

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
    this.form.markAsDirty();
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
      this.processing.set(true);
      const image = await this.images.process(file);
      this.form.markAsDirty();
      const oldPreview = this.imagePreview();
      if (oldPreview?.startsWith('blob:')) URL.revokeObjectURL(oldPreview);
      this.processedImage.set(image);
      this.imagePreview.set(URL.createObjectURL(image.blob));
    } catch (error: unknown) {
      this.imageMessage.set(error instanceof Error ? error.message : 'Снимката не може да се обработи.');
    } finally { this.processing.set(false); }
  }

  formatBytes(size: number): string {
    return size < 1024 * 1024 ? `${Math.round(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`;
  }

  async save(): Promise<void> {
    if (this.processing() || (this.isEditing() && !this.hasEdits())) return;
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

    if (this.importedBy() && (!this.canImport() || this.importedBy() !== authorUid)) {
      this.message.set('Нямате право на импорт от AI с този профил.');
      return;
    }
    if (this.saving()) return;
    if (this.activeIndex !== null) this.saveDraft();
    this.saving.set(true);
    this.message.set('');
    try {
      const raw = this.form.getRawValue();
      let draft: RecipeDraft = {
        ...(this.importedBy() ? { aiImported: true } : {}),
        title: (raw.title ?? '').trim(),
        description: (raw.description ?? '').trim() || undefined,
        category: raw.category ?? 'other',
        tags: (raw.tags ?? '').split(',').map((tag) => tag.trim()).filter(Boolean),
        prepMinutes: raw.prepMinutes ?? undefined,
        cookMinutes: raw.cookMinutes ?? undefined,
        difficulty: raw.difficulty ?? undefined,
        baseServings: raw.baseServings ?? undefined,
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

        if (id && uploadedPath && this.existingImagePath?.startsWith('recipe-images/' + id + '/') && uploadedPath !== this.existingImagePath) {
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
      if (this.activeIndex !== null && this.session && targetId) {
        this.session.update(this.activeIndex, { saved: { id: targetId, title: draft.title } });
        this.closeReview();
        return;
      }
      this.form.markAsPristine();
      this.removeDraft();
      this.saving.set(false);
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
        difficulty: recipe.difficulty ?? null,
        baseServings: recipe.baseServings ?? null,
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
      this.loaded.set(true);
    } catch (error: unknown) {
      this.message.set(error instanceof Error ? error.message : 'Рецептата не може да се зареди.');
    } finally {
      this.loading.set(false);
    }
  }

  private ownsDraft(): boolean {
    return !!this.draftOwner && this.auth.isAuthorized() && this.auth.currentUser()?.uid === this.draftOwner;
  }

  private findDraft(): void {
    if (!this.ownsDraft()) return;
    try {
      const saved = localStorage.getItem(this.draftKey);
      if (!saved) return;
      const data = JSON.parse(saved);
      if (!this.importMode && (data?.ownerUid !== this.draftOwner || data?.recipeId !== this.draftRecipeId)) return;
      const parsed = localDraftSchema.safeParse(data);
      if (!parsed.success) return;
      const draft = parsed.data;
      if ((draft.importedBy ?? null) !== (this.importUserId ?? null)) return;
      // Photos are not persisted. A photo-only edit leaves no fields to restore.
      const current = this.form.getRawValue();
      if (JSON.stringify({ ...current, importedBy: this.importedBy() }) === JSON.stringify({ ...current, ...draft })) return;
      this.pendingDraft.set(draft);
    } catch {
      // Invalid JSON or unavailable local storage should never block editing.
    }
  }

  restoreDraft(draft: ImportDraft): void {
    if (this.availableDraft() !== draft) return;
    this.pendingDraft.set(null);
    this.importedBy.set(draft.importedBy ?? null);
    this.reviewing.set(this.importMode);
    this.fillDraft(draft);
  }

  discardDraft(): void {
    if (!this.availableDraft()) return;
    this.removeDraft();
    this.pendingDraft.set(null);
  }

  private fillDraft(draft: ImportDraft): void {
    this.form.patchValue({
      title: draft.title, description: draft.description, category: draft.category, tags: draft.tags,
      difficulty: draft.difficulty ?? null,
      prepMinutes: draft.prepMinutes, cookMinutes: draft.cookMinutes, baseServings: draft.baseServings, notes: draft.notes,
    });
    this.ingredients.clear();
    draft.ingredients.forEach((ingredient) => this.ingredients.push(this.createIngredientGroup(ingredient)));
    this.instructions.clear();
    draft.instructions.forEach((step) => this.instructions.push(this.createStepGroup(step)));
    this.form.markAsDirty();
  }

  private saveDraft(): void {
    if (!this.ownsDraft() || !this.hasUnsavedChanges() || this.saving()) return;
    if (this.activeIndex !== null && this.session) {
      const draft = localDraftSchema.safeParse({ ...this.form.getRawValue(), importedBy: this.importedBy() });
      if (draft.success) this.session.update(this.activeIndex, { draft: draft.data });
      else this.session.storageError.set('Черновата не може да бъде запазена.');
      return;
    }
    if (this.importMode && !this.reviewing()) return;
    try {
      localStorage.setItem(this.draftKey, JSON.stringify({
        ...this.form.getRawValue(),
        ownerUid: this.draftOwner,
        recipeId: this.draftRecipeId,
        importedBy: this.importedBy(),
      }));
    } catch {
      this.message.set('Локалната чернова не можа да се запази.');
    }
  }

  private removeDraft(): void {
    try { localStorage.removeItem(this.draftKey); }
    catch { /* The remote operation has already completed. */ }
  }

  private createIngredientGroup(initial?: Partial<{ id: string; name: string; amount: number | null; unit: string; preparation: string; quantityText: string; scalable: boolean }>) {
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

  private createStepGroup(initial?: Partial<{ id: string; instruction: string }>) {
    return this.fb.group({ id: [initial?.id ?? createId()], instruction: [initial?.instruction ?? '', Validators.maxLength(4000)] });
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
