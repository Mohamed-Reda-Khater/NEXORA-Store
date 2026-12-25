import { Component, inject, input, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { fileUrl } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { StarRating } from './star-rating';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-product-card',
  imports: [RouterLink, MoneyPipe, StarRating, TPipe, ProductNamePipe, NumPipe],
  template: `
    <article class="group flex h-full flex-col">
      <div class="tile">
        <a [routerLink]="['/products', product().slug]" class="block bg-cream p-6 pb-6">
          <img
            [src]="image()"
            [alt]="product() | productName"
            loading="lazy"
            class="aspect-square w-full object-contain transition-transform duration-500 group-hover:scale-[1.03]"
          />
        </a>

        <div class="absolute end-3 top-3 flex flex-col gap-2">
          @if (removable()) {
            <button
              type="button"
              class="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-tangerine hover:text-white"
              (click)="toggleWishlist()"
              [attr.aria-label]="'Remove ' + product().name + ' from wishlist'"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13M10 11v6M14 11v6" stroke-linecap="round" stroke-linejoin="round" />
              </svg>
            </button>
          } @else {
            <button
              type="button"
              class="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-tangerine hover:text-white"
              [class.!bg-tangerine]="inWishlist()"
              [class.!text-white]="inWishlist()"
              (click)="toggleWishlist()"
              [attr.aria-label]="inWishlist() ? 'Remove from wishlist' : 'Save to wishlist'"
            >
              <svg viewBox="0 0 24 24" class="h-4 w-4" [attr.fill]="inWishlist() ? 'currentColor' : 'none'" stroke="currentColor" stroke-width="1.8">
                <path d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.6 12 20 12 20z" stroke-linejoin="round" />
              </svg>
            </button>
          }
          <a
            [routerLink]="['/products', product().slug]"
            class="flex h-[34px] w-[34px] items-center justify-center rounded-full bg-white text-ink transition-colors hover:bg-tangerine hover:text-white"
            [attr.aria-label]="'View product' | t"
          >
            <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="1.8">
              <path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z" stroke-linejoin="round" />
              <circle cx="12" cy="12" r="2.6" />
            </svg>
          </a>
        </div>

        @if (product().stock === 0) {
          <span class="absolute start-3 top-3 rounded-[4px] bg-ink px-3 py-1 text-[12px] text-white">{{ ('Sold out' | t) }}</span>
        } @else if (discount() > 0) {
          <span class="absolute start-3 top-3 rounded-[4px] bg-tangerine px-3 py-1 text-[12px] text-white">-{{ discount() | num }}%</span>
        }

        <button
          type="button"
          class="absolute inset-x-0 bottom-0 flex items-center justify-center gap-2 bg-ink py-2.5 text-[16px] font-medium text-white opacity-0 transition-opacity group-hover:opacity-100 disabled:cursor-not-allowed"
          [class.opacity-100]="product().stock === 0"
          [disabled]="product().stock === 0 || busy()"
          (click)="addToCart()"
        >
          <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
            <path d="M4 5h2l2.2 10.5a2 2 0 0 0 2 1.6h6.9a2 2 0 0 0 2-1.55L21 8H7" stroke-linecap="round" stroke-linejoin="round" />
            <circle cx="10.5" cy="20" r="1.3" />
            <circle cx="18" cy="20" r="1.3" />
          </svg>
          {{ product().stock === 0 ? ('Sold out' | t) : busy() ? ('Adding…' | t) : ('Add To Cart' | t) }}
        </button>
      </div>

      <div class="mt-4 flex flex-1 flex-col">
        <h3 class="text-[16px] font-medium leading-snug">
          <a [routerLink]="['/products', product().slug]" class="transition-colors hover:text-tangerine">{{ product() | productName }}</a>
        </h3>

        <div class="mt-2 flex items-baseline gap-3">
          <span class="price">{{ product().price | money }}</span>
          @if (product().compareAtPrice) {
            <span class="price-was">{{ product().compareAtPrice | money }}</span>
          }
        </div>

        <div class="mt-2 flex items-center gap-2">
          <app-star-rating [value]="product().ratingAverage" />
          <span class="text-[14px] text-muted">({{ product().ratingCount | num }})</span>
        </div>
      </div>
    </article>
  `,
})
export class ProductCard {
  private readonly i18n = inject(I18n);
  readonly product = input.required<Product>();
  /** On the wishlist page the heart becomes a remove control. */
  readonly removable = input(false);

  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  private readonly toast = inject(ToastService);

  protected readonly busy = signal(false);

  protected image(): string {
    return fileUrl(this.product().images[0]);
  }

  protected discount(): number {
    const { price, compareAtPrice } = this.product();
    if (!compareAtPrice || compareAtPrice <= price) return 0;
    return Math.round(((compareAtPrice - price) / compareAtPrice) * 100);
  }

  protected inWishlist(): boolean {
    return this.wishlist.ids().has(this.product()._id);
  }

  protected addToCart(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    this.busy.set(true);
    this.cart.add(this.product()._id, 1).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(this.i18n.t('{name} added to your cart', { name: this.i18n.productName(this.product()) }));
      },
      error: () => this.busy.set(false),
    });
  }

  protected toggleWishlist(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: this.router.url } });
      return;
    }
    const wasSaved = this.inWishlist();
    const request = wasSaved
      ? this.wishlist.remove(this.product()._id)
      : this.wishlist.add(this.product()._id);

    request.subscribe({
      next: () => this.toast.success(this.i18n.t(wasSaved ? 'Removed from your wishlist' : 'Saved to your wishlist')),
      error: () => undefined,
    });
  }
}
