import { Component, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { CartItem } from '../../core/models/cart.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { ToastService } from '../../core/services/toast.service';
import { fileUrl } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { EmptyState } from '../../shared/components/empty-state';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-cart-page',
  imports: [RouterLink, MoneyPipe, EmptyState, LoadingSpinner, TPipe, ProductNamePipe, NumPipe],
  template: `
    <div class="container-page pb-10 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('Cart' | t) }}</span>
      </nav>

      @if (loading()) {
        <app-loading-spinner label="Loading your cart…" />
      } @else if (!auth.isLoggedIn()) {
        <div class="mt-8">
          <app-empty-state
            [attr.title]="'Sign in to see your cart' | t"
            message="Your cart is saved to your account, so it follows you between devices."
            actionLabel="Sign in"
            actionLink="/login"
          />
        </div>
      } @else if (!cart() || cart()!.items.length === 0) {
        <div class="mt-8">
          <app-empty-state
            [attr.title]="'Your cart is empty' | t"
            message="Browse the shop and add a few pieces to get started."
            actionLabel="Start shopping"
            actionLink="/products"
          />
        </div>
      } @else {
        <div class="mt-10">
          <div class="hidden grid-cols-[2.4fr_1fr_1fr_1fr_auto] items-center gap-4 rounded-[4px] bg-cream px-6 py-4 text-[16px] font-medium sm:grid">
            <span>{{ ('Product' | t) }}</span>
            <span>{{ ('Price' | t) }}</span>
            <span>{{ ('Quantity' | t) }}</span>
            <span>{{ ('Subtotal' | t) }}</span>
            <span class="w-6"></span>
          </div>

          @for (item of cart()!.items; track item.product._id) {
            <div class="flex items-center gap-4 border-b border-line py-5 sm:grid sm:grid-cols-[2.4fr_1fr_1fr_1fr_auto] sm:items-center sm:px-6">
              <div class="flex min-w-0 flex-1 items-center gap-4">
                <a
                  [routerLink]="['/products', item.product.slug]"
                  class="h-[88px] w-[88px] shrink-0 overflow-hidden rounded-[4px] bg-cream p-1 sm:h-[54px] sm:w-[54px]"
                >
                  <img [src]="image(item.product.images[0])" [alt]="item.product | productName" class="h-full w-full object-contain" />
                </a>
                <div class="min-w-0 flex-1">
                  <a [routerLink]="['/products', item.product.slug]" class="block text-[15px] font-medium leading-snug hover:text-tangerine sm:truncate sm:text-[16px]">
                    {{ item.product | productName }}
                  </a>
                  <p class="mt-1 text-[13px] text-muted sm:hidden">{{ item.product.price | money }} {{ 'each' | t }}</p>
                  <p class="mt-1 text-[15px] font-semibold sm:hidden">{{ item.lineTotal | money }}</p>
                  <div class="mt-2 flex items-center gap-3 sm:hidden">
                    <div class="flex h-9 w-[108px] items-stretch overflow-hidden rounded-[4px] border border-black/40">
                      <button
                        type="button"
                        class="w-9 text-[16px] disabled:opacity-40"
                        [disabled]="item.quantity <= 1 || busy()"
                        (click)="setQuantity(item, item.quantity - 1)"
                        [attr.aria-label]="'Decrease quantity' | t"
                      >
                        −
                      </button>
                      <span class="flex flex-1 items-center justify-center border-x border-black/40 text-[14px]">{{ item.quantity | num }}</span>
                      <button
                        type="button"
                        class="w-9 text-[16px] disabled:opacity-40"
                        [disabled]="item.quantity >= item.product.stock || busy()"
                        (click)="setQuantity(item, item.quantity + 1)"
                        [attr.aria-label]="'Increase quantity' | t"
                      >
                        +
                      </button>
                    </div>
                    <button
                      type="button"
                      class="flex h-9 w-9 items-center justify-center rounded-[4px] border border-line text-ink hover:text-tangerine disabled:opacity-40"
                      [disabled]="busy()"
                      (click)="remove(item)"
                      [attr.aria-label]="'Remove ' + item.product.name"
                    >
                      <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
                        <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>

              <p class="hidden text-[16px] sm:block">{{ item.product.price | money }}</p>

              <div class="hidden h-[40px] w-[100px] items-stretch overflow-hidden rounded-[4px] border border-black/40 sm:flex">
                <button
                  type="button"
                  class="w-8 text-[16px] disabled:opacity-40"
                  [disabled]="item.quantity <= 1 || busy()"
                  (click)="setQuantity(item, item.quantity - 1)"
                  [attr.aria-label]="'Decrease quantity' | t"
                >
                  −
                </button>
                <span class="flex flex-1 items-center justify-center border-x border-black/40 text-[14px]">{{ item.quantity | num }}</span>
                <button
                  type="button"
                  class="w-8 text-[16px] disabled:opacity-40"
                  [disabled]="item.quantity >= item.product.stock || busy()"
                  (click)="setQuantity(item, item.quantity + 1)"
                  [attr.aria-label]="'Increase quantity' | t"
                >
                  +
                </button>
              </div>

              <p class="hidden text-[16px] font-medium sm:block">{{ item.lineTotal | money }}</p>

              <button
                type="button"
                class="hidden h-6 w-6 items-center justify-center justify-self-end text-ink hover:text-tangerine disabled:opacity-40 sm:flex"
                [disabled]="busy()"
                (click)="remove(item)"
                [attr.aria-label]="'Remove ' + item.product.name"
              >
                <svg viewBox="0 0 24 24" class="h-4 w-4" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
                </svg>
              </button>
            </div>
          }

          <div class="mt-6">
            <div class="flex items-center justify-between border-t border-line pt-4 text-[16px] font-semibold sm:hidden">
              <span>{{ 'Total' | t }}</span>
              <span>{{ cart()!.total | money }}</span>
            </div>
            <div class="mt-4 flex flex-col gap-3 sm:mt-0 sm:flex-row sm:items-center sm:gap-4">
              <button type="button" class="btn-primary w-full sm:w-auto" (click)="refresh()" [disabled]="busy()">{{ ('Update Cart' | t) }}</button>
              <a routerLink="/products" class="btn-outline w-full text-center sm:w-auto">{{ ('Return To Shop' | t) }}</a>
            </div>
          </div>

          <div class="mt-10 grid gap-8 lg:grid-cols-[1fr_430px]">
            <div></div>
            <div class="rounded-[4px] border border-black/40 p-6">
              <h2 class="text-[20px] font-medium">{{ ('Cart Total' | t) }}</h2>
              <dl class="mt-4 space-y-4 text-[16px]">
                <div class="flex justify-between border-b border-line pb-4">
                  <dt>{{ ('Subtotal:' | t) }}</dt>
                  <dd>{{ cart()!.subtotal | money }}</dd>
                </div>
                <div class="flex justify-between border-b border-line pb-4">
                  <dt>{{ ('Shipping:' | t) }}</dt>
                  <dd>{{ cart()!.shippingFee === 0 ? ('Free' | t) : (cart()!.shippingFee | money) }}</dd>
                </div>
                <div class="flex justify-between">
                  <dt>{{ ('Total:' | t) }}</dt>
                  <dd class="font-medium">{{ cart()!.total | money }}</dd>
                </div>
              </dl>

              @if (cart()!.shippingFee > 0) {
                <p class="mt-4 rounded-[4px] bg-cream px-3 py-2 text-[13px] text-muted">
                  {{ 'Spend {amount} more for free delivery.' | t: { amount: (remainingForFreeShipping() | money) } }}
                </p>
              }

              <button type="button" class="btn-accent mt-6 w-full" (click)="goToCheckout()">
                {{ ('Proceed to checkout' | t) }}
              </button>
              <p class="mt-3 text-center text-[13px] text-muted">{{ ('Cash on delivery available' | t) }}</p>
            </div>
          </div>
        </div>
      }
    </div>
  `,
})
export class CartPage {
  private readonly i18n = inject(I18n);
  private readonly cartService = inject(CartService);
  private readonly toast = inject(ToastService);
  private readonly router = inject(Router);
  protected readonly auth = inject(AuthService);

