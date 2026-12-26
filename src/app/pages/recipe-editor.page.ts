import {recordIssue} from '../core/diagnostics';
import {saveRecipe} from '../features/recipe-editor/save-recipe';
import { RecipeFormFactory, createId } from '../features/recipe-editor/recipe-form';
import { ConfirmationDialogComponent } from '../design-system/components/confirmation-dialog/confirmation-dialog.component';
import { localDraftSchema, type LocalDraft as ImportDraft } from '../domain/recipes/local-draft';
import { MatDialog } from '@angular/material/dialog';
import { MatAutocompleteModule } from '@angular/material/autocomplete';
import { Component, computed, DestroyRef, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { FormArray, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { debounceTime, firstValueFrom } from 'rxjs';
import { ImportSession } from '../features/recipes/import-session';
import { AiImportComponent } from '../features/recipes/ai-import.component';
import { ImportWarningsComponent } from '../features/recipes/import-warnings.component';
import { reviewWarnings } from '../features/recipes/ai-import';
import { ImportPermissionService } from '../core/auth/import-permission.service';
import { RecipePermissionsService } from '../core/auth/recipe-permissions.service';
import { AuthService } from '../core/auth/auth.service';
import type { Recipe } from '../domain/recipes/recipe.model';
import { categoryOptions } from '../domain/recipes/categories';
import { RecipeDraft, RecipeService } from '../data-access/recipes/recipe.service';
import { ImageService, ImagePaths, ProcessedImage } from '../data-access/images/image.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';

import {parseIngredientLine,type PasteIngredient} from '../features/recipe-editor/parse-ingredient';
import {EditorDraftStore} from '../features/recipe-editor/editor-draft-store';

@Component({
  standalone: true,
  imports: [MatAutocompleteModule, ImportWarningsComponent, AiImportComponent, ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatCheckboxModule, MatFormFieldModule, MatIconModule, MatInputModule, MatSelectModule],
  templateUrl: './recipe-editor.page.html',
  styleUrl: './recipe-editor.page.scss',
})
export class RecipeEditorPage implements OnInit, OnDestroy {
  private readonly factory = new RecipeFormFactory(inject(FormBuilder));
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly recipes = inject(RecipeService);
  private readonly images = inject(ImageService);
  readonly permissions = inject(RecipePermissionsService);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly draftOwner = this.auth.currentUser()?.uid;
  private readonly draftRecipeId = this.route.snapshot.paramMap.get('id');
  private readonly pendingDraft = signal<ImportDraft | null>(null);
  readonly availableDraft = computed(() => this.ownsDraft() ? this.pendingDraft() : null);
  private readonly editingRecipe = signal<Recipe | null>(null);
  readonly canEdit = computed(() => {
    const recipe = this.editingRecipe();
    return this.ownsDraft() && !!recipe && this.permissions.canEditRecipe(recipe);
  });
  readonly canDelete = computed(() => {
    const recipe = this.editingRecipe();
    return this.ownsDraft() && !!recipe && this.permissions.canDeleteRecipe(recipe);
  });
  private existingImages: ImagePaths | undefined;

  readonly importPermission = inject(ImportPermissionService);
  readonly importMode = this.route.snapshot.data['aiImport'] === true;
  private readonly importUserId = this.importMode ? this.draftOwner : undefined;
  readonly drafts = new EditorDraftStore(this.draftOwner,this.draftRecipeId,this.importMode);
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
    item.ingredients.forEach(ingredient => this.ingredients.push(this.factory.createIngredientGroup(ingredient)));
    this.instructions.clear();
    item.instructions.forEach(step => this.instructions.push(this.factory.createStepGroup(step)));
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
  private original = '';
  private readonly fieldsChanged = signal(false);
  readonly hasEdits = computed(() => this.loaded() && (this.fieldsChanged() || !!this.processedImage()));
  readonly imagePreview = signal<string | null>(null);
  readonly imageMessage = signal('');
  private readonly dialog = inject(MatDialog);
  readonly loaded = signal(false);
  readonly processing = signal(false);
  readonly levels = this.factory.levels;
  readonly measures = ['г','кг','мл','л','бр.','ч.л.','с.л.','ч.ч.','щипка','връзка'];
  readonly form = this.factory.build();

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
        this.original = JSON.stringify(this.form.getRawValue());
        this.form.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
          const changed = JSON.stringify(this.form.getRawValue()) !== this.original;
          if (!changed && this.fieldsChanged()) this.drafts.remove();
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

  @HostListener('window:before-app-update', ['$event'])
  protectEdits(event: Event): void {
    if (this.session || this.saving() || this.processing() || this.processedImage() || this.hasUnsavedChanges()) {
      event.preventDefault();
    }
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
    const leave = await firstValueFrom(this.dialog.open(ConfirmationDialogComponent, {data: {
      title:'Незаписани промени', message:'Да напуснете ли формата? Избраната снимка няма да се запази в черновата.', action:'Напусни'
    }}).afterClosed());
    if (leave) this.saveDraft();
    return !!leave;
  }

  async deleteRecipe(): Promise<void> {
    const id = this.recipeId();
    if (!id || !this.loaded() || this.saving() || !this.canDelete()) return;
    const warning = this.editingRecipe()?.authorUid === this.draftOwner ? '' : 'Това е рецепта на друг потребител. ';
    const confirmed = await firstValueFrom(this.dialog.open(ConfirmationDialogComponent, {data: {
      title:'Изтриване на рецепта', message:warning + 'Да изтриете ли „' + this.form.controls.title.value + '“ за всички?', action:'Изтрий'
    }}).afterClosed());
    if (!confirmed || !this.canDelete()) return;
    this.saving.set(true);
    try {
      if (this.existingImages && !this.permissions.isAdmin()) await this.recipes.reserveImages(id,this.draftOwner!);
      await this.recipes.delete(id);
      this.form.markAsPristine();
      this.drafts.remove();
      if (this.existingImages) {
        try { await this.images.delete(id,this.existingImages); }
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

  addIngredient(): void { this.form.markAsDirty(); this.ingredients.push(this.factory.createIngredientGroup()); }
  removeIngredient(index: number): void { this.form.markAsDirty(); this.ingredients.removeAt(index); }
  addStep(): void { this.form.markAsDirty(); this.instructions.push(this.factory.createStepGroup()); }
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
      this.ingredients.push(this.factory.createIngredientGroup({ ...item, scalable: true }));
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
    if (!authorUid || !this.ownsDraft() || !(this.isEditing() ? this.canEdit() : this.permissions.canCreateRecipe())) {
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
      const draft: RecipeDraft = {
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
      const result = await saveRecipe(this.recipes,this.images,id,draft,authorUid,this.processedImage() ?? undefined,this.existingImages,this.permissions.isAdmin());
      const targetId = result.id;
      this.recipeId.set(targetId);
      if (result.uploaded) this.existingImages = result.uploaded;
      if (result.cleanupFailed) {
        this.original = JSON.stringify(this.form.getRawValue());
        this.fieldsChanged.set(false);
        this.form.markAsPristine();
        this.drafts.remove();
        this.processedImage.set(null);
        this.message.set('Рецептата е запазена, но старата снимка не можа да се изтрие.');
        return;
      }
      if (this.activeIndex !== null && this.session && targetId) {
        this.session.update(this.activeIndex, { saved: { id: targetId, title: draft.title } });
        this.closeReview();
        return;
      }
      this.form.markAsPristine();
      this.drafts.remove();
      this.saving.set(false);
      await this.router.navigate(['/recipes', targetId]);
    } catch (error: unknown) {
      recordIssue('запис');
      this.message.set(error instanceof Error ? error.message : 'Рецептата не можа да се запази.');
    } finally {
      this.saving.set(false);
    }
  }

  private async loadRecipe(id: string): Promise<void> {
    this.loading.set(true);
    try {
      const recipe = await this.recipes.getById(id,true);
      if (!recipe) {
        this.message.set('Рецептата не е намерена.');
        return;
      }
      this.editingRecipe.set(recipe);
      if (!this.canEdit()) {
        this.message.set('Само авторът или администратор може да редактира тази рецепта.');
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
      this.existingImages = recipe.imagePath ? {
        imagePath: recipe.imagePath, imageCardPath: recipe.imageCardPath, imageThumbPath: recipe.imageThumbPath,
      } : undefined;
      if (recipe.imagePath) {
        try { this.imagePreview.set(await this.images.downloadUrl(recipe.imageCardPath ?? recipe.imagePath)); } catch { /* Editing stays available without a preview. */ }
      }
      this.ingredients.clear();
      recipe.ingredients.forEach((ingredient) => this.ingredients.push(this.factory.createIngredientGroup(ingredient)));
      this.instructions.clear();
      recipe.instructions.forEach((step) => this.instructions.push(this.factory.createStepGroup(step)));
      this.loaded.set(true);
    } catch (error: unknown) {
      this.message.set(error instanceof Error ? error.message : 'Рецептата не може да се зареди.');
    } finally {
      this.loading.set(false);
    }
  }

  ownsDraft(): boolean {
    return !!this.draftOwner && this.auth.isAuthorized() && this.auth.currentUser()?.uid === this.draftOwner;
  }

  private findDraft(): void {
    if (!this.ownsDraft()) return;
    const draft=this.drafts.read();
    if(!draft)return;
    const current=this.form.getRawValue();
    if(JSON.stringify({...current,importedBy:this.importedBy()}) !== JSON.stringify({...current,...draft})) {
      this.pendingDraft.set(draft);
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
    this.drafts.remove();
    this.pendingDraft.set(null);
  }

  private fillDraft(draft: ImportDraft): void {
    this.form.patchValue({
      title: draft.title, description: draft.description, category: draft.category, tags: draft.tags,
      difficulty: draft.difficulty ?? null,
      prepMinutes: draft.prepMinutes, cookMinutes: draft.cookMinutes, baseServings: draft.baseServings, notes: draft.notes,
    });
    this.ingredients.clear();
    draft.ingredients.forEach((ingredient) => this.ingredients.push(this.factory.createIngredientGroup(ingredient)));
    this.instructions.clear();
    draft.instructions.forEach((step) => this.instructions.push(this.factory.createStepGroup(step)));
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
    this.drafts.write({...this.form.getRawValue(),importedBy:this.importedBy()});
  }
}
