import { Component, inject, signal } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';
import { TPipe } from '../../core/i18n/t.pipe';

/**
 * "Continue with Google": asks the API for the consent URL, then hands the
 * whole page to Google. The callback comes back to /auth/google/callback.
 */
@Component({
  selector: 'app-google-button',
  imports: [TPipe],
  template: `
    <button
      type="button"
      class="flex w-full items-center justify-center gap-3 rounded-[4px] border border-line bg-white px-6 py-3 text-[15px] font-medium text-ink transition hover:border-ink/40 hover:bg-cream disabled:opacity-60"
      [disabled]="busy()"
      (click)="start()"
    >
      <svg viewBox="0 0 24 24" class="h-5 w-5" aria-hidden="true">
        <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.8Z" />
        <path fill="#34A853" d="M12 24c3.2 0 5.9-1.1 7.9-2.9l-3.9-3c-1.1.7-2.4 1.2-4 1.2a7 7 0 0 1-6.6-4.8H1.4v3.1A12 12 0 0 0 12 24Z" />
        <path fill="#FBBC05" d="M5.4 14.5a7.2 7.2 0 0 1 0-4.9V6.5H1.4a12 12 0 0 0 0 10.9l4-2.9Z" />
        <path fill="#EA4335" d="M12 4.8c1.8 0 3.4.6 4.6 1.8l3.4-3.4A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.4 6.5l4 3.1A7 7 0 0 1 12 4.8Z" />
      </svg>
      {{ (busy() ? 'Opening Google…' : 'Continue with Google') | t }}
    </button>
    @if (error()) {
      <p class="mt-3 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
    }
  `,
})
export class GoogleButton {
  private readonly auth = inject(AuthService);

  protected readonly busy = signal(false);
  protected readonly error = signal<string | null>(null);

  protected start(): void {
    this.busy.set(true);
    this.error.set(null);

    this.auth.googleUrl().subscribe({
      next: ({ url }) => {
        // A full navigation: Google has to own the consent screen.
        window.location.assign(url);
      },
      error: (error) => {
        this.busy.set(false);
        this.error.set(error?.message ?? 'Google sign-in is not configured.');
      },
    });
  }
}
