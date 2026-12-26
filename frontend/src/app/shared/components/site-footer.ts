import { Component, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/i18n/t.pipe';
import { environment } from '../../../environments/environment';

@Component({
  selector: 'app-site-footer',
  imports: [RouterLink, TPipe],
  template: `
    <footer class="mt-20 bg-ink text-white">
      <div class="container-page grid grid-cols-2 gap-x-5 gap-y-8 py-10 sm:grid-cols-2 sm:gap-10 sm:py-14 lg:grid-cols-5 lg:gap-8">
        <div class="col-span-2 lg:col-span-1">
          <p class="font-display text-[24px] font-bold leading-none">NEXORA</p>
          <p class="mt-4 text-[16px] font-medium sm:mt-6 sm:text-[20px]">{{ ('Subscribe' | t) }}</p>
          <p class="mt-2 text-[16px]">{{ ('Get 10% off your first order' | t) }}</p>
          <form class="mt-4 flex items-center gap-3 rounded-[4px] border border-white px-4 py-3" (submit)="subscribe($event)">
            <label class="sr-only" for="footer-email">{{ ('Email address' | t) }}</label>
            <input
              id="footer-email"
              type="email"
              name="email"
              required
              [value]="email()"
              (input)="email.set($any($event.target).value)"
              [attr.placeholder]="'Enter your email' | t"
              class="w-full bg-transparent text-[16px] text-white placeholder:text-white/70 focus:outline-none"
            />
            <button type="submit" [disabled]="busy()" [attr.aria-label]="'Subscribe' | t" class="shrink-0 text-white disabled:opacity-50">
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">
                <path d="M21 3L3 10.5l7 2.5 2.5 7L21 3z" stroke-linejoin="round" />
              </svg>
            </button>
          </form>
          @if (message()) {
            <p class="mt-2 text-[14px] text-white/90">{{ message() }}</p>
          }
          @if (code()) {
            <p class="mt-1 text-[15px] font-medium text-tangerine">{{ ('Your code:' | t) }} {{ code() }}</p>
          }
        </div>

        <div>
          <h2 class="text-[16px] font-medium sm:text-[20px]">{{ ('Support' | t) }}</h2>
          <ul class="mt-2.5 space-y-2 text-[14px] leading-relaxed sm:mt-4 sm:space-y-4 sm:text-[16px]">
            <li>{{ ('12 El Nasr Street, Nasr City,' | t) }}<br />{{ ('Cairo, Egypt' | t) }}</li>
            <li><a href="mailto:hello@nexora.store" class="hover:underline">{{ ('hello@nexora.store' | t) }}</a></li>
            <li><a href="tel:+201205527902" class="hover:underline">+20 120 552 7902</a></li>
          </ul>
        </div>

        <div>
          <h2 class="text-[16px] font-medium sm:text-[20px]">{{ ('Account' | t) }}</h2>
          <ul class="mt-2.5 space-y-2 text-[14px] sm:mt-4 sm:space-y-4 sm:text-[16px]">
            <li><a routerLink="/account" class="hover:underline">{{ ('My Account' | t) }}</a></li>
            <li><a routerLink="/login" class="hover:underline">{{ ('Login / Register' | t) }}</a></li>
            <li><a routerLink="/cart" class="hover:underline">{{ ('Cart' | t) }}</a></li>
            <li><a routerLink="/wishlist" class="hover:underline">{{ ('Wishlist' | t) }}</a></li>
            <li><a routerLink="/products" class="hover:underline">{{ ('Shop' | t) }}</a></li>
          </ul>
        </div>

        <div>
          <h2 class="text-[16px] font-medium sm:text-[20px]">{{ ('Quick Link' | t) }}</h2>
          <ul class="mt-2.5 space-y-2 text-[14px] sm:mt-4 sm:space-y-4 sm:text-[16px]">
            <li><a routerLink="/legal/privacy" class="hover:underline">{{ ('Privacy Policy' | t) }}</a></li>
            <li><a routerLink="/legal/terms" class="hover:underline">{{ ('Terms Of Use' | t) }}</a></li>
            <li><a routerLink="/legal/faq" class="hover:underline">{{ ('FAQ' | t) }}</a></li>
            <li><a routerLink="/contact" class="hover:underline">{{ ('Contact' | t) }}</a></li>
          </ul>
        </div>

        <div class="col-span-2 lg:col-span-1">
          <h2 class="text-[16px] font-medium sm:text-[20px]">{{ ('Download App' | t) }}</h2>
          <p class="mt-2 text-[12px] text-white/70 sm:mt-4">{{ ('Save 3 EGP with App New User Only' | t) }}</p>
          <div class="mt-3 flex flex-wrap items-center gap-3">
            <div class="grid h-[80px] w-[80px] shrink-0 grid-cols-5 grid-rows-5 gap-[2px] rounded-[2px] bg-white p-[6px]" aria-hidden="true">
              @for (cell of qrCells; track $index) {
                <span class="block" [class.bg-ink]="cell"></span>
              }
            </div>
            <div class="grid gap-2 text-[10px]">
              <span class="flex items-center gap-1 rounded-[4px] border border-white/60 px-2 py-1">
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M4 3.5v17l9-8.5-9-8.5zM15 9.2l3.2 1.8c.9.5.9 1.5 0 2L15 14.8l-2.4-2.8L15 9.2z" />
                </svg>
                {{ ('Google Play' | t) }}
              </span>
              <span class="flex items-center gap-1 rounded-[4px] border border-white/60 px-2 py-1">
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="currentColor" aria-hidden="true">
                  <path d="M16.4 12.9c0-2 1.6-3 1.7-3.1-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2 2.5 2 1 0 1.4-.6 2.6-.6 1.2 0 1.6.6 2.6.6 1.1 0 1.8-1 2.5-2 .5-.7.8-1.4 1-1.8-2.2-.8-2.1-3.4-2.1-3.5zM14.5 6.7c.5-.6.9-1.5.8-2.4-.8.1-1.8.5-2.4 1.2-.5.6-1 1.5-.8 2.3.9.1 1.8-.5 2.4-1.1z" />
                </svg>
                {{ ('App Store' | t) }}
              </span>
            </div>
          </div>
          <p class="mt-3 text-[11px] text-white/50">{{ ('Our app is on the way.' | t) }}</p>
        </div>
      </div>

      <div class="border-t border-white/20">
        <p class="py-4 text-center text-[14px] text-white/40">
          &copy; {{ 'Copyright NEXORA {year}. All rights reserved.' | t: { year: year } }}
        </p>
      </div>
    </footer>
  `,
})
export class SiteFooter {
  private readonly http = inject(HttpClient);

  protected readonly email = signal('');
  protected readonly busy = signal(false);
  protected readonly message = signal('');
  protected readonly code = signal('');

  /** The footer form really subscribes: the API saves the address and mails a code. */
  protected subscribe(event: Event): void {
    event.preventDefault();
    const address = this.email().trim();
    if (!address || this.busy()) return;
    this.busy.set(true);
    this.message.set('');
    this.http.post<{ code: string; percent: number }>(`${environment.apiUrl}/newsletter`, { email: address }).subscribe({
      next: (response) => {
        this.busy.set(false);
        this.code.set(response.code);
        this.message.set('');
      },
      error: () => {
        this.busy.set(false);
        this.message.set('Could not subscribe just now. Please try again.');
      },
    });
  }

  protected readonly year = new Date().getFullYear();

  /* Decorative QR-style block: a fixed pattern, not a scannable code, so the
     footer keeps the Figma's layout without promising a working download. */
  protected readonly qrCells: boolean[] = Array.from({ length: 25 }, (_, i) => {
    const x = i % 5;
    const y = Math.floor(i / 5);
    return (x === 0 && y === 0) || (x === 4 && y === 0) || (x === 0 && y === 4) || (x + y) % 2 === 0 || (x === 2 && y === 2);
  });
}
