import { viewChild, ElementRef, Component, inject, signal, HostListener, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RecipeService } from '../../data-access/recipes/recipe.service';
import type { Recipe } from '../../domain/recipes/recipe.model';
import { RecipeCoverComponent } from '../../shared/recipes/recipe-cover/recipe-cover.component';
import { StepProgress } from './step-progress';
import { CookingSession } from './cooking-session';

@Component({
  standalone: true, imports:[RouterLink,RecipeCoverComponent], changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl:'./cooking.page.html', styleUrl:'./cooking.page.scss'
})
export class CookingPage {
  readonly id = inject(ActivatedRoute).snapshot.paramMap.get('id')!;
  readonly progress = new StepProgress(this.id);
  readonly recipe = signal<Recipe|null>(null);
  readonly message = signal('Зареждане…');
  readonly index = signal(0);
  private readonly session = new CookingSession(this.id);
  readonly clock = this.session.clock;
  readonly display = signal(this.clock.display);
  readonly awake = signal(false);
  private lock?: WakeLockSentinel;
  private active = true;
  private pending = false;
  private readonly interval = setInterval(() => this.tick(), 500);

  private readonly screen=viewChild.required<ElementRef<HTMLElement>>('screen');
  ngAfterViewInit() {
    this.screen().nativeElement.focus();
  }

  constructor() {
    void inject(RecipeService).getById(this.id).then(recipe => {
      if (!this.active) return;
      if (!recipe?.instructions.length) { this.message.set('Няма достъпни стъпки.'); return; }
      this.recipe.set(recipe);
      this.index.set(this.session.restore(recipe.instructions));
      void this.visible();
    }).catch(() => this.message.set('Рецептата не може да се зареди.'));
  }

  tick() {
    this.clock.tick();
    this.display.set(this.clock.display);
  }

  save() {
    this.tick();
    const step = this.recipe()?.instructions[this.index()]?.id;
    if (!step) return;
    this.session.save(step);
  }

  canLeave() {
    return !this.clock.deadline || confirm('Таймерът ще бъде поставен на пауза. Изход?');
  }

  @HostListener('document:visibilitychange')
  async visible() {
    this.tick();
    if (!this.active || document.hidden || this.pending || this.lock || !navigator.wakeLock) return;
    this.pending = true;
    try {
      const lock = await navigator.wakeLock.request('screen');
      if (!this.active || document.hidden) { await lock.release(); return; }
      this.lock = lock;
      this.awake.set(true);
      lock.addEventListener('release', () => {this.lock = undefined; this.awake.set(false);});
    } catch { this.awake.set(false); }
    finally { this.pending = false; }
  }

  fullscreen() {
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
    else void document.documentElement.requestFullscreen?.().catch(() => {});
  }

  ngOnDestroy() {
    this.active = false;
    clearInterval(this.interval);
    this.clock.pause();
    this.save();
    void this.lock?.release().catch(() => {});
    if (document.fullscreenElement) this.fullscreen();
  }
}
