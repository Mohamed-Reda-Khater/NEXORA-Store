import { Component, computed, inject, signal } from '@angular/core';
import { DatePipe } from '@angular/common';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { Review, ReviewSummary } from '../../core/models/review.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { fileUrl } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { StarRating } from '../../shared/components/star-rating';
import { ProductCard } from '../../shared/components/product-card';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { Pagination } from '../../shared/components/pagination';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import {
  CategoryNamePipe,
  NumPipe,
  ProductDescriptionPipe,
  ProductNamePipe,
} from '../../core/i18n/catalogue.pipes';
import { FmtDatePipe } from '../../core/i18n/fmt-date.pipe';

@Component({
  selector: 'app-product-detail-page',
  imports: [
    DatePipe,
    RouterLink,
    ReactiveFormsModule,
    MoneyPipe,
    StarRating,
    ProductCard,
    LoadingSpinner,
    Pagination,
    TPipe,
    ProductNamePipe,
    ProductDescriptionPipe,
    CategoryNamePipe,
    FmtDatePipe,
    NumPipe,
  ],
  template: `
    <div class="container-page pb-8 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <a routerLink="/products">{{ ('Shop' | t) }}</a>
        @if (product(); as item) {
          <span>/</span>
          <a routerLink="/products" [queryParams]="{ category: item.category.slug }">{{ item.category | categoryName }}</a>
          <span>/</span>
          <span class="current">{{ item | productName }}</span>
        }
      </nav>

      @if (loading()) {
        <app-loading-spinner label="Loading product…" />
      } @else if (product(); as item) {
        <div class="mt-10 grid gap-8 lg:grid-cols-[1.02fr_1fr]">
          <div class="flex gap-4">
            @if (item.images.length > 1) {
              <div class="flex w-[110px] shrink-0 flex-col gap-4">
                @for (photo of item.images; track photo) {
                  <button
                    type="button"
                    class="overflow-hidden rounded-[4px] bg-cream p-2"
                    [class.ring-2]="activePhoto() === photo"
                    [class.ring-tangerine]="activePhoto() === photo"
                    (click)="activePhoto.set(photo)"
                    [attr.aria-label]="'Show image ' + ($index + 1)"
                  >
                    <img [src]="image(photo)" [alt]="item | productName" class="aspect-square w-full object-contain" />
                  </button>
                }
              </div>
            }
            <div class="flex flex-1 items-center justify-center rounded-[4px] bg-cream p-6">
              <img
                [src]="image(activePhoto() || item.images[0])"
                [alt]="item | productName"
                class="aspect-square w-full object-contain"
              />
            </div>
          </div>

          <div>
            <h1 class="font-display text-[24px] font-semibold leading-tight">{{ item | productName }}</h1>
            <div class="mt-3 flex flex-wrap items-center gap-3 text-[14px]">
              <app-star-rating [value]="item.ratingAverage" />
              <span class="text-muted">({{ item.ratingCount | num }} {{ 'Reviews' | t }})</span>
              <span class="text-muted">|</span>
              @if (item.stock > 0) {
                <span class="text-stock">{{ ('In Stock' | t) }}</span>
              } @else {
                <span class="text-muted">{{ ('Out of stock' | t) }}</span>
              }
            </div>

            <div class="mt-4 flex items-baseline gap-3">
              <span class="font-display text-[24px] font-medium">{{ item.price | money }}</span>
              @if (item.compareAtPrice) {
                <span class="price-was">{{ item.compareAtPrice | money }}</span>
              }
            </div>

            <p class="mt-4 border-b border-line pb-6 text-[14px] leading-relaxed text-ink">{{ item | productDescription }}</p>

            <div class="mt-6 flex flex-wrap items-center gap-4">
              <div class="flex h-[44px] items-stretch overflow-hidden rounded-[4px] border border-black/40">
                <button
                  type="button"
                  class="w-10 text-[18px] disabled:opacity-40"
                  (click)="decrease()"
                  [disabled]="quantity() <= 1"
                  [attr.aria-label]="'Decrease quantity' | t"
                >
                  −
                </button>
                <span class="flex w-14 items-center justify-center border-x border-black/40 text-[16px]">{{ quantity() | num }}</span>
                <button
                  type="button"
                  class="w-10 text-[18px] disabled:opacity-40"
                  (click)="increase(item)"
                  [disabled]="quantity() >= item.stock"
                  [attr.aria-label]="'Increase quantity' | t"
                >
                  +
                </button>
              </div>

              <button
                type="button"
                class="btn-accent h-[44px] px-10"
                [disabled]="item.stock === 0 || adding()"
                (click)="buyNow(item)"
              >
                {{ adding() ? ('Adding…' | t) : ('Buy Now' | t) }}
              </button>

              <button
                type="button"
                class="flex h-[44px] w-[44px] items-center justify-center rounded-[4px] border border-black/40 hover:border-tangerine hover:text-tangerine"
                [class.border-tangerine]="inWishlist()"
                [class.text-tangerine]="inWishlist()"
                (click)="toggleWishlist(item)"
                [attr.aria-label]="inWishlist() ? 'Remove from wishlist' : 'Save to wishlist'"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5" [attr.fill]="inWishlist() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8">
                  <path d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.6 12 20 12 20z" stroke-linejoin="round" />
                </svg>
              </button>
            </div>

            <button
              type="button"
              class="btn-outline mt-3 w-full"
              [disabled]="item.stock === 0 || adding()"
              (click)="addToCart(item)"
            >
              {{ ('Add to cart' | t) }}
            </button>

            <div class="mt-6 overflow-hidden rounded-[4px] border border-black/40">
              <div class="flex items-start gap-4 border-b border-black/40 p-4">
                <svg viewBox="0 0 24 24" class="h-8 w-8 shrink-0" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                  <path d="M3 7h11v8H3zM14 10h4l3 3v2h-7z" stroke-linejoin="round" />
                  <circle cx="7" cy="17" r="1.6" />
                  <circle cx="17.5" cy="17" r="1.6" />
                </svg>
                <div>
                  <p class="text-[16px] font-medium">{{ ('Free Delivery' | t) }}</p>
                  <p class="mt-1 text-[12px] underline underline-offset-2">{{ ('Enter your postal code for Delivery Availability' | t) }}</p>
                </div>
              </div>
              <div class="flex items-start gap-4 p-4">
                <svg viewBox="0 0 24 24" class="h-8 w-8 shrink-0" fill="none" stroke="currentColor" stroke-width="1.4" aria-hidden="true">
                  <path d="M4 9h11a5 5 0 1 1 0 10H9M4 9l4-4M4 9l4 4" stroke-linecap="round" stroke-linejoin="round" />
                </svg>
                <div>
                  <p class="text-[16px] font-medium">{{ ('Return Delivery' | t) }}</p>
                  <p class="mt-1 text-[12px]">{{ ('Free 30 Days Delivery Returns.' | t) }} <span class="underline underline-offset-2">{{ ('Details' | t) }}</span></p>
                </div>
              </div>
            </div>

            <p class="mt-4 text-[12px] text-muted">
              SKU {{ item.sku || ('No SKU' | t) }} &middot; {{ item.category | categoryName }} &middot; {{ 'Cash on delivery' | t }}
              @if (item.photoCredit) {
                &middot; {{ 'Photograph:' | t }} {{ item.photoCredit }}
              }
            </p>
          </div>
        </div>

        <section class="mt-16 border-t border-line pt-10">
          <h2 class="text-2xl text-ink">{{ ('Customer reviews' | t) }}</h2>

          <div class="mt-6 grid gap-10 lg:grid-cols-[300px_1fr]">
            <div>
              <div class="rounded-lg border border-line p-5">
                <p class="text-3xl text-ink">{{ item.ratingAverage || '—' }}</p>
                <app-star-rating [value]="item.ratingAverage" />
                <p class="mt-1 text-xs text-stone-500">{{ 'Based on {count} reviews' | t: { count: item.ratingCount } }}</p>

                @if (item.ratingCount > 0) {
                <div class="mt-4 space-y-1">
                  @for (star of [5, 4, 3, 2, 1]; track star) {
                    <div class="flex items-center gap-2 text-xs text-stone-500">
                      <span class="w-3">{{ star | num }}</span>
                      <div class="h-1.5 flex-1 overflow-hidden rounded-full bg-stone-100">
                        <div
                          class="h-full rounded-full bg-amber-400"
                          [style.width.%]="distributionPercent(star)"
                        ></div>
                      </div>
                      <span class="w-4 text-end">{{ distribution(star) | num }}</span>
                    </div>
                  }
                </div>
                }
              </div>

              <div class="mt-6 rounded-lg border border-line p-5">
                <h3 class="text-base text-ink">{{ myReview() ? ('Update your review' | t) : ('Write a review' | t) }}</h3>

                @if (!auth.isLoggedIn()) {
                  <p class="mt-2 text-sm text-stone-600">
                    <a [routerLink]="['/login']" [queryParams]="{ returnUrl: router.url }" class="link"
                      >{{ ('Sign in' | t) }}</a
                    >
                    {{ ('to leave a review.' | t) }}
                  </p>
                } @else {
                  <form [formGroup]="reviewForm" (ngSubmit)="submitReview(item)" class="mt-4 space-y-3">
                    <div>
                      <span class="label">{{ ('Rating' | t) }}</span>
                      <div class="flex items-center gap-1">
                        @for (star of [1, 2, 3, 4, 5]; track star) {
                          <button
                            type="button"
                            (click)="reviewForm.controls.rating.setValue(star)"
                            [attr.aria-label]="star + ' stars'"
                            class="text-2xl leading-none"
                            [class.text-amber-500]="star <= reviewForm.controls.rating.value!"
                            [class.text-stone-300]="star > reviewForm.controls.rating.value!"
                          >
                            ★
                          </button>
                        }
                      </div>
                    </div>

                    <div>
                      <label class="label" [attr.for]="'review-title'">{{ ('Title' | t) }}</label>
                      <input id="review-title" class="input" formControlName="title" [attr.placeholder]="'Sum it up in a few words' | t" />
                    </div>

                    <div>
                      <label class="label" [attr.for]="'review-comment'">{{ ('Your review' | t) }}</label>
                      <textarea
                        id="review-comment"
                        rows="3"
                        class="input"
                        formControlName="comment"
                        [attr.placeholder]="'What did you like or dislike?' | t"
                      ></textarea>
                      @if (reviewForm.controls.comment.invalid && reviewForm.controls.comment.touched) {
                      @if (reviewForm.controls.comment.hasError('required')) {
                        <p class="field-error">{{ ('Please write a few words about the product.' | t) }}</p>
                      } @else {
                        <p class="field-error">{{ ('Keep it under 1000 characters.' | t) }}</p>
                      }
                      }
                    </div>

                    @if (reviewError()) {
                      <p class="text-sm text-red-600">{{ reviewError() }}</p>
                    }

                    <button type="submit" class="btn-primary w-full" [disabled]="submitting()">
                      {{ submitting() ? ('Saving…' | t) : myReview() ? ('Update review' | t) : ('Submit review' | t) }}
                    </button>
                  </form>
                }
              </div>
            </div>

            <div>
              @if (reviews().length === 0) {
                <p class="text-sm text-stone-600">{{ ('No reviews yet. Be the first to write one.' | t) }}</p>
              } @else {
                <ul class="divide-y divide-line">
                  @for (review of reviews(); track review._id) {
                    <li class="py-5 first:pt-0">
                      <div class="flex items-center justify-between gap-3">
                        <div class="flex items-center gap-2">
                          <span class="text-sm font-medium text-ink">{{ review.user?.name ?? ('Customer' | t) }}</span>
                          @if (review.user?._id === auth.user()?._id) {
                            <span class="badge bg-sand text-stone-600 ring-line">{{ ('Your review' | t) }}</span>
                          }
                        </div>
                        <span class="text-xs text-stone-500">{{ review.createdAt | fmtDate: 'day' }}</span>
                      </div>
                      <div class="mt-1"><app-star-rating [value]="review.rating" /></div>
                      @if (review.title) {
                        <p class="mt-2 text-sm font-medium text-ink">{{ review.title }}</p>
                      }
                      @if (review.comment) {
                        <p class="mt-1 text-sm leading-relaxed text-stone-700">{{ review.comment }}</p>
                      }
                    </li>
                  }
                </ul>

                <div class="mt-6">
                  <app-pagination
                    [page]="reviewsPage()"
                    [totalPages]="reviewsTotalPages()"
                    (pageChange)="loadReviews($event)"
                  />
                </div>
              }
            </div>
          </div>
        </section>

        @if (related().length > 0) {
          <section class="mt-20">
            <h2 class="section-title flex items-center gap-4">
              <span class="block h-[40px] w-[20px] shrink-0 rounded-[4px] bg-tangerine" aria-hidden="true"></span>
              {{ ('Related Item' | t) }}
            </h2>
            <div class="mt-10 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              @for (item of related(); track item._id) {
                <app-product-card [product]="item" />
              }
            </div>
          </section>
        }
      } @else {
        <div class="py-20 text-center">
          <h1 class="text-2xl text-ink">{{ ('Product not found' | t) }}</h1>
          <p class="mt-2 text-sm text-stone-600">{{ ('It may have been removed from the shop.' | t) }}</p>
          <a routerLink="/products" class="btn-primary mt-6">{{ ('Back to shop' | t) }}</a>
        </div>
      }
    </div>
  `,
})
export class ProductDetailPage {
  private readonly i18n = inject(I18n);
  private readonly productService = inject(ProductService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly toast = inject(ToastService);
  private readonly route = inject(ActivatedRoute);
  private readonly fb = inject(FormBuilder);
  protected readonly auth = inject(AuthService);
  protected readonly router = inject(Router);

  protected readonly product = signal<Product | null>(null);
  protected readonly related = signal<Product[]>([]);
  protected readonly reviews = signal<Review[]>([]);
  protected readonly summary = signal<ReviewSummary | null>(null);
  protected readonly reviewsPage = signal(1);
  protected readonly reviewsTotalPages = signal(1);
  protected readonly loading = signal(true);
  protected readonly adding = signal(false);
  protected readonly submitting = signal(false);
  protected readonly reviewError = signal<string | null>(null);
  protected readonly quantity = signal(1);
  protected readonly activePhoto = signal<string | null>(null);
  protected readonly myReview = signal<Review | null>(null);

  protected readonly reviewForm = this.fb.group({
    rating: [5, [Validators.required, Validators.min(1), Validators.max(5)]],
    title: ['', [Validators.maxLength(100)]],
    comment: ['', [Validators.required, Validators.maxLength(1000)]],
  });

  protected readonly inWishlist = computed(() => {
    const item = this.product();
    return item ? this.wishlist.ids().has(item._id) : false;
  });

  constructor() {
    this.route.paramMap.subscribe((params) => {
      const slug = params.get('slug');
      if (slug) this.loadProduct(slug);
    });
  }

  protected image(path: string): string {
    return fileUrl(path);
  }

  protected increase(item: Product): void {
    this.quantity.update((value) => Math.min(value + 1, item.stock));
  }

  protected decrease(): void {
    this.quantity.update((value) => Math.max(1, value - 1));
  }

  protected addToCart(item: Product): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.adding.set(true);
    this.cart.add(item._id, this.quantity()).subscribe({
      next: () => {
        this.adding.set(false);
        this.toast.success(this.i18n.t('{name} added to your cart', { name: this.i18n.productName(item) }));
      },
      error: () => this.adding.set(false),
    });
  }

