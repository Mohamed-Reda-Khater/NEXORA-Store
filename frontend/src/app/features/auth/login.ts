import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { GoogleButton } from '../../shared/components/google-button';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { ERROR_CODE_MESSAGES } from '../../core/i18n/error-codes';

@Component({
  selector: 'app-login-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, GoogleButton, TPipe],
  template: `
    <app-auth-shell>
      <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Log in to NEXORA' | t) }}</h1>
      <p class="mt-3 text-[16px]">{{ ('Enter your email and password' | t) }}</p>

      <form [formGroup]="form" (ngSubmit)="submit()" class="mt-10 space-y-8">
        <div>
          <label class="label" for="email">{{ ('Email' | t) }}</label>
          <input id="email" type="email" class="input-line" formControlName="email" autocomplete="email" />
          @if (form.controls.email.invalid && form.controls.email.touched) {
            <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
          }
        </div>

        <div>
          <label class="label" for="password">{{ ('Password' | t) }}</label>
          <div class="relative">
            <input id="password" [type]="revealPassword() ? 'text' : 'password'" class="input-line pe-11" formControlName="password" autocomplete="current-password" />
            <button
              type="button"
              class="absolute end-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
              [attr.aria-label]="(revealPassword() ? 'Hide password' : 'Show password') | t"
              (click)="revealPassword.set(!revealPassword())"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5">
                <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                <circle cx="12" cy="12" r="2.6" />
              </svg>
            </button>
          </div>
          @if (form.controls.password.invalid && form.controls.password.touched) {
            <p class="field-error">{{ ('Enter your password.' | t) }}</p>
          }
        </div>

        @if (error()) {
          <p class="rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
        }

        @if (needsConfirmation()) {
          <div class="rounded-[4px] border border-line bg-cream px-4 py-4 text-[14px]">
            <p class="font-medium">{{ ('This address still needs confirming' | t) }}</p>
            <p class="mt-1 text-muted">{{ ('Open the confirmation screen, enter the code, or ask for a new one.' | t) }}</p>
            <div class="mt-3 flex flex-wrap items-center gap-4">
              <a
                [routerLink]="['/confirm-email']"
                [queryParams]="{ email: form.controls.email.value }"
                class="font-medium text-tangerine underline underline-offset-4"
                >{{ ('Enter the code' | t) }}</a
              >
              @if (resendIn() > 0) {
                <span class="text-muted">{{ 'Resend in {seconds}s' | t: { seconds: i18n.num(resendIn()) } }}</span>
              } @else {
                <button type="button" class="font-medium text-tangerine underline underline-offset-4" [disabled]="resending()" (click)="resend()">
                  {{ resending() ? ('Sending…' | t) : ('Send a new code' | t) }}
                </button>
              }
            </div>
          </div>
        }

        <div class="flex flex-wrap items-center justify-between gap-4">
          <button type="submit" class="btn-accent px-12" [disabled]="submitting()">
            {{ submitting() ? ('Signing in…' | t) : ('Log In' | t) }}
          </button>
          <a routerLink="/forgot-password" class="text-[16px] text-tangerine hover:underline">{{ ('Forgot Password?' | t) }}</a>
        </div>
      </form>

      <div class="mt-8 flex items-center gap-3 text-[12px] uppercase tracking-[0.18em] text-muted">
        <span class="h-px flex-1 bg-line"></span>
        {{ ('or' | t) }}
        <span class="h-px flex-1 bg-line"></span>
      </div>
      <div class="mt-4">
        <app-google-button />
      </div>

      <p class="mt-8 text-center text-[16px]">
        {{ "Don't have an account?" | t }}
        <a routerLink="/register" class="ms-1 font-medium text-tangerine underline underline-offset-4">{{ ('Sign Up' | t) }}</a>
      </p>
    </app-auth-shell>
  `,
})
export class LoginPage implements OnInit {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly submitting = signal(false);\n  /** Eye toggle for the password field. */\n  protected readonly revealPassword = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly needsConfirmation = signal(false);
  protected readonly resendIn = signal(0);

  private timer?: ReturnType<typeof setInterval>;

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required]],
  });

  ngOnInit(): void {
    const params = this.route.snapshot.queryParamMap;
    const email = params.get('email');
    if (email) this.form.controls.email.setValue(email);

    // The API sends Google failures back here with a code.
    const errorCode = params.get('error');
    if (errorCode) {
      const key = ERROR_CODE_MESSAGES[errorCode];
      this.error.set(this.i18n.t(key ?? 'Google sign-in did not finish. Please try again.'));
      if (errorCode === 'GOOGLE_NOT_CONFIGURED') {
        this.error.set(this.i18n.t('Google sign-in is not configured.'));
      }
    }
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);
    this.needsConfirmation.set(false);

    const { email, password } = this.form.getRawValue();
    this.auth.login({ email: email ?? '', password: password ?? '' }).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.cart.load()?.subscribe({ next: () => undefined, error: () => undefined });
        this.wishlist.load()?.subscribe({ next: () => undefined, error: () => undefined });
        this.toast.success(this.i18n.t('Welcome back, {name}', { name: response.user.name.split(' ')[0] }));

        const returnUrl = this.route.snapshot.queryParamMap.get('returnUrl');
        this.router.navigateByUrl(returnUrl ?? '/');
      },
      error: (error) => {
        this.submitting.set(false);
        this.error.set(error?.message ?? 'Could not sign in');
        if (error?.code === 'EMAIL_NOT_VERIFIED') this.needsConfirmation.set(true);
      },
    });
  }

  protected resend(): void {
    const email = this.form.getRawValue().email ?? '';
    if (!email) return;

    this.resending.set(true);
    this.auth.resendOtp(email).subscribe({
      next: (response) => {
        this.resending.set(false);
        this.startTimer(response.resendAfterSeconds);
        this.toast.show(this.i18n.t('A new code is on its way.'));
      },
      error: (error) => {
        this.resending.set(false);
        this.error.set(error?.message ?? 'Could not send a new code.');
        if (error?.status === 429) this.startTimer(60);
      },
    });
  }

  private startTimer(seconds: number): void {
    if (this.timer) clearInterval(this.timer);
    this.resendIn.set(Math.max(0, Math.round(seconds)));
    this.timer = setInterval(() => {
      const next = this.resendIn() - 1;
      this.resendIn.set(next > 0 ? next : 0);
      if (next <= 0 && this.timer) clearInterval(this.timer);
    }, 1000);
  }
}
