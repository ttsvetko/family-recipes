import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule],
  template: `
    <main class="page login-page">
      <a mat-button class="back-link" routerLink="/">← Начало</a>
      <mat-card class="login-card">
        <mat-card-content>
        <p class="eyebrow">СЕМЕЕН ДОСТЪП</p>
        <h1>Вход</h1>
        <p>Влезте с Google, за да управлявате семейните рецепти.</p>
        @if (auth.isConfigured) {
          <button mat-flat-button color="primary" type="button" [disabled]="auth.isLoading()" (click)="signIn()">
            {{ auth.isLoading() ? 'Зареждане…' : 'Продължи с Google' }}
          </button>
        } @else {
          <p class="notice">Входът ще бъде активен след добавяне на Firebase конфигурацията.</p>
        }
        @if (auth.authError(); as message) {
          <p class="error" role="alert">{{ message }}</p>
          @if (auth.isAuthenticated() && !auth.isLoading()) {
            <button mat-stroked-button type="button" (click)="auth.retryAccessCheck()">Провери достъпа отново</button>
          }
        }
        @if (auth.isAuthenticated() && !auth.isLoading() && !auth.isAuthorized() && !auth.authError()) {
          <p class="error" role="alert">Този Google профил няма достъп до семейния каталог.</p>
        }
        </mat-card-content>
      </mat-card>
    </main>
  `,
  styles: [
    `
      .login-page { width: min(calc(100% - 2rem), 42rem); margin: 0 auto; padding-top: 1.25rem; }
      .back-link { margin-left: -.5rem; }
      .login-card { margin-top: 2rem; }
      .login-card mat-card-content { padding: clamp(1.25rem, 6vw, 3rem); }
      .login-card h1 { font-size: clamp(2.5rem, 7vw, 4rem); margin: .4rem 0 1rem; }
      .notice { margin-top: 1.5rem; padding: 1rem; border-radius: var(--mat-sys-corner-large); background: var(--mat-sys-secondary-container); color: var(--mat-sys-on-secondary-container); }
      .error { margin-top: 1rem; color: var(--mat-sys-error); }
    `,
  ],
})
export class LoginPage {
  readonly auth = inject(AuthService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly returnUrl = this.safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl'));

  constructor() {
    effect(() => {
      if (this.auth.isAuthorized()) void this.router.navigateByUrl(this.returnUrl);
    });
  }

  async signIn(): Promise<void> {
    await this.auth.signInWithGoogle();
  }

  private safeReturnUrl(value: string | null): string {
    return value?.startsWith('/') && !value.startsWith('//') ? value : '/';
  }
}
