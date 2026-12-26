import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

/** Asks for the address and promises only what is true: a link, if the address is registered. */
@Component({
  selector: 'app-forgot-password-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, TPipe],
  template: `
    <app-auth-shell>
      <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Forgot your password?' | t) }}</h1>
      <p class="mt-3 text-[16px]">{{ ('Enter your email and we will send you a link to choose a new one.' | t) }}</p>

      @if (sent()) {
        <div class="mt-8 rounded-[4px] border border-line bg-cream px-4 py-5 text-[15px]">
          <p class="font-medium">{{ ('Check your inbox' | t) }}</p>
          <p class="mt-2 text-muted">{{ message() }}</p>
        </div>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-3 text-[14px]">
          <button type="button" class="text-muted hover:text-ink" (click)="reset()">{{ ('Use a different email' | t) }}</button>
          @if (resendIn() > 0) {
            <span class="text-muted">{{ 'Send again in {seconds}s' | t: { seconds: i18n.num(resendIn()) } }}</span>
          } @else {
            <button type="button" class="font-medium text-tangerine hover:underline" (click)="submit()">{{ ('Send again' | t) }}</button>
          }
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="submit()" class="mt-10 space-y-7">
          <div>
            <label class="label" for="email">{{ ('Email' | t) }}</label>
            <input id="email" type="email" class="input-line" formControlName="email" autocomplete="email" />
            @if (form.controls.email.invalid && form.controls.email.touched) {
              <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
            }
          </div>

          @if (error()) {
            <p class="rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
          }

          <button type="submit" class="btn-accent w-full" [disabled]="submitting()">
            {{ submitting() ? ('Sending…' | t) : ('Send reset link' | t) }}
          </button>
        </form>
      }

      <p class="mt-8 text-center text-[16px]">
        <a routerLink="/login" class="font-medium text-tangerine underline underline-offset-4">{{ ('Back to log in' | t) }}</a>
      </p>
    </app-auth-shell>
  `,
})
export class ForgotPasswordPage implements OnDestroy {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly fb = inject(FormBuilder);

  protected readonly submitting = signal(false);
  protected readonly sent = signal(false);
  protected readonly message = signal('');
  protected readonly error = signal<string | null>(null);
  protected readonly resendIn = signal(0);

  protected readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
  });

  private timer?: ReturnType<typeof setInterval>;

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

    this.auth.forgotPassword(this.form.getRawValue().email ?? '').subscribe({
      next: (response) => {
        this.submitting.set(false);
        this.sent.set(true);
        this.message.set(this.i18n.t('If that email is registered, a reset link is on its way.'));
        this.startTimer(response.resendAfterSeconds);
      },
      error: (error) => {
        this.submitting.set(false);
        this.error.set(this.i18n.t(error?.message ?? 'Could not send the reset link.'));
        if (error?.status === 429) this.startTimer(60);
      },
    });
  }

  protected reset(): void {
    this.stopTimer();
    this.sent.set(false);
    this.resendIn.set(0);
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
