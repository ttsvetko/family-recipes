import { Component, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';

@Component({
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatCardModule],
  templateUrl: './login.page.html',
  styleUrl: './login.page.scss',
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

  readonly sending = signal(false);
  readonly feedback = signal('');

  async requestAccess(email: string): Promise<void> {
    if (this.sending()) return;
    this.sending.set(true);
    this.feedback.set('');
    try {
      if (!this.auth.isAuthenticated()) await this.signIn();
      const user = this.auth.currentUser();
      if (!user || this.auth.isAuthorized() || this.auth.authError()) return;
      if (!user.emailVerified || !user.email || user.email.toLowerCase() !== email.trim().toLowerCase()) {
        this.feedback.set('Изберете чрез „Продължи с Google“ профила, който съответства на имейла.');
        return;
      }
      const { requestBetaAccess } = await import('../core/auth/beta-request');
      await requestBetaAccess(user.uid, user.email);
      this.feedback.set('Заявката е записана. След ръчно одобрение влезте отново с този профил.');
    } catch (error) {
      this.feedback.set(error && typeof error === 'object' && 'code' in error && error.code === 'permission-denied'
        ? 'Заявката е отказана или вече е записана. Проверете достъпа си отново.'
        : 'Заявката не се записа. Проверете връзката и опитайте отново.');
    } finally {
      this.sending.set(false);
    }
  }

  private safeReturnUrl(value: string | null): string {
    return value?.startsWith('/') && !value.startsWith('//') ? value : '/';
  }
}