  protected buyNow(item: Product): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.cart.add(item._id, this.quantity()).subscribe({
      next: () => this.router.navigate(['/checkout']),
      error: () => undefined,
    });
  }

  protected toggleWishlist(item: Product): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const saved = this.inWishlist();
    const request = saved ? this.wishlist.remove(item._id) : this.wishlist.add(item._id);
    request.subscribe({
      next: () => this.toast.success(this.i18n.t(saved ? 'Removed from wishlist' : 'Saved to wishlist')),
      error: () => undefined,
    });
  }

  protected distribution(star: number): number {
    const summary = this.summary();
    if (!summary) return 0;
    return summary[star as 1 | 2 | 3 | 4 | 5] ?? 0;
  }

  protected distributionPercent(star: number): number {
    const total = this.summary()?.total ?? 0;
    if (!total) return 0;
    return Math.round((this.distribution(star) / total) * 100);
  }

  protected loadReviews(page = 1): void {
    const item = this.product();
    if (!item) return;

    this.productService.reviews(item.slug, page).subscribe({
      next: (response) => {
        this.reviews.set(response.items);
        this.summary.set(response.summary);
        this.reviewsPage.set(response.pagination.page);
        this.reviewsTotalPages.set(response.pagination.totalPages || 1);

        const mine = response.items.find((review) => review.user?._id === this.auth.user()?._id);
        if (mine) {
          this.myReview.set(mine);
          this.reviewForm.patchValue({
            rating: mine.rating,
            title: mine.title,
            comment: mine.comment,
          });
        }
      },
      error: () => undefined,
    });
  }

  protected submitReview(item: Product): void {
    if (this.reviewForm.invalid) {
      this.reviewForm.markAllAsTouched();
      return;
    }
    this.submitting.set(true);
    this.reviewError.set(null);

    const value = this.reviewForm.getRawValue();
    this.productService
      .submitReview(item._id, {
        rating: value.rating ?? 5,
        title: value.title ?? '',
        comment: value.comment ?? '',
      })
      .subscribe({
        next: () => {
          this.submitting.set(false);
          this.toast.success(this.i18n.t('Thanks for your review'));
          this.loadProduct(item.slug, false);
        },
        error: (error) => {
          this.submitting.set(false);
          this.reviewError.set(error?.message ?? 'Could not save your review');
        },
      });
  }

  private loadProduct(slug: string, resetPage = true): void {
    this.loading.set(true);
    this.productService.getBySlug(slug).subscribe({
      next: (response) => {
        this.product.set(response.product);
        this.quantity.set(1);
        this.loading.set(false);
        if (resetPage) this.reviewsPage.set(1);
        this.loadReviews(resetPage ? 1 : this.reviewsPage());
        this.productService.related(slug).subscribe({
          next: (related) => this.related.set(related.items),
          error: () => this.related.set([]),
        });
      },
      error: () => {
        this.product.set(null);
        this.loading.set(false);
      },
    });
  }
}
