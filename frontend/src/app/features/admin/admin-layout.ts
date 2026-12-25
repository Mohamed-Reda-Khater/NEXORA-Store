import { Component, inject } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { LangSwitch } from '../../shared/components/lang-switch';

@Component({
  selector: 'app-admin-layout',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, TPipe, LangSwitch],
  template: `
    <div class="min-h-screen bg-cream">
      <div class="mx-auto flex min-h-screen max-w-[1400px] items-stretch">
        <aside class="hidden w-60 shrink-0 bg-ink text-cream lg:flex lg:flex-col">
          <div class="border-b border-cream/15 px-5 py-6">
            <a routerLink="/" class="flex items-baseline gap-1">
              <span class="font-display text-2xl font-bold leading-none">NEXORA</span>
              <span class="mb-0.5 h-1.5 w-1.5 rounded-full bg-tangerine"></span>
            </a>
            <p class="mt-2 text-[10px] font-semibold uppercase tracking-[0.22em] text-cream/40">{{ ('Admin' | t) }}</p>
          </div>

          <nav class="flex-1 space-y-1 px-3 py-4">
            @for (item of nav; track item.path) {
              <a
                [routerLink]="item.path"
                routerLinkActive="bg-cream text-ink shadow-[inset_2px_0_0_#db4444]"
                class="flex items-center justify-between rounded-[3px] px-3 py-2.5 text-[13px] font-medium text-cream/65 transition-colors hover:bg-cream/10 hover:text-cream"
              >
                <span>{{ item.label | t }}</span>
              </a>
            }
          </nav>

          <div class="border-t border-cream/15 p-4">
            <p class="text-[11px] uppercase tracking-[0.16em] text-cream/40">{{ ('Signed in' | t) }}</p>
            <p class="mt-1 text-sm">{{ auth.fullName() }}</p>
            <div class="mt-3">
              <app-lang-switch />
            </div>
            <div class="mt-3 flex gap-3 text-[11px] uppercase tracking-wider">
              <a routerLink="/" class="text-saffron hover:text-white">{{ ('Store' | t) }}</a>
              <button type="button" class="text-cream/50 hover:text-white" (click)="signOut()">{{ ('Sign out' | t) }}</button>
            </div>
          </div>
        </aside>

        <div class="min-w-0 flex-1">
          <header class="border-b-2 border-ink bg-cream">
            <div class="flex items-center justify-between gap-4 px-5 py-3.5 sm:px-8">
              <a routerLink="/" class="text-[11px] font-semibold uppercase tracking-[0.16em] text-ink/60 hover:text-ink">
                {{ ('← Back to store' | t) }}
              </a>
              <div class="flex items-center gap-3 text-sm">
                <app-lang-switch class="lang-switch--light" />
                <span class="hidden text-ink/60 sm:inline">{{ auth.user()?.email }}</span>
                <button type="button" class="text-[11px] font-semibold uppercase tracking-[0.16em] text-tangerine hover:underline" (click)="signOut()">
                  {{ ('Sign out' | t) }}
                </button>
              </div>
            </div>

            <nav class="flex gap-1 overflow-x-auto border-t border-ink/10 px-2 py-2 lg:hidden">
              @for (item of nav; track item.path) {
                <a
                  [routerLink]="item.path"
                  routerLinkActive="bg-ink text-cream"
                  class="whitespace-nowrap rounded-sm px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-ink/60"
                  >{{ item.label | t }}</a
                >
              }
            </nav>
          </header>

          <main class="px-5 py-8 sm:px-8 lg:px-10 lg:py-10">
            <router-outlet />
          </main>
        </div>
      </div>
    </div>
  `,
})
export class AdminLayout {
  private readonly router = inject(Router);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  protected readonly auth = inject(AuthService);

  protected readonly nav = [
    { path: 'overview', label: 'Overview', hint: '01' },
    { path: 'products', label: 'Products', hint: '02' },
    { path: 'categories', label: 'Categories', hint: '03' },
    { path: 'orders', label: 'Orders', hint: '04' },
    { path: 'customers', label: 'Customers', hint: '05' },
  ];

  protected signOut(): void {
    this.auth.logout('/login');
    this.cart.reset();
    this.wishlist.reset();
  }
}
