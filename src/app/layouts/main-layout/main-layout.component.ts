import { CatalogHeader } from '../catalog-header';
import {menuExpanded,rememberMenu} from '../../core/preferences/menu-preference';
import { BreakpointObserver } from '@angular/cdk/layout';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NetworkStatusService } from '../../core/network/network-status.service';
import { ImportPermissionService } from '../../core/auth/import-permission.service';
import { AuthService } from '../../core/auth/auth.service';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatListModule } from '@angular/material/list';
import { MatMenuModule } from '@angular/material/menu';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbarModule } from '@angular/material/toolbar';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [RouterOutlet, RouterLink, RouterLinkActive, MatButtonModule, MatIconModule, MatListModule, MatMenuModule, MatSidenavModule, MatToolbarModule],
  templateUrl: './main-layout.component.html',
  styleUrl: './main-layout.component.scss',
})
export class MainLayoutComponent {
  readonly header = inject(CatalogHeader);
  readonly desktopLinks = computed(() => this.links().filter(link =>
    ['/', '/categories', '/favorites', '/mine', '/shopping'].includes(link.path)));
  readonly moreLinks = computed(() => this.links().filter(link => ['/about', '/import'].includes(link.path)));
  readonly activeOptions = { paths:'exact', queryParams:'ignored', fragment:'ignored', matrixParams:'ignored' } as const;
  readonly router = inject(Router);
  get detail() {
    return /^\/recipes\/[^/?#]+(?:[?#]|$)/.test(this.router.url);
  }
  get editing() {
    return /^\/(new|import|recipes\/[^/]+\/edit)(?:[?#]|$)/.test(this.router.url);
  }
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
    {path:'/about', icon:'info', title:'За приложението'},
    {path:'/settings', icon:'settings', title:'Настройки'},
  ]);
  readonly network = inject(NetworkStatusService);
  readonly auth = inject(AuthService);
  readonly signingOut = signal(false);
  readonly signOutError = signal('');
  readonly isMobile = signal(window.matchMedia('(max-width: 760px)').matches);
  readonly desktopMenuOpen = signal(menuExpanded());
  readonly mobileMenuOpen = signal(false);
  readonly menuOpen = computed(() => this.isMobile() ? this.mobileMenuOpen() : this.desktopMenuOpen());

  constructor() {
    inject(BreakpointObserver).observe('(max-width: 760px)').pipe(takeUntilDestroyed()).subscribe(result => {
      this.isMobile.set(result.matches);
      this.mobileMenuOpen.set(false);
    });
  }

  scrollToTop(): void { window.scrollTo(0, 0);
    requestAnimationFrame(() => {
      const heading = document.querySelector<HTMLElement>('main h1, main');
      if (heading) {
        heading.tabIndex = -1;
        heading.focus({preventScroll:true});
      }
    }); }

  toggleMenu(): void {
    if (this.isMobile()) {
      this.mobileMenuOpen.update(open => !open);
    } else {
      this.desktopMenuOpen.update(open => !open);
      rememberMenu(this.desktopMenuOpen());
    }
  }

  closeMobileMenu(): void {
    this.mobileMenuOpen.set(false);
  }

  onMenuOpenedChange(open: boolean): void {
    if (this.isMobile()) this.mobileMenuOpen.set(open);
  }

  async signOut(): Promise<void> {
    this.signingOut.set(true);
    this.signOutError.set('');
    try { await this.auth.signOut(); }
    catch { this.signOutError.set('Изходът не бе успешен. Опитайте отново.'); }
    finally { this.signingOut.set(false); }
  }
}
