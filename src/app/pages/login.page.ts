import { Component, effect, inject } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';

@Component({
  standalone: true,
  imports: [RouterLink],
  template: `
    <main class="page login-page">
      <a routerLink="/">← Начало</a>
      <section class="login-card">
        <p class="eyebrow">СЕМЕЕН ДОСТЪП</p>
        <h1>Вход</h1>
        <p>Влезте с Google, за да управлявате семейните рецепти.</p>
        @if (auth.isConfigured) {
          <button class="button" type="button" [disabled]="auth.isLoading()" (click)="signIn()">
            {{ auth.isLoading() ? 'Зареждане…' : 'Продължи с Google' }}
          </button>
        } @else {
          <p class="notice">Входът ще бъде активен след добавяне на Firebase конфигурацията.</p>
        }
        @if (auth.authError(); as message) {
          <p class="error" role="alert">{{ message }}</p>
        }
        @if (auth.isAuthenticated() && !auth.isAuthorized()) {
          <p class="error" role="alert">Този Google профил няма достъп до семейния каталог.</p>
        }
      </section>
    </main>
  `,
  styles: [
    `
      .login-page { max-width: 42rem; }
      .login-card { padding: clamp(2rem, 8vw, 4rem) 0; }
      .login-card h1 { font-size: clamp(2.5rem, 7vw, 4rem); margin: .4rem 0 1rem; }
      .notice { margin-top: 1.5rem; padding: 1rem; border-radius: .6rem; background: #f0e9dd; }
      .error { margin-top: 1rem; color: #a32620; }
      button { border: 0; font: inherit; cursor: pointer; }
      button:disabled { opacity: .6; cursor: wait; }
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
