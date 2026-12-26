import { Component, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const password = control.get('password')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return password && confirm && password !== confirm ? { passwordsMismatch: true } : null;
}

/** The page the reset link opens. The token comes from the link, never from the form. */
@Component({
  selector: 'app-reset-password-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, TPipe],
  template: `
    <app-auth-shell>
      <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Choose a new password' | t) }}</h1>

      @if (!token()) {
        <p class="mt-3 text-[16px]">{{ ('This link is missing its reset token. Ask for a new link and open it from your inbox.' | t) }}</p>
        <p class="mt-8">
          <a routerLink="/forgot-password" class="font-medium text-tangerine underline underline-offset-4">{{ ('Send a new link' | t) }}</a>
        </p>
      } @else {
        <p class="mt-3 text-[16px]">{{ ('Pick something you have not used before. Every device signed in to this account will be signed out.' | t) }}</p>

        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-10 space-y-7">
          <div>
            <label class="label" for="password">{{ ('New password' | t) }}</label>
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
            {{ submitting() ? ('Saving…' | t) : ('Save new password' | t) }}
          </button>
        </form>
      }
    </app-auth-shell>
  `,
})
export class ResetPasswordPage {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly token = signal(this.route.snapshot.queryParamMap.get('token') ?? '');
  protected readonly submitting = signal(false);\n  /** Eye toggles for the password fields. */\n  protected readonly revealPassword = signal(false);\n  protected readonly revealConfirm = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group(
    {
      password: ['', [Validators.required, Validators.minLength(8), Validators.pattern(/[a-zA-Z]/), Validators.pattern(/[0-9]/)]],
      confirmPassword: ['', [Validators.required]],
    },
    { validators: passwordsMatch }
  );

  protected submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.auth.resetPassword({ token: this.token(), password: this.form.getRawValue().password ?? '' }).subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.toast.success(this.i18n.t('Your password was changed. You are signed in.'));
        this.router.navigateByUrl(response.user.role === 'admin' ? '/admin/overview' : '/account');
      },
      error: (error) => {
        this.submitting.set(false);
        this.error.set(error?.message ?? 'This reset link is no longer valid. Please ask for a new one.');
      },
    });
  }
}
