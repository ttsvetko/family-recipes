import { Component, inject, signal } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NetworkStatusService } from './core/network/network-status.service';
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
      <button mat-icon-button class="mobile-menu-button" type="button" (click)="drawer.toggle()" aria-label="Отвори менюто" aria-controls="main-drawer" [attr.aria-expanded]="drawer.opened"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">menu</mat-icon></button>
      <a class="site-name" routerLink="/"><img src="/icon.svg" width="30" height="30" alt="" />Рецепти</a>
      <nav class="desktop-navigation" aria-label="Основна навигация">
        <a mat-button routerLink="/" routerLinkActive="header-link-active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">menu_book</mat-icon>Рецепти</a>
        <a mat-button routerLink="/shopping" routerLinkActive="header-link-active" ariaCurrentWhenActive="page"><mat-icon fontSet="material-symbols-outlined" aria-hidden="true">shopping_cart</mat-icon>Списък</a>
      </nav>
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
      <mat-sidenav #drawer id="main-drawer" mode="over" fixedInViewport [fixedTopGap]="56" role="navigation" aria-label="Основна навигация">
        <mat-nav-list>
          <a mat-list-item routerLink="/" routerLinkActive="header-link-active" [routerLinkActiveOptions]="{ exact: true }" ariaCurrentWhenActive="page" (click)="drawer.close()"><mat-icon matListItemIcon fontSet="material-symbols-outlined" aria-hidden="true">menu_book</mat-icon><span matListItemTitle>Рецепти</span></a>
          <a mat-list-item routerLink="/shopping" routerLinkActive="header-link-active" ariaCurrentWhenActive="page" (click)="drawer.close()"><mat-icon matListItemIcon fontSet="material-symbols-outlined" aria-hidden="true">shopping_cart</mat-icon><span matListItemTitle>Списък за покупки</span></a>
        </mat-nav-list>
      </mat-sidenav>
      <mat-sidenav-content><router-outlet /></mat-sidenav-content>
    </mat-sidenav-container>
  `,
  styles: [`.offline-banner { min-height: 3rem; height: auto; padding: .65rem 1rem; justify-content: center; white-space: normal; text-align: center; background: var(--mat-sys-tertiary-container); color: var(--mat-sys-on-tertiary-container); font-size: .9rem; font-weight: 650; line-height: 1.4; }`],
})
export class AppComponent {
  readonly network = inject(NetworkStatusService);
  readonly auth = inject(AuthService);
  readonly signingOut = signal(false);
  readonly signOutError = signal('');

  async signOut(): Promise<void> {
    this.signingOut.set(true);
    this.signOutError.set('');
    try { await this.auth.signOut(); }
    catch { this.signOutError.set('Изходът не бе успешен. Опитайте отново.'); }
    finally { this.signingOut.set(false); }
  }
}
