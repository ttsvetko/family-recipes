import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NetworkStatusService } from './core/network/network-status.service';
import { ImportPermissionService } from './core/auth/import-permission.service';
import { AuthService } from './core/auth/auth.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatListModule, MatSidenavModule, MatToolbarModule],
  template: `
    <mat-toolbar class="app-toolbar">
      <button mat-icon-button class="menu-button" type="button" (click)="toggleMenu()" [attr.aria-label]="menuOpen() ? 'Скрий менюто' : 'Отвори менюто'" aria-controls="main-drawer" [attr.aria-expanded]="menuOpen()"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">menu</mat-icon></button>
      <a class="site-name" routerLink="/"><img src="/icon.svg" width="30" height="30" alt="" />Рецепти</a>
      <span class="toolbar-spacer"></span>
      <div class="header-account">
        @if (auth.currentUser(); as user) {
          <mat-icon fontSet="material-symbols-outlined" aria-hidden="true">account_circle</mat-icon>
          <span class="account-name" [attr.title]="user.displayName || user.email || 'Профил'">{{ user.displayName || user.email || 'Профил' }}</span>
          <button mat-button type="button" [disabled]="signingOut()" (click)="signOut()" aria-label="Изход"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">logout</mat-icon><span class="account-action-label">Изход</span></button>
        } @else {
          <a mat-button routerLink="/login" aria-label="Вход"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">login</mat-icon><span class="account-action-label">Вход</span></a>
        }
      </div>
    </mat-toolbar>
    @if (!network.isOnline()) {
      <mat-toolbar class="offline-banner" role="status">Офлайн сте. Кешираните рецепти са достъпни; добавянето и редактирането изискват интернет.</mat-toolbar>
    }
    @if (signOutError()) { <p class="header-error" role="alert">{{ signOutError() }}</p> }
    <mat-sidenav-container class="app-container">
      <mat-sidenav #drawer id="main-drawer" [mode]="isMobile() ? 'over' : 'side'" [opened]="menuOpen()" (openedChange)="onMenuOpenedChange($event)" fixedInViewport [fixedTopGap]="isMobile() ? 56 : 64" role="navigation" aria-label="Основна навигация">
        <mat-nav-list>
          @for (link of links(); track link.path) {
            <a mat-list-item [routerLink]="link.path" routerLinkActive="header-link-active" [routerLinkActiveOptions]="activeOptions" ariaCurrentWhenActive="page" (click)="closeMobileMenu()">
              <mat-icon matListItemIcon fontSet="material-symbols-outlined">{{ link.icon }}</mat-icon>
              <span matListItemTitle>{{ link.title }}</span>
            </a>
          }
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content><router-outlet (activate)="scrollToTop()" /></mat-sidenav-content>
    </mat-sidenav-container>
    @if (isMobile() && !menuOpen()) {
      <nav class="bottom-nav" aria-label="Бърз достъп">
        @for (link of primary; track link.path) {
          <div class="destination">
            <a mat-icon-button [routerLink]="link.path" routerLinkActive="active" [routerLinkActiveOptions]="activeOptions" ariaCurrentWhenActive="page" [attr.aria-label]="link.title">
              <mat-icon fontSet="material-symbols-outlined">{{link.icon}}</mat-icon>
              <span class="destination-label">{{ link.short }}</span>
            </a>
          </div>
        }
      </nav>
    }
  `,
  styles: [`.offline-banner { min-height: 3rem; height: auto; padding: .65rem 1rem; justify-content: center; white-space: normal; text-align: center; background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); font-size: .9rem; font-weight: 650; line-height: 1.4; }`],
})
export class AppComponent {
  readonly activeOptions = { paths:'exact', queryParams:'ignored', fragment:'ignored', matrixParams:'ignored' } as const;
  readonly primary = [
    {path:'/', icon:'home', title:'Начало', short:'Начало'},
    {path:'/categories', icon:'grid_view', title:'Категории', short:'Категории'},
    {path:'/new', icon:'add_circle', title:'Нова рецепта', short:'Добави'},
    {path:'/favorites', icon:'favorite', title:'Любими рецепти', short:'Любими'},
    {path:'/shopping', icon:'shopping_cart', title:'Списък с покупки', short:'Покупки'},
  ];
  private readonly importPermission = inject(ImportPermissionService);
  readonly links = computed(() => [
    ...this.primary,
    ...(this.importPermission.allowed() ? [{path:'/import', icon:'auto_awesome', title:'Импорт от AI'}] : []),
    {path:'/mine', icon:'person', title:'Моите рецепти'},
    {path:'/settings', icon:'settings', title:'Настройки'},
  ]);
  readonly network = inject(NetworkStatusService);
  readonly auth = inject(AuthService);
  readonly signingOut = signal(false);
  readonly signOutError = signal('');
  readonly isMobile = signal(window.matchMedia('(max-width: 760px)').matches);
  readonly desktopMenuOpen = signal(this.loadMenuPreference());
  readonly mobileMenuOpen = signal(false);
  readonly menuOpen = computed(() => this.isMobile() ? this.mobileMenuOpen() : this.desktopMenuOpen());

  constructor() {
    inject(BreakpointObserver).observe('(max-width: 760px)').pipe(takeUntilDestroyed()).subscribe(result => {
      this.isMobile.set(result.matches);
      this.mobileMenuOpen.set(false);
    });
  }

  scrollToTop(): void { window.scrollTo(0, 0); }

  toggleMenu(): void {
    if (this.isMobile()) {
      this.mobileMenuOpen.update(open => !open);
    } else {
      this.desktopMenuOpen.update(open => !open);
      try { localStorage.setItem('family-recipes.menu-open', String(this.desktopMenuOpen())); }
      catch { /* Keep the preference for this session when storage is unavailable. */ }
    }
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  onMenuOpenedChange(open: boolean): void {
    if (this.isMobile()) this.mobileMenuOpen.set(open);
  }

  private loadMenuPreference(): boolean {
    try { return localStorage.getItem('family-recipes.menu-open') !== 'false'; }
    catch { return true; }
  }

  async signOut(): Promise<void> {
    this.signingOut.set(true);
    this.signOutError.set('');
    try { await this.auth.signOut(); }
    catch { this.signOutError.set('Изходът не бе успешен. Опитайте отново.'); }
    finally { this.signingOut.set(false); }
  }
}
