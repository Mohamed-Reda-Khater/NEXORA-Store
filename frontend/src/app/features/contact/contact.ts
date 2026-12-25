import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { ApiError } from '../../core/models/api.model';
import { ContactResult, ContactService } from '../../core/services/contact.service';

@Component({
  selector: 'app-contact-page',
  imports: [RouterLink, ReactiveFormsModule, TPipe],
  template: `
    <div class="container-page pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('Contact' | t) }}</span>
      </nav>

      <div class="mt-10 grid gap-8 lg:grid-cols-[340px_1fr]">
        <div class="rounded-[4px] border border-line p-8">
          <div class="flex items-center gap-4">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-tangerine text-white">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M4 5h3l2 5-2 1a11 11 0 0 0 5 5l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 2 7a2 2 0 0 1 2-2z" stroke-linejoin="round" />
              </svg>
            </span>
            <h2 class="text-[16px] font-medium">{{ ('Call To Us' | t) }}</h2>
          </div>
          <p class="mt-4 text-[14px]">{{ ('We are available 24/7, 7 days a week.' | t) }}</p>
          <p class="mt-3 text-[14px]">
            {{ ('Phone:' | t) }}
            <a href="tel:+201205527902" class="hover:underline" dir="ltr">+20 120 552 7902</a>
          </p>

          <div class="my-8 border-t border-line"></div>

          <div class="flex items-center gap-4">
            <span class="flex h-10 w-10 items-center justify-center rounded-full bg-tangerine text-white">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M3 6h18v12H3z" stroke-linejoin="round" />
                <path d="M3 7l9 6 9-6" stroke-linejoin="round" />
              </svg>
            </span>
            <h2 class="text-[16px] font-medium">{{ ('Write To Us' | t) }}</h2>
          </div>
          <p class="mt-4 text-[14px]">{{ ('Fill out our form and we will contact you within 24 hours.' | t) }}</p>
          <p class="mt-3 text-[14px]">
            {{ ('Email:' | t) }} <a href="mailto:hello@nexora.store" class="hover:underline">{{ ('hello@nexora.store' | t) }}</a>
          </p>
          <p class="mt-1 text-[14px]">
            {{ ('Support:' | t) }} <a href="mailto:support@nexora.store" class="hover:underline">{{ ('support@nexora.store' | t) }}</a>
          </p>
        </div>

        <form [formGroup]="form" (ngSubmit)="send()" class="rounded-[4px] border border-line p-8" novalidate>
          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label class="sr-only" for="contact-name">{{ ('Your Name' | t) }}</label>
              <input
                id="contact-name"
                class="input"
                formControlName="name"
                [attr.placeholder]="'Your Name *' | t"
                autocomplete="name"
                maxlength="80"
              />
              @if (form.controls.name.invalid && form.controls.name.touched) {
                <p class="field-error">{{ ('Enter your name.' | t) }}</p>
              }
            </div>
            <div>
              <label class="sr-only" for="contact-email">{{ ('Your Email' | t) }}</label>
              <input
                id="contact-email"
                class="input"
                type="email"
                formControlName="email"
                [attr.placeholder]="'Your Email *' | t"
                autocomplete="email"
                dir="ltr"
                maxlength="160"
              />
              @if (form.controls.email.invalid && form.controls.email.touched) {
                <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
              }
            </div>
            <div>
              <label class="sr-only" for="contact-phone">{{ ('Your Phone' | t) }}</label>
              <input
                id="contact-phone"
                class="input"
                formControlName="phone"
                [attr.placeholder]="'Your Phone *' | t"
                autocomplete="tel"
                dir="ltr"
                maxlength="30"
              />
              @if (form.controls.phone.invalid && form.controls.phone.touched) {
                <p class="field-error">{{ ('Enter a phone number.' | t) }}</p>
              }
            </div>
          </div>

          <div class="mt-4">
            <label class="label" for="contact-subject">{{ ('Subject (optional)' | t) }}</label>
            <input id="contact-subject" class="input" formControlName="subject" maxlength="120" />
          </div>

          <label class="sr-only" for="contact-message">{{ ('Your Message' | t) }}</label>
          <textarea
            id="contact-message"
            rows="7"
            class="input mt-4"
            formControlName="message"
            [attr.placeholder]="'Your Message' | t"
            maxlength="4000"
          ></textarea>
          @if (form.controls.message.invalid && form.controls.message.touched) {
            <p class="field-error">
              {{ (form.controls.message.hasError('minlength') ? 'Write a little more.' : 'Write your message.') | t }}
            </p>
          }

          <!-- Honeypot: hidden from people, filled only by scripts. -->
          <div class="hidden" aria-hidden="true">
            <label for="contact-company">Company</label>
            <input id="contact-company" type="text" formControlName="company" tabindex="-1" autocomplete="off" />
          </div>

          @if (sent(); as result) {
            <div class="mt-4 rounded-[4px] border border-stock/40 bg-stock/5 px-4 py-4 text-[14px]" role="status">
              <p class="font-medium">{{ ('Your message was sent.' | t) }}</p>
              @if (result.reference) {
                <p class="mt-1">
                  {{ ('Your reference' | t) }}:
                  <span class="font-medium" dir="ltr">{{ result.reference }}</span>
                </p>
              }
              <p class="mt-1 text-muted">{{ ('We answer within 24 hours.' | t) }}</p>
              @if (!result.delivered) {
                <p class="mt-2 text-muted">
                  {{ ('It is saved in the store. If you need an answer today, use the email address on this page.' | t) }}
                </p>
              }
              <button type="button" class="mt-3 text-tangerine hover:underline" (click)="writeAnother()">
                {{ ('Send another message' | t) }}
              </button>
            </div>
          }

          @if (error(); as message) {
            <p class="mt-4 rounded-[4px] border border-tangerine/40 bg-tangerine/5 px-4 py-3 text-[14px] text-tangerine" role="alert">
              {{ message }}
            </p>
          }

          <div class="mt-6 flex justify-end">
            <button type="submit" class="btn-accent" [disabled]="sending()">
              {{ sending() ? ('Sending…' | t) : ('Send Message' | t) }}
            </button>
          </div>
        </form>
      </div>
    </div>
  `,
})
export class ContactPage {
  private readonly fb = new FormBuilder();
  private readonly i18n = inject(I18n);
  private readonly contact = inject(ContactService);

