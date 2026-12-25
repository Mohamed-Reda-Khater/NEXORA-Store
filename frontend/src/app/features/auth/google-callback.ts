import { Component, inject, signal } from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

/**
 * Where the API sends the browser once Google has answered. The API puts the
 * same token a password login returns in the query string; this page stores it
 * and loads the profile.
 */
@Component({
  selector: 'app-google-callback-page',
  imports: [RouterLink, AuthShell, TPipe],
  template: `
    <app-auth-shell>
      <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Signing you in' | t) }}</h1>

      @if (error()) {
        <p class="mt-4 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[15px] text-tangerine">{{ error() }}</p>
        <p class="mt-6">
          <a routerLink="/login" class="font-medium text-tangerine underline underline-offset-4">{{ ('Back to log in' | t) }}</a>
        </p>
      } @else {
        <p class="mt-3 text-[16px]">{{ ('One moment while we finish with Google.' | t) }}</p>
      }
    </app-auth-shell>
  `,
})
export class GoogleCallbackPage {
  private readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);

  protected readonly error = signal<string | null>(null);

  constructor() {
    const token = this.route.snapshot.queryParamMap.get('token') ?? '';
    if (!token) {
      this.error.set(this.i18n.t('Google did not return a sign-in token. Please try again.'));
      return;
    }

    this.auth.adoptToken(token).subscribe({
      next: (response) => {
        this.toast.success(this.i18n.t('Welcome back, {name}', { name: response.user.name.split(' ')[0] }));
        this.router.navigateByUrl('/');
      },
      error: (error) => {
        this.error.set(error?.message ?? 'Google did not return a sign-in token. Please try again.');
      },
    });
  }
}
