import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Category, Product } from '../../core/models/product.model';
import { CategoryService } from '../../core/services/category.service';
import { ProductService } from '../../core/services/product.service';
import { fileUrl } from '../../core/utils';
import { ProductCard } from '../../shared/components/product-card';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { ProductNamePipe, CategoryNamePipe, NumPipe } from '../../core/i18n/catalogue.pipes';
import { I18n } from '../../core/i18n/i18n.service';

const CATEGORY_ICON: Record<string, string> = {
  Audio: 'M4 14v-2a8 8 0 0 1 16 0v2M4 14a2 2 0 0 0 2 2h1v-5H6a2 2 0 0 0-2 2zM20 14a2 2 0 0 1-2 2h-1v-5h1a2 2 0 0 1 2 2z',
  Tech: 'M3 5h18v11H3zM8 20h8M12 16v4',
  Carry: 'M5 8h14l1 12H4L5 8zM9 8V6a3 3 0 0 1 6 0v2',
  Home: 'M4 10l8-6 8 6v10H4zM10 20v-6h4v6',
  Everyday: 'M8 3h8M12 3v2M6 9a6 6 0 0 0 12 0zM12 15v4',
};

const FALLBACK_ICON = 'M4 4h16v16H4z';

@Component({
  selector: 'app-home-page',
  imports: [RouterLink, ProductCard, LoadingSpinner, TPipe, ProductNamePipe, CategoryNamePipe, NumPipe],
  template: `
    <!-- Hero -->
    <section class="bg-ink text-white">
      <div class="container-page">
        <!-- Fixed slide height: the section must not grow or shrink as the hero changes. -->
        <div class="grid items-stretch lg:h-[420px] lg:grid-cols-[1.05fr_0.95fr]">
          <div class="flex flex-col justify-center py-10 lg:py-0">
            <p class="flex items-center gap-3 text-[16px] text-white/80">
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="currentColor" aria-hidden="true">
                <path d="M16.4 12.9c0-2 1.6-3 1.7-3.1-.9-1.4-2.4-1.6-2.9-1.6-1.2-.1-2.4.7-3 .7-.6 0-1.6-.7-2.6-.7-1.3 0-2.6.8-3.3 2-1.4 2.4-.4 6 1 8 .7 1 1.5 2 2.5 2 1 0 1.4-.6 2.6-.6 1.2 0 1.6.6 2.6.6 1.1 0 1.8-1 2.5-2 .5-.7.8-1.4 1-1.8-2.2-.8-2.1-3.4-2.1-3.5z" />
              </svg>
              {{ heroSlide()?.brand ?? ('NEXORA' | t) }}
            </p>
            <h1 class="mt-6 line-clamp-2 font-display text-[32px] font-semibold leading-[1.2] sm:text-[40px] lg:text-[48px]">
              {{ heroHeadline() }}
            </h1>
            <a
              [routerLink]="heroLink()"
              class="mt-8 inline-flex items-center gap-3 border-b border-white pb-1 text-[16px] font-medium"
            >
              {{ ('Shop Now' | t) }}
              <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                <path d="M5 12h14M13 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </a>

            <!-- Arrows sit either side of the slide dots: one before, one after. -->
            <div class="mt-10 flex items-center gap-4">
              <button
                type="button"
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:border-tangerine hover:bg-tangerine"
                [attr.aria-label]="'Previous slide' | t"
                (click)="prevHero()"
              >
                <svg viewBox="0 0 24 24" class="flip-rtl h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M15 6l-6 6 6 6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>

              <div class="flex items-center gap-3">
                @for (slide of heroSlides(); track slide._id; let i = $index) {
                  <button
                    type="button"
                    (click)="showHero(i)"
                    [attr.aria-label]="'Show ' + slide.name"
                    class="h-3 w-3 rounded-full transition-colors"
                    [class.bg-tangerine]="i === activeHero()"
                    [class.bg-white]="i !== activeHero()"
                    [class.opacity-40]="i !== activeHero()"
                  ></button>
                }
              </div>

              <button
                type="button"
                class="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-white/40 text-white transition-colors hover:border-tangerine hover:bg-tangerine"
                [attr.aria-label]="'Next slide' | t"
                (click)="nextHero()"
              >
                <svg viewBox="0 0 24 24" class="flip-rtl h-4 w-4" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                  <path d="M9 6l6 6-6 6" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
              </button>
            </div>
          </div>

          <!-- Same aspect ratio on every slide; object-cover crops instead of resizing the section. -->
          <div
            class="relative aspect-[4/3] w-full touch-pan-y overflow-hidden sm:aspect-[16/10] lg:aspect-auto lg:h-full"
            (touchstart)="onTouchStart($event)"
            (touchend)="onTouchEnd($event)"
          >
            @for (hero of heroSlides(); track hero._id; let i = $index) {
              <img
                [src]="image(hero)"
                [alt]="hero | productName"
                class="absolute inset-0 h-full w-full object-cover transition-opacity duration-500"
                [class.opacity-0]="i !== activeHero()"
                [class.opacity-100]="i === activeHero()"
                [attr.aria-hidden]="i !== activeHero()"
              />
            }
            <div class="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/30 to-transparent"></div>
          </div>
        </div>
      </div>
    </section>

    <!-- Flash Sales -->
    @if (flash().length > 0) {
      <section class="container-page py-12">
        <div class="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p class="eyebrow">{{ "Today's" | t }}</p>
            <h2 class="section-title mt-5">{{ ('Flash Sales' | t) }}</h2>
          </div>
          <div class="flex items-end gap-6">
            <div class="flex items-start gap-4">
              @for (unit of countdown(); track unit.label) {
                <div class="text-center">
                  <p class="text-[14px] font-medium">{{ unit.label | t }}</p>
                  <p class="mt-1 font-display text-[32px] font-bold leading-none tabular-nums">
                    {{ unit.value | num: { minimumIntegerDigits: 2, useGrouping: false } }}
                  </p>
                </div>
              }
            </div>
          </div>
        </div>

        @if (loading()) {
          <app-loading-spinner />
        } @else {
          <div class="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
            @for (product of flash(); track product._id) {
              <app-product-card [product]="product" />
            }
          </div>
        }

        <div class="mt-14 flex justify-center">
          <a routerLink="/products" class="btn-accent">{{ ('View All Products' | t) }}</a>
        </div>
      </section>
    }

    <!-- Categories -->
    <section class="container-page py-12">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">{{ ('Categories' | t) }}</p>
          <h2 class="section-title mt-5">{{ ('Browse By Category' | t) }}</h2>
        </div>
        <a routerLink="/products" class="text-[16px] font-medium text-tangerine hover:underline">{{ ('View All' | t) }}</a>
      </div>

      <div class="mt-10 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
        @for (category of categoryList(); track category._id) {
          <a
            [routerLink]="['/products']"
            [queryParams]="{ category: category.slug }"
            class="group flex h-[145px] flex-col items-center justify-center gap-4 rounded-[4px] border border-line text-ink transition-colors hover:border-tangerine hover:bg-tangerine hover:text-white"
          >
            <svg viewBox="0 0 24 24" class="h-14 w-14" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
              <path [attr.d]="icon(category.name)" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            <span class="text-[16px]">{{ category | categoryName }}</span>
          </a>
        }
      </div>
    </section>

    <!-- Best selling -->
    <section class="container-page py-12">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">{{ ('This Month' | t) }}</p>
          <h2 class="section-title mt-5">{{ ('Best Selling Products' | t) }}</h2>
        </div>
        <a routerLink="/products" class="btn-accent btn-sm">{{ ('View All' | t) }}</a>
      </div>

      <div class="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
        @for (product of bestSelling(); track product._id) {
          <app-product-card [product]="product" />
        }
      </div>
    </section>

    <!-- Music band -->
    <section class="container-page py-12">
      <div class="grid items-center gap-8 rounded-[4px] bg-ink px-6 py-10 text-white sm:px-14 lg:grid-cols-2 lg:py-14">
        <div>
          <p class="text-[16px] font-medium text-stock">{{ ('Categories' | t) }}</p>
          <h2 class="mt-5 font-display text-[32px] font-semibold leading-[1.15] sm:text-[42px] lg:text-[48px]">
            {{ ('Enhance Your' | t) }}<br />{{ ('Music Experience' | t) }}
          </h2>
          <div class="mt-8 flex flex-wrap gap-4">
            @for (stat of audioStats(); track stat.label) {
              <div class="flex h-[62px] w-[62px] flex-col items-center justify-center rounded-full bg-white text-ink">
                <span class="font-display text-[16px] font-semibold leading-none">{{ stat.value }}</span>
                <span class="mt-1 text-[11px] leading-none">{{ stat.label | t }}</span>
              </div>
            }
          </div>
          <a routerLink="/products" [queryParams]="{ category: 'audio' }" class="mt-8 inline-flex rounded-[4px] bg-stock px-12 py-4 text-[16px] font-medium text-ink">
            {{ ('Buy Now' | t) }}
          </a>
        </div>
        <div class="relative min-h-[220px] lg:min-h-[300px]">
          @if (audioHero(); as hero) {
            <a [routerLink]="['/products', hero.slug]" class="absolute inset-0 block overflow-hidden rounded-[4px]">
              <img [src]="image(hero)" [alt]="hero | productName" class="h-full w-full object-cover" />
              <span class="pointer-events-none absolute inset-0 bg-gradient-to-r from-ink via-ink/40 to-transparent"></span>
            </a>
          }
        </div>
      </div>
    </section>

    <!-- Explore -->
    <section class="container-page py-12">
      <div class="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p class="eyebrow">{{ ('Our Products' | t) }}</p>
          <h2 class="section-title mt-5">{{ ('Explore Our Products' | t) }}</h2>
        </div>
        <a routerLink="/products" class="text-[16px] font-medium text-tangerine hover:underline">{{ ('View All' | t) }}</a>
      </div>

      <div class="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 lg:grid-cols-4">
        @for (product of explore(); track product._id) {
          <app-product-card [product]="product" />
        }
      </div>

      <div class="mt-14 flex justify-center">
        <a routerLink="/products" class="btn-accent">{{ ('View All Products' | t) }}</a>
      </div>
    </section>

    <!-- New arrival -->
    <section class="container-page py-12">
      <div>
        <p class="eyebrow">{{ ('Featured' | t) }}</p>
        <h2 class="section-title mt-5">{{ ('New Arrival' | t) }}</h2>
      </div>

      <div class="mt-10 grid gap-6 lg:grid-cols-2">
        @if (arrivalMain(); as main) {
          <a
            [routerLink]="['/products', main.slug]"
            class="relative flex min-h-[320px] flex-col justify-end overflow-hidden rounded-[4px] bg-ink p-8 text-white lg:min-h-[560px]"
          >
            <img [src]="image(main)" [alt]="main | productName" class="absolute inset-0 h-full w-full object-cover opacity-80" />
            <span class="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/40 to-transparent"></span>
            <div class="relative">
              <p class="font-display text-[24px] font-semibold">{{ main | productName }}</p>
              <p class="mt-2 max-w-[240px] text-[14px] text-white/80">{{ ('Fresh in this week from the collection.' | t) }}</p>
              <span class="mt-4 inline-block border-b border-white text-[16px] font-medium">{{ ('Shop Now' | t) }}</span>
            </div>
          </a>
        }

        <div class="grid gap-6">
          @if (arrivalSide()[0]; as wide) {
            <a
              [routerLink]="['/products', wide.slug]"
              class="relative flex min-h-[240px] flex-col justify-end overflow-hidden rounded-[4px] bg-ink p-6 text-white"
            >
              <img [src]="image(wide)" [alt]="wide | productName" class="absolute inset-0 h-full w-full object-cover opacity-80" />
              <span class="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent"></span>
              <div class="relative">
                <p class="font-display text-[24px] font-semibold">{{ wide | productName }}</p>
                <p class="mt-1 max-w-[220px] text-[14px] text-white/80">{{ ('Our newest addition.' | t) }}</p>
                <span class="mt-3 inline-block border-b border-white text-[16px] font-medium">{{ ('Shop Now' | t) }}</span>
              </div>
            </a>
          }
          <div class="grid gap-6 sm:grid-cols-2">
            @for (item of arrivalSide().slice(1, 3); track item._id) {
              <a
                [routerLink]="['/products', item.slug]"
                class="relative flex min-h-[240px] flex-col justify-end overflow-hidden rounded-[4px] bg-ink p-6 text-white"
              >
                <img [src]="image(item)" [alt]="item | productName" class="absolute inset-0 h-full w-full object-cover opacity-80" />
                <span class="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink via-ink/30 to-transparent"></span>
                <div class="relative">
                  <p class="font-display text-[20px] font-semibold">{{ item | productName }}</p>
                  <span class="mt-2 inline-block border-b border-white text-[14px] font-medium">{{ ('Shop Now' | t) }}</span>
                </div>
              </a>
            }
          </div>
        </div>
      </div>
    </section>

    <!-- Services -->
    <section class="container-page pb-16 pt-6">
      <div class="grid gap-10 sm:grid-cols-3">
        @for (service of services; track service.title) {
          <div class="flex flex-col items-center text-center">
            <span class="flex h-[80px] w-[80px] items-center justify-center rounded-full bg-ink text-white ring-8 ring-cream">
              <svg viewBox="0 0 24 24" class="h-9 w-9" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                <path [attr.d]="service.icon" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </span>
            <h3 class="mt-5 text-[20px] font-semibold">{{ service.title | t }}</h3>
            <p class="mt-2 text-[14px] text-muted">{{ service.line | t }}</p>
          </div>
        }
      </div>
    </section>
  `,
})
export class HomePage {
  private readonly i18n = inject(I18n);
  private readonly productService = inject(ProductService);
  private readonly categoryService = inject(CategoryService);