  protected readonly cart = this.cartService.cart;
  protected readonly loading = signal(true);
  protected readonly busy = signal(false);

  constructor() {
    const request = this.cartService.load();
    if (!request) {
      this.loading.set(false);
      return;
    }
    request.subscribe({
      next: () => this.loading.set(false),
      error: () => this.loading.set(false),
    });
  }

  protected image(path: string): string {
    return fileUrl(path);
  }

  protected remainingForFreeShipping(): number {
    const current = this.cart();
    if (!current) return 0;
    return Math.max(0, current.freeShippingThreshold - current.subtotal);
  }

  protected setQuantity(item: CartItem, quantity: number): void {
    if (quantity < 1) {
      this.remove(item);
      return;
    }
    this.busy.set(true);
    this.cartService.updateQuantity(item.product._id, quantity).subscribe({
      next: () => this.busy.set(false),
      error: () => this.busy.set(false),
    });
  }

  protected remove(item: CartItem): void {
    this.busy.set(true);
    this.cartService.remove(item.product._id).subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(this.i18n.t('{name} removed from your cart', { name: this.i18n.productName(item.product) }));
      },
      error: () => this.busy.set(false),
    });
  }

  protected refresh(): void {
    const request = this.cartService.load();
    if (!request) return;
    this.busy.set(true);
    request.subscribe({
      next: () => {
        this.busy.set(false);
        this.toast.success(this.i18n.t('Cart updated'));
      },
      error: () => this.busy.set(false),
    });
  }

  protected goToCheckout(): void {
    this.router.navigate(['/checkout']);
  }
}