  protected readonly sending = signal(false);
  protected readonly sent = signal<ContactResult | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(80)]],
    email: ['', [Validators.required, Validators.email, Validators.maxLength(160)]],
    phone: ['', [Validators.required, Validators.maxLength(30)]],
    subject: ['', [Validators.maxLength(120)]],
    message: ['', [Validators.required, Validators.minLength(5), Validators.maxLength(4000)]],
    company: [''],
  });

  /**
   * The message goes to the API, which saves it and emails the shop from the
   * server. Nothing opens on the visitor's machine and nothing is lost if the
   * mail account is down.
   */
  protected send(): void {
    if (this.sending()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.error.set(null);
    this.sending.set(true);
    const value = this.form.getRawValue();

    this.contact
      .send({
        name: value.name ?? '',
        email: value.email ?? '',
        phone: value.phone ?? '',
        subject: value.subject ?? '',
        message: value.message ?? '',
        company: value.company ?? '',
        language: this.i18n.isRtl() ? 'ar' : 'en',
      })
      .subscribe({
        next: (result) => {
          this.sending.set(false);
          this.sent.set(result);
          this.form.reset({ name: '', email: '', phone: '', subject: '', message: '', company: '' });
        },
        error: (failure: ApiError) => {
          this.sending.set(false);
          this.error.set(
            failure?.status === 0
              ? this.i18n.t('Cannot reach the server. Is the API running?')
              : failure?.message || this.i18n.t('The message did not go out. Please try again.')
          );
        },
      });
  }

  protected writeAnother(): void {
    this.sent.set(null);
    this.error.set(null);
  }
}