  protected readonly products = signal<Product[]>([]);
  protected readonly categoryList = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly now = signal(Date.now());

  protected readonly services = [
    { title: 'FREE AND FAST DELIVERY', line: 'Free delivery for all orders over EGP 3,000', icon: 'M3 7h11v8H3zM14 10h4l3 3v2h-7zM6.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3zM17.5 18a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3z' },
    { title: '24/7 CUSTOMER SERVICE', line: 'Friendly 24/7 customer support', icon: 'M4 13a8 8 0 0 1 16 0v4a2 2 0 0 1-2 2h-2M4 13v4a2 2 0 0 0 2 2h2' },
    { title: 'MONEY BACK GUARANTEE', line: 'We return money within 30 days', icon: 'M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6z M9 12l2 2 4-4' },
  ];

  constructor() {
    this.categoryService.list().subscribe({
      next: (response) => this.categoryList.set(response.items),
      error: () => undefined,
    });

    this.productService.list({ limit: 24, sort: 'newest' }).subscribe({
      next: (response) => {
        this.products.set(response.items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });

    let ticks = 0;
    setInterval(() => {
      this.now.set(Date.now());
      ticks += 1;
      const count = this.heroSlides().length;
      if (ticks % 6 === 0 && count > 1 && Date.now() >= this.autoResumeAt()) {
        this.activeHero.update((index) => (index + 1) % count);
      }
    }, 1000);
  }

  protected readonly activeHero = signal(0);
  /** Auto-rotation stops for a while after anyone touches the slider. */
  private readonly autoResumeAt = signal(0);
  private touchStartX: number | null = null;

  protected readonly heroSlides = computed(() => this.products().slice(0, 3));

  protected readonly heroSlide = computed(() => this.heroSlides()[this.activeHero()] ?? this.heroSlides()[0]);

  protected readonly heroHeadline = computed(() => {
    const product = this.heroSlide();
    if (!product) return this.i18n.t('Chosen objects for every day');
    const { price, compareAtPrice } = product;
    const name = this.i18n.productName(product);
    if (compareAtPrice && compareAtPrice > price) {
      const off = Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
      return this.i18n.t('Up to {percent}% off {name}', { percent: this.i18n.num(off), name });
    }
    return name;
  });

  /** Moves the hero one slide on, wrapping around at the end. */
  protected nextHero(): void {
    const count = this.heroSlides().length;
    if (count < 2) return;
    this.pauseAuto();
    this.activeHero.update((index) => (index + 1) % count);
  }

  /** Moves the hero one slide back, wrapping around at the start. */
  protected prevHero(): void {
    const count = this.heroSlides().length;
    if (count < 2) return;
    this.pauseAuto();
    this.activeHero.update((index) => (index - 1 + count) % count);
  }

  protected showHero(index: number): void {
    this.pauseAuto();
    this.activeHero.set(index);
  }

  /** Ten seconds of quiet after a deliberate move, so the timer never fights it. */
  private pauseAuto(): void {
    this.autoResumeAt.set(Date.now() + 10000);
  }

  protected onTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches.length ? event.touches[0].clientX : null;
  }

  /** A horizontal swipe changes slide; the direction follows the reading order. */
  protected onTouchEnd(event: TouchEvent): void {
    const start = this.touchStartX;
    this.touchStartX = null;
    if (start === null) return;
    const end = event.changedTouches.length ? event.changedTouches[0].clientX : start;
    const delta = end - start;
    if (Math.abs(delta) < 40) return;
    const forward = this.i18n.isRtl() ? delta > 0 : delta < 0;
    if (forward) this.nextHero();
    else this.prevHero();
  }

  protected heroLink(): string[] {
    const product = this.heroSlide();
    return product ? ['/products', product.slug] : ['/products'];
  }

  protected readonly flash = computed(() =>
    this.products()
      .filter((product) => product.compareAtPrice && product.compareAtPrice > product.price && product.stock > 0)
      .slice(0, 4),
  );

  protected readonly bestSelling = computed(() =>
    [...this.products()].sort((a, b) => b.ratingCount - a.ratingCount).slice(0, 4),
  );

  protected readonly explore = computed(() => this.products().slice(4, 12));

  protected readonly arrivalMain = computed(() => this.products()[0]);

  protected readonly arrivalSide = computed(() => this.products().slice(1, 4));

  protected readonly audioHero = computed(
    () => this.products().find((product) => product.category?.name?.toLowerCase().includes('audio')) ?? this.products()[1],
  );

  protected readonly audioStats = computed(() => {
    const hero = this.audioHero();
    return [
      { value: hero ? this.i18n.num(hero.ratingCount) : '—', label: 'Reviews' },
      { value: this.i18n.t('2 yr'), label: 'Warranty' },
      { value: this.i18n.t('COD'), label: 'Payment' },
    ];
  });

  protected readonly countdown = computed(() => {
    const end = new Date(this.now());
    end.setHours(24, 0, 0, 0);
    const diff = Math.max(0, end.getTime() - this.now());
    // Values stay numbers; the num pipe pads and localises them (٠١ in Arabic).
    return [
      { label: 'Days', value: Math.floor(diff / 86400000) },
      { label: 'Hours', value: Math.floor((diff / 3600000) % 24) },
      { label: 'Minutes', value: Math.floor((diff / 60000) % 60) },
      { label: 'Seconds', value: Math.floor((diff / 1000) % 60) },
    ];
  });

  protected icon(name: string): string {
    return CATEGORY_ICON[name] ?? FALLBACK_ICON;
  }

  protected image(product: Product): string {
    return fileUrl(product.images[0]);
  }
}
