import { Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Product } from '../../core/models/product.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ProductService } from '../../core/services/product.service';
import { ToastService } from '../../core/services/toast.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { ProductCard } from '../../shared/components/product-card';
import { EmptyState } from '../../shared/components/empty-state';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { NumPipe } from '../../core/i18n/catalogue.pipes';
import { I18n } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-wishlist-page',
  imports: [RouterLink, ProductCard, EmptyState, LoadingSpinner, TPipe, NumPipe],
  template: `
    <div class="container-page pb-10 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('Wishlist' | t) }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner label="Loading your wishlist…" />
      } @else if (wishlist.items().length === 0) {
        <div class="mt-8">
          <app-empty-state
            [attr.title]="'Nothing saved yet' | t"
            message="Tap the heart on any product to keep it here."
            actionLabel="Browse the shop"
            actionLink="/products"
          />
        </div>
      } @else {
        <div class="mt-10 flex flex-wrap items-center justify-between gap-4">
          <h1 class="font-display text-[20px] font-medium">{{ 'Wishlist' | t }} ({{ wishlist.count() | num }})</h1>
          <button type="button" class="btn-outline" (click)="moveAllToBag()" [disabled]="moving()">
            {{ moving() ? ('Adding…' | t) : ('Move All To Bag' | t) }}
          </button>
        </div>

        <div class="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
          @for (product of wishlist.items(); track product._id) {
            <app-product-card [product]="product" [removable]="true" />
          }
        </div>

        @if (suggestions().length > 0) {
          <section class="mt-16">
            <div class="flex flex-wrap items-center justify-between gap-4">
              <h2 class="section-title flex items-center gap-4">
                <span class="block h-[40px] w-[20px] shrink-0 rounded-[4px] bg-tangerine" aria-hidden="true"></span>
                {{ ('Just For You' | t) }}
              </h2>
              <a routerLink="/products" class="btn-accent btn-sm">{{ ('See All' | t) }}</a>
            </div>

            <div class="mt-8 grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-4">
              @for (product of suggestions(); track product._id) {
                <app-product-card [product]="product" />
              }
            </div>
          </section>
        }
      }
    </div>
  `,
})
export class WishlistPage {
  private readonly i18n = inject(I18n);
  protected readonly wishlist = inject(WishlistService);
  private readonly cart = inject(CartService);
  private readonly auth = inject(AuthService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  private readonly products = inject(ProductService);

  protected readonly loading = signal(true);
  protected readonly moving = signal(false);
  protected readonly catalogue = signal<Product[]>([]);

  protected readonly suggestions = computed(() => {
    const saved = new Set(this.wishlist.items().map((product) => product._id));
    return this.catalogue()
      .filter((product) => !saved.has(product._id))
      .slice(0, 4);
  });

  constructor() {
    const request = this.wishlist.load();
    if (!request) {
      this.loading.set(false);
    } else {
      request.subscribe({
        next: () => this.loading.set(false),
        error: () => this.loading.set(false),
      });
    }

    this.products.list({ limit: 8, sort: 'newest' }).subscribe({
      next: (response) => this.catalogue.set(response.items),
      error: () => undefined,
    });
  }

  protected moveAllToBag(): void {
    if (!this.auth.isLoggedIn()) {
      this.router.navigate(['/login'], { queryParams: { returnUrl: '/wishlist' } });
      return;
    }
    const items = this.wishlist.items();
    if (items.length === 0) return;

    this.moving.set(true);
    let done = 0;
    for (const product of items) {
      this.cart.add(product._id, 1).subscribe({
        next: () => {
          done += 1;
          if (done === items.length) {
            this.moving.set(false);
            this.toast.success(this.i18n.t('{name} added to your cart', { name: this.i18n.plural(done, 'pieces') }));
          }
        },
        error: () => {
          done += 1;
          if (done === items.length) this.moving.set(false);
        },
      });
    }
  }
}
