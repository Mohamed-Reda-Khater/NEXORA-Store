import { Component, OnDestroy, inject, signal } from '@angular/core';
import { FormBuilder, FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { ToastService } from '../../core/services/toast.service';
import { AuthShell } from '../../shared/components/auth-shell';
import { OtpInput } from '../../shared/components/otp-input';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

/**
 * The confirmation screen on its own, for the visitor who closed the tab after
 * signing up and came back. /confirm-email?email=... carries the address; if it
 * is missing, the screen asks for it first.
 */
@Component({
  selector: 'app-confirm-email-page',
  imports: [ReactiveFormsModule, RouterLink, AuthShell, OtpInput, TPipe],
  template: `
    <app-auth-shell>
      <h1 class="font-display text-[36px] font-medium leading-tight">{{ ('Confirm your email' | t) }}</h1>
      <p class="mt-3 text-[16px]">{{ ('Enter the 6-digit code we emailed you to finish creating the account.' | t) }}</p>

      @if (!email()) {
        <form [formGroup]="emailForm" (ngSubmit)="useEmail()" class="mt-10 space-y-7">
          <div>
            <label class="label" for="email">{{ ('Email' | t) }}</label>
            <input id="email" type="email" class="input-line" formControlName="email" autocomplete="email" />
            @if (emailForm.controls.email.invalid && emailForm.controls.email.touched) {
              <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
            }
          </div>
          <button type="submit" class="btn-accent w-full">{{ ('Continue' | t) }}</button>
        </form>
      } @else {
        <p class="mt-2 text-[14px] text-muted"><span dir="ltr" class="inline-block">{{ email() }}</span></p>

        <div class="mt-8">
          <app-otp-input [formControl]="codeControl" (completed)="verify()" />
          @if (error()) {
            <p class="mt-3 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
          }
        </div>

        <button type="button" class="btn-accent mt-8 w-full" [disabled]="verifying()" (click)="verify()">
          {{ verifying() ? ('Confirming…' | t) : ('Confirm account' | t) }}
        </button>

        <div class="mt-6 flex flex-wrap items-center justify-between gap-3 text-[14px]">
          <a routerLink="/login" class="text-muted hover:text-ink">{{ ('Back to log in' | t) }}</a>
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
export class ConfirmEmailPage implements OnDestroy {
  protected readonly i18n = inject(I18n);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly email = signal(this.route.snapshot.queryParamMap.get('email') ?? '');
  protected readonly verifying = signal(false);
  protected readonly resending = signal(false);
  protected readonly error = signal<string | null>(null);
  protected readonly resendIn = signal(0);

  protected readonly codeControl = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.pattern(/^\d{6}$/)] });
  protected readonly emailForm = this.fb.group({
    email: [this.email(), [Validators.required, Validators.email]],
  });

  private timer?: ReturnType<typeof setInterval>;

  ngOnDestroy(): void {
    this.stopTimer();
  }

  protected useEmail(): void {
    if (this.emailForm.invalid) {
      this.emailForm.markAllAsTouched();
      return;
    }
    this.email.set(this.emailForm.getRawValue().email ?? '');
    this.resend();
  }

  protected verify(): void {
    if (this.verifying()) return;
    const code = this.codeControl.value;
    if (code.length !== 6) {
      this.error.set(this.i18n.t('Enter the 6-digit code from the email.'));
      return;
    }

    this.verifying.set(true);
    this.error.set(null);

    this.auth.verifyEmail({ email: this.email(), code }).subscribe({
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
        this.error.set(this.i18n.t(error?.message ?? 'That code is incorrect or has expired.'));
        if (error?.code === 'EMAIL_ALREADY_VERIFIED') {
          this.router.navigate(['/login'], { queryParams: { email: this.email() } });
        }
      },
    });
  }

  protected resend(): void {
    if (!this.email()) return;
    this.resending.set(true);
    this.error.set(null);
    this.auth.resendOtp(this.email()).subscribe({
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
