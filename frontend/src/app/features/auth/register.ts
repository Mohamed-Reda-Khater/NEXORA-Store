import { Component, OnDestroy, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, FormControl, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { GoogleButton } from '../../shared/components/google-button';
import { OtpInput } from '../../shared/components/otp-input';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { passwordsMismatch: true } : null;
}

/**
 * Signing up happens in two steps on one page: the details, then the six-digit
 * code that proves the address. The account exists in between but cannot sign
 * in, and the visitor is told the code's lifetime and when they may resend.
 */
@Component({
  selector: 'app-register-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, GoogleButton, OtpInput, TPipe],
  template: `
    <app-auth-shell>
      @if (step() === 'details') {
        <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Create an account' | t) }}</h1>
        <p class="mt-3 text-[16px]">{{ ('Enter your details and we will email you a code to confirm the address.' | t) }}</p>

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-10 space-y-7">
          <div>
            <label class="label" for="name">{{ ('Name' | t) }}</label>
            <input id="name" class="input-line" formControlName="name" autocomplete="name" />
            @if (form.controls.name.invalid && form.controls.name.touched) {
              <p class="field-error">{{ ('Enter your name.' | t) }}</p>
            }
          </div>

          <div>
            <label class="label" for="email">{{ ('Email' | t) }}</label>
            <input id="email" type="email" class="input-line" formControlName="email" autocomplete="email" />
            @if (form.controls.email.invalid && form.controls.email.touched) {
              <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
            }
          </div>

          <div>
            <label class="label" for="phone">{{ ('Phone (optional)' | t) }}</label>
            <input id="phone" class="input-line" formControlName="phone" autocomplete="tel" />
          </div>

          <div>
            <label class="label" for="password">{{ ('Password' | t) }}</label>
            <div class="relative">
              <input id="password" [type]="revealPassword() ? 'text' : 'password'" class="input-line pe-11" formControlName="password" autocomplete="new-password" />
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
            <p class="mt-1 text-[12px] text-muted">{{ ('At least 8 characters, with a letter and a number.' | t) }}</p>
            @if (form.controls.password.invalid && form.controls.password.touched) {
              <p class="field-error">{{ ('Use at least 8 characters, including a letter and a number.' | t) }}</p>
            }
          </div>

          <div>
            <label class="label" for="confirmPassword">{{ ('Confirm password' | t) }}</label>
            <div class="relative">
              <input id="confirmPassword" [type]="revealConfirm() ? 'text' : 'password'" class="input-line pe-11" formControlName="confirmPassword" autocomplete="new-password" />
              <button
                type="button"
                class="absolute end-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                [attr.aria-label]="(revealConfirm() ? 'Hide password' : 'Show password') | t"
                (click)="revealConfirm.set(!revealConfirm())"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5">
                  <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                  <circle cx="12" cy="12" r="2.6" />
                </svg>
              </button>
            </div>
            @if (form.hasError('passwordsMismatch') && form.controls.confirmPassword.touched) {
              <p class="field-error">{{ ('Passwords do not match.' | t) }}</p>
            }
          </div>

          @if (error()) {
            <p class="rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
          }

          <button type="submit" class="btn-accent w-full" [disabled]="submitting()">
            {{ submitting() ? ('Creating account…' | t) : ('Create Account' | t) }}
          </button>
        </form>

        <div class="mt-6 flex items-center gap-3 text-[12px] uppercase tracking-[0.18em] text-muted">
          <span class="h-px flex-1 bg-line"></span>
          {{ ('or' | t) }}
          <span class="h-px flex-1 bg-line"></span>
        </div>
        <div class="mt-4">
          <app-google-button />
        </div>

        <p class="mt-8 text-center text-[16px]">
          {{ ('Already have an account?' | t) }}
          <a routerLink="/login" class="ms-1 font-medium text-tangerine underline underline-offset-4">{{ ('Log In' | t) }}</a>
        </p>
      } @else {
        <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Confirm your email' | t) }}</h1>
        <p class="mt-3 text-[16px]">
          {{ 'We sent a 6-digit code to' | t }}
          <span dir="ltr" class="font-medium text-ink">{{ pendingEmail() }}</span>
        </p>
        <p class="mt-1 text-[14px] text-muted">
          {{ 'The code works for {minutes} minutes.' | t: { minutes: i18n.num(expiresInMinutes()) } }}
        </p>

        <div class="mt-8">
          <app-otp-input [formControl]="codeControl" (completed)="verify()" />
          @if (codeError()) {
            <p class="mt-3 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ codeError() }}</p>
          }
        </div>

        <button type="button" class="btn-accent mt-8 w-full" [disabled]="verifying()" (click)="verify()">
          {{ verifying() ? ('Confirming…' | t) : ('Confirm account' | t) }}
        </button>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-3 text-[14px]">
          <button type="button" class="text-muted hover:text-ink" (click)="changeEmail()">{{ ('Use a different email' | t) }}</button>
          @if (resendIn() > 0) {
            <span class="text-muted">{{ 'Resend in {seconds}s' | t: { seconds: i18n.num(resendIn()) } }}</span>
          } @else {
            <button type="button" class="font-medium text-tangerine hover:underline" [disabled]="resending()" (click)="resend()">
              {{ resending() ? ('Sending…' | t) : ('Resend code' | t) }}
            </button>
          }
        </div>
      }
    </app-auth-shell>
  `,
})
export class RegisterPage implements OnDestroy {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly step = signal<'details' | 'code'>('details');
  protected readonly submitting = signal(false);
  protected readonly verifying = signal(false);\n  /** Eye toggles for the password fields. */\n  protected readonly revealPassword = signal(false);\n  protected readonly revealConfirm = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly codeError = signal<string | null>(null);
  protected readonly pendingEmail = signal('');
  protected readonly expiresInMinutes = signal(10);
  protected readonly resendIn = signal(0);

