import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-about-page',
  imports: [RouterLink, TPipe],
  template: `
    <div class="container-page pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('About' | t) }}</span>
      </nav>

      <div class="mt-12 grid items-center gap-10 lg:grid-cols-2">
        <div>
          <h1 class="font-display text-[clamp(32px,4vw,48px)] font-medium leading-tight">{{ ('Our Story' | t) }}</h1>
          <p class="mt-8 text-[16px] leading-relaxed">
            {{ 'NEXORA started in Cairo with a short list of things we kept recommending to friends: headphones that survive a commute, a bag that holds a laptop properly, a lamp that does not flicker. We tested each one ourselves before it went on the shelf.' | t }}
          </p>
          <p class="mt-5 text-[16px] leading-relaxed">
            {{ 'The catalogue stays small on purpose. Every product has a photo we took, a price in Egyptian pounds and a delivery window we can keep. Orders are paid cash on delivery, and anything that arrives wrong goes back within fourteen days.' | t }}
          </p>
        </div>

        <img
          src="images/about-story.jpg"
          [attr.alt]="'A NEXORA desk setup: mechanical keyboard, wireless mouse and a monitor' | t"
          class="aspect-[3/2] w-full rounded-[4px] object-cover"
        />
      </div>

      <div class="mt-16 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        @for (stat of stats(); track stat.label; let i = $index) {
          <div
            class="rounded-[4px] border px-6 py-8 text-center"
            [class.border-line]="!stat.accent"
            [class.bg-white]="!stat.accent"
            [class.border-tangerine]="stat.accent"
            [class.bg-tangerine]="stat.accent"
            [class.text-white]="stat.accent"
          >
            <span
              class="mx-auto flex h-12 w-12 items-center justify-center rounded-full"
              [class.bg-black]="!stat.accent"
              [class.text-white]="!stat.accent"
              [class.bg-white]="stat.accent"
              [class.text-tangerine]="stat.accent"
            >
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true">
                <path [attr.d]="stat.icon" stroke-linejoin="round" stroke-linecap="round" />
              </svg>
            </span>
            <p class="mt-5 font-display text-[28px] font-semibold leading-none">{{ stat.value }}</p>
            <p class="mt-2 text-[14px]">{{ stat.label | t }}</p>
          </div>
        }
      </div>

      <section class="mt-16 grid items-center gap-10 lg:grid-cols-[360px_1fr]">
        <img
          src="images/founder-mohamed-reda.jpg"
          [attr.alt]="'Mohamed Reda Khater, founder of NEXORA' | t"
          class="aspect-square w-full max-w-[360px] rounded-[4px] object-cover"
        />
        <div>
          <p class="eyebrow">{{ ('Founder' | t) }}</p>
          <h2 class="mt-4 font-display text-[32px] font-medium leading-tight">{{ ('Mohamed Reda Khater' | t) }}</h2>
          <p class="mt-5 max-w-[52ch] text-[16px] leading-relaxed">
            {{ 'One person runs this shelf. Every product is picked, photographed and used before it goes up, and the same person answers the support email.' | t }}
          </p>
        </div>
      </section>

      <section class="mt-20 grid gap-10 sm:grid-cols-3">
        @for (item of services; track item.title) {
          <div class="text-center">
            <span class="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-black text-white">
              <svg viewBox="0 0 24 24" class="h-7 w-7" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                <path [attr.d]="item.icon" stroke-linejoin="round" stroke-linecap="round" />
              </svg>
            </span>
            <h3 class="mt-5 text-[16px] font-semibold uppercase">{{ item.title | t }}</h3>
            <p class="mt-1 text-[14px]">{{ item.body | t }}</p>
          </div>
        }
      </section>
    </div>
  `,
})
export class AboutPage {
  private readonly http = inject(HttpClient);
  private readonly i18n = inject(I18n);

  /** Live catalogue numbers: the page reads them from the API, it never guesses. */
  private readonly productCount = signal<number | null>(null);
  private readonly categoryCount = signal<number | null>(null);

  /**
   * These are the store's own numbers, not marketing scale: the catalogue size
   * read from the live catalogue, plus the delivery and returns promises the
   * site keeps.
   */
  protected readonly stats = computed(() => [
    {
      value: this.count(this.productCount()),
      label: 'Products in the catalogue',
      accent: false,
      icon: 'M4 10h16v10H4zM3 10l2-6h14l2 6M9 14h6',
    },
    {
      value: `${this.i18n.num(2)}–${this.i18n.num(4)}`,
      label: 'Days to deliver, nationwide',
      accent: true,
      icon: 'M3 7h11v9H3zM14 10h4l3 3v3h-7zM7 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z',
    },
    {
      value: this.count(this.categoryCount()),
      label: 'Categories on the shelf',
      accent: false,
      icon: 'M5 4h14v16H5zM9 4v16M5 10h14',
    },
    {
      value: this.i18n.num(14),
      label: 'Days to send it back',
      accent: false,
      icon: 'M4 12a8 8 0 1 0 3-6.2M4 4v4h4',
    },
  ]);

  constructor() {
    this.http
      .get<{ pagination?: { total?: number } }>(`${environment.apiUrl}/products`, {
        params: { limit: 1 },
      })
      .subscribe({
        next: (response) => this.productCount.set(response.pagination?.total ?? null),
        error: () => undefined,
      });
    this.http.get<{ items: unknown[] }>(`${environment.apiUrl}/categories`).subscribe({
      next: (response) => this.categoryCount.set(response.items.length),
      error: () => undefined,
    });
  }

  /** A dash until the API answers, so the page never shows a stale number. */
  private count(value: number | null): string {
    return value === null ? '—' : this.i18n.num(value);
  }

  protected readonly services = [
    {
      title: 'Free and fast delivery',
      body: 'Free delivery on orders over EGP 3,000',
      icon: 'M3 7h11v9H3zM14 10h4l3 3v3h-7z',
    },
    {
      title: '24/7 customer service',
      body: 'Friendly support, any hour',
      icon: 'M4 5h3l2 5-2 1a11 11 0 0 0 5 5l1-2 5 2v3a2 2 0 0 1-2 2A16 16 0 0 1 2 7a2 2 0 0 1 2-2z',
    },
    {
      title: 'Money back guarantee',
      body: 'Return within 14 days for a refund',
      icon: 'M12 3l8 4v5c0 5-3.5 8-8 9-4.5-1-8-4-8-9V7zM9 12l2 2 4-4',
    },
  ];
}
