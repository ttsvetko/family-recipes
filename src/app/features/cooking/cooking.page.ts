import { viewChild, ElementRef, Component, inject, signal, HostListener, ChangeDetectionStrategy } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { RecipeService } from '../../data-access/recipes/recipe.service';
import type { Recipe } from '../../domain/recipes/recipe.model';
import { TimerAlert } from './timer-alert';
import { StepProgress } from './step-progress';
import { CookingSession } from './cooking-session';

@Component({
  standalone: true, imports:[RouterLink], changeDetection: ChangeDetectionStrategy.OnPush,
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
  readonly editing = signal(false);
  readonly invalid = signal(false);
  private readonly alert = new TimerAlert();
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
      this.display.set(this.clock.display);
      void this.visible();
    }).catch(() => this.message.set('Рецептата не може да се зареди.'));
  }

  toggleTimer() {
    if (this.clock.deadline) {
      this.tick();
      this.clock.pause();
    } else {
      if (!this.clock.remaining) this.clock.reset();
      this.alert.prepare();
      this.clock.start();
    }
    this.save();
  }

  setTime(minutes: number, seconds: number) {
    const total = minutes * 60 + seconds;
    if (!Number.isInteger(minutes) || !Number.isInteger(seconds) || minutes < 0 ||
        seconds < 0 || seconds > 59 || total < 1 || total > 86400) {
      this.invalid.set(true);
      return;
    }
    this.clock.reset(total);
    this.editing.set(false);
    this.invalid.set(false);
    this.save();
  }

  tick() {
    const running = !!this.clock.deadline;
    this.clock.tick();
    if (running && !this.clock.remaining) this.alert.finish();
    this.display.set(this.clock.display);
  }

  save() {
    this.tick();
    const step = this.recipe()?.instructions[this.index()]?.id;
    if (!step) return;
    this.session.save(step);
  }

  @HostListener('window:before-app-update', ['$event'])
  protectTimer(event: Event): void {
    if (this.clock.deadline) event.preventDefault();
  }

  canLeave() {
    return !this.clock.deadline || confirm('Таймерът ще бъде поставен на пауза. Изход?');
  }

  @HostListener('document:visibilitychange')
  async visible() {
    this.tick();
    this.alert.notifyIfVisible();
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
    this.alert.close();
    this.clock.pause();
    this.save();
    void this.lock?.release().catch(() => {});
    if (document.fullscreenElement) this.fullscreen();
  }
}