  protected readonly codeControl = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{6}$/)] });

  private timer?: ReturnType<typeof setInterval>;

  protected readonly form = this.fb.group(
    {
      name: ['', [Validators.required, Validators.maxLength(80)]],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/[a-zA-Z]/), Validators.pattern(/[0-9]/)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch }
  );

  ngOnDestroy(): void {
    this.stopTimer();
  }

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    const value = this.form.getRawValue();
    this.auth
      .register({
        name: value.name ?? '',
        email: value.email ?? '',
        phone: value.phone || undefined,
        password: value.password ?? '',
      })
      .subscribe({
        next: (response) => {
          this.submitting.set(false);
          this.pendingEmail.set(response.email);
          this.expiresInMinutes.set(response.expiresInMinutes);
          this.codeControl.reset('');
          this.codeError.set(null);
          this.step.set('code');
          this.startTimer(response.resendAfterSeconds);
        },
        error: (error) => {
          this.submitting.set(false);
          this.error.set(error?.message ?? 'Could not create the account');
        },
      });
  }

  protected verify(): void {
    if (this.verifying()) return;
    const code = this.codeControl.value;
    if (code.length !== 6) {
      this.codeError.set(this.i18n.t('Enter the 6-digit code from the email.'));
      return;
    }

    this.verifying.set(true);
    this.codeError.set(null);

    this.auth.verifyEmail({ email: this.pendingEmail(), code }).subscribe({
      next: (response) => {
        this.verifying.set(false);
        this.stopTimer();
        this.toast.success(this.i18n.t('Welcome, {name}', { name: response.user.name.split(' ')[0] }));
        this.router.navigateByUrl('/');
      },
      error: (error) => {
        this.verifying.set(false);
        // Clear the boxes so the wrong digits are not left sitting there.
        this.codeControl.setValue('');
        this.codeError.set(this.i18n.t(error?.message ?? 'That code is incorrect or has expired.'));
        if (error?.code === 'OTP_TOO_MANY_ATTEMPTS') this.resendIn.set(0);
      },
    });
  }

  protected resend(): void {
    this.resending.set(true);
    this.codeError.set(null);
    this.auth.resendOtp(this.pendingEmail()).subscribe({
      next: (response) => {
        this.resending.set(false);
        this.codeControl.reset('');
        this.startTimer(response.resendAfterSeconds);
        this.toast.show(this.i18n.t('A new code is on its way.'));
      },
      error: (error) => {
        this.resending.set(false);
        this.codeError.set(error?.message ?? 'Could not send a new code.');
        if (error?.status === 429) this.startTimer(60);
      },
    });
  }

  protected changeEmail(): void {
    this.stopTimer();
    this.step.set('details');
    this.codeError.set(null);
  }

  private startTimer(seconds: number): void {
    this.stopTimer();
    this.resendIn.set(Math.max(0, Math.round(seconds)));
    this.timer = setInterval(() => {
      const next = this.resendIn() - 1;
      this.resendIn.set(next > 0 ? next : 0);
      if (next <= 0) this.stopTimer();
    }, 1000);
  }

  private stopTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }
}
