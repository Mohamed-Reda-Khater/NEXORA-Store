import { Component, ElementRef, HostListener, effect, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink, RouterLinkActive } from '@angular/router';
import { Category } from '../../core/models/product.model';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { CategoryService } from '../../core/services/category.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { CategoryNamePipe, NumPipe } from '../../core/i18n/catalogue.pipes';
import { LangSwitch } from './lang-switch';

@Component({
  selector: 'app-site-header',
  imports: [RouterLink, RouterLinkActive, ReactiveFormsModule, TPipe, CategoryNamePipe, LangSwitch, NumPipe],
  template: `
    <!-- Announcement bar -->
    <div class="bg-ink text-white">
      <div class="container-page flex h-12 items-center justify-center gap-3 text-[14px]">
        <p class="truncate text-center">
          {{ ('Summer Sale: free express delivery over EGP 3,000' | t) }} &ndash;
          <a routerLink="/products" class="ms-1 font-semibold underline underline-offset-2">{{ ('ShopNow' | t) }}</a>
        </p>
        <div class="ms-auto hidden items-center gap-2 text-[14px] sm:flex">
          <app-lang-switch />
        </div>
      </div>
    </div>

    <header class="sticky top-0 z-40 border-b border-line bg-white">
      <div class="container-page">
        <div class="flex h-[80px] items-center gap-4">
          <a routerLink="/" class="font-display text-[24px] font-bold leading-none">NEXORA</a>

          <nav class="ms-8 hidden items-center gap-5 lg:flex xl:gap-8">
            <a routerLink="/" class="nav-link whitespace-nowrap">{{ ('Home' | t) }}</a>
            <a routerLink="/products" class="nav-link whitespace-nowrap">{{ ('Shop' | t) }}</a>
            <a routerLink="/orders" class="nav-link whitespace-nowrap">{{ ('Orders' | t) }}</a>
            <a routerLink="/wishlist" class="nav-link whitespace-nowrap">{{ ('Wishlist' | t) }}</a>
            <a routerLink="/contact" class="nav-link whitespace-nowrap">{{ ('Contact' | t) }}</a>
            <a routerLink="/about" class="nav-link whitespace-nowrap">{{ ('About' | t) }}</a>
          </nav>

          <form class="relative ms-auto hidden md:block" (submit)="search($event)">
            <label class="sr-only" for="header-search">{{ ('Search products' | t) }}</label>
            <div class="flex w-[243px] items-center gap-2 rounded-[4px] bg-cream px-3 py-2">
              <input
                id="header-search"
                type="search"
                class="w-full bg-transparent text-[12px] text-ink placeholder:text-ink/50 focus:outline-none"
                [attr.placeholder]="'What are you looking for?' | t"
                [formControl]="searchControl"
              />
              <button type="submit" class="shrink-0 text-ink" [attr.aria-label]="'Search' | t">
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="M20 20l-3.5-3.5" stroke-linecap="round" />
                </svg>
              </button>
            </div>
          </form>

          <div class="ms-auto flex items-center gap-3 md:gap-4">
            <a routerLink="/wishlist" class="relative text-ink hover:text-tangerine" [attr.aria-label]="'Wishlist' | t">
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8">
                <path
                  d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.6 12 20 12 20z"
                  stroke-linejoin="round"
                />
              </svg>
              @if (wishlist.count() > 0) {
                <span
                  class="absolute -end-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-tangerine px-1 text-[10px] font-medium text-white"
                  >{{ wishlist.count() | num }}</span
                >
              }
            </a>

            <a routerLink="/cart" class="relative text-ink hover:text-tangerine" [attr.aria-label]="'Cart' | t">
              <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M4 5h2l2.2 10.5a2 2 0 0 0 2 1.6h6.9a2 2 0 0 0 2-1.55L21 8H7" stroke-linecap="round" stroke-linejoin="round" />
                <circle cx="10.5" cy="20" r="1.3" />
                <circle cx="18" cy="20" r="1.3" />
              </svg>
              @if (cart.itemCount() > 0) {
                <span
                  class="absolute -end-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-tangerine px-1 text-[10px] font-medium text-white"
                  >{{ cart.itemCount() | num }}</span
                >
              }
            </a>

            @if (auth.isLoggedIn()) {
              <!-- Account menu: closes on an outside click, on Escape and after a choice. -->
              <div class="relative" data-account-menu>
                <button
                  type="button"
                  class="flex max-w-[190px] cursor-pointer items-center gap-2 text-ink hover:text-tangerine"
                  [attr.aria-expanded]="accountOpen()"
                  aria-haspopup="menu"
                  [attr.aria-label]="('Account' | t) + (auth.displayName() ? ' — ' + auth.displayName() : '')"
                  (click)="accountOpen.set(!accountOpen())"
                >
                  <span class="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-full bg-cream">
                    <img
                      [src]="avatar()"
                      [alt]="auth.displayName()"
                      class="h-full w-full object-cover"
                    />
                  </span>
                  <span class="hidden truncate text-[14px] font-medium leading-none sm:inline">{{ auth.displayName() }}</span>
                </button>
                @if (accountOpen()) {
                  <div class="absolute end-0 top-11 z-50 w-56 rounded-[4px] border border-line bg-white py-2 shadow-xl shadow-ink/10" role="menu">
                    <div class="px-4 pb-2">
                      <p class="truncate text-[14px] font-medium text-ink">{{ auth.fullName() }}</p>
                      <p class="mt-0.5 text-[11px] uppercase tracking-[0.18em] text-ink/40">{{ (auth.isAdmin() ? 'Admin' : 'Customer') | t }}</p>
                    </div>
                    <a routerLink="/account" role="menuitem" class="block px-4 py-2 text-[14px] hover:bg-cream hover:text-tangerine" (click)="closeAccount()">{{ ('Manage My Account' | t) }}</a>
                    <a routerLink="/orders" role="menuitem" class="block px-4 py-2 text-[14px] hover:bg-cream hover:text-tangerine" (click)="closeAccount()">{{ ('My Orders' | t) }}</a>
                    <a routerLink="/wishlist" role="menuitem" class="block px-4 py-2 text-[14px] hover:bg-cream hover:text-tangerine" (click)="closeAccount()">{{ ('My Wishlist' | t) }}</a>
                    @if (auth.isAdmin()) {
                      <a routerLink="/admin/overview" role="menuitem" class="block border-t border-line px-4 py-2 text-[14px] hover:bg-cream hover:text-tangerine" (click)="closeAccount()"
                        >{{ ('Admin dashboard' | t) }}</a
                      >
                    }
                    <button
                      type="button"
                      role="menuitem"
                      class="block w-full border-t border-line px-4 py-2 text-start text-[14px] hover:bg-cream hover:text-tangerine"
                      (click)="signOut()"
                    >
                      {{ ('Log Out' | t) }}
                    </button>
                  </div>
                }
              </div>
            } @else {
              <a routerLink="/login" class="hidden whitespace-nowrap text-[16px] text-ink hover:text-tangerine sm:inline-flex">{{ ('Sign In' | t) }}</a>
              <a routerLink="/register" class="hidden whitespace-nowrap rounded-[4px] bg-tangerine px-5 py-2.5 text-[16px] font-medium text-white hover:bg-tangerine-dark sm:inline-flex"
                >{{ ('Sign Up' | t) }}</a
              >
            }
          </div>
          <button
            type="button"
            class="btn-ghost -ms-2 lg:hidden"
            (click)="menuOpen.set(!menuOpen())"
            [attr.aria-expanded]="menuOpen()"
            [attr.aria-label]="'Open menu' | t"
          >
            <svg viewBox="0 0 24 24" class="h-6 w-6" fill="none" stroke="currentColor" stroke-width="2">
              <path d="M4 7h16M4 12h16M4 17h16" stroke-linecap="round" />
            </svg>
          </button>

        </div>
      </div>

      @if (menuOpen()) {
        <div class="fixed inset-0 z-50 lg:hidden">
          <div class="absolute inset-0 bg-ink/40" (click)="closeMenu()" aria-hidden="true"></div>
          <aside
            class="absolute inset-y-0 start-0 flex w-[86%] max-w-[360px] flex-col bg-white shadow-2xl"
            role="dialog"
            aria-modal="true"
            [attr.aria-label]="'Menu' | t"
          >
            <div class="flex h-16 shrink-0 items-center justify-between border-b border-line px-4">
              <span class="font-display text-[20px] font-bold leading-none">NEXORA</span>
              <button
                type="button"
                class="flex h-10 w-10 items-center justify-center rounded-[4px] text-ink hover:bg-cream"
                (click)="closeMenu()"
                [attr.aria-label]="'Close menu' | t"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5" fill="none" stroke="currentColor" stroke-width="2">
                  <path d="M6 6l12 12M18 6L6 18" stroke-linecap="round" />
                </svg>
              </button>
            </div>

            <div class="flex-1 overflow-y-auto px-4 pb-8 pt-4">
              <form (submit)="search($event)" class="mb-4">
                <label class="sr-only" for="mobile-search">{{ ('Search products' | t) }}</label>
                <input
                  id="mobile-search"
                  type="search"
                  class="input"
                  [attr.placeholder]="'What are you looking for?' | t"
                  [formControl]="searchControl"
                />
              </form>

              <nav class="grid gap-0.5" [attr.aria-label]="'Menu' | t">
              <a
                routerLink="/"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 11l8-7 8 7v8a1 1 0 0 1-1 1h-5v-6H10v6H5a1 1 0 0 1-1-1z" stroke-linejoin="round" /></svg>
                <span>{{ ('Home' | t) }}</span>
              </a>
              <a
                routerLink="/products"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 8h16l-1.2 11.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8z" stroke-linejoin="round" /><path d="M9 8V6a3 3 0 0 1 6 0v2" stroke-linecap="round" /></svg>
                <span>{{ ('Shop' | t) }}</span>
              </a>
              <a
                routerLink="/orders"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M7 3h10a1 1 0 0 1 1 1v17l-3-2-3 2-3-2-3 2V4a1 1 0 0 1 1-1z" stroke-linejoin="round" /><path d="M9 8h6M9 12h6" stroke-linecap="round" /></svg>
                <span>{{ ('Orders' | t) }}</span>
              </a>
              <a
                routerLink="/wishlist"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M12 20s-7-4.4-7-9.2A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.8C19 15.6 12 20 12 20z" stroke-linejoin="round" /></svg>
                <span>{{ ('Wishlist' | t) }}</span>
              </a>
              <a
                routerLink="/contact"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M4 6h16a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1z" stroke-linejoin="round" /><path d="M3.5 7.5L12 13l8.5-5.5" stroke-linecap="round" /></svg>
                <span>{{ ('Contact' | t) }}</span>
              </a>
              <a
                routerLink="/about"
                routerLinkActive="bg-cream font-medium text-tangerine"
                [routerLinkActiveOptions]="{ exact: true }"
                class="flex items-center gap-3 rounded-[4px] px-3 py-2.5 text-[15px] text-ink hover:bg-cream"
                (click)="closeMenu()"
              >
                <svg viewBox="0 0 24 24" class="h-5 w-5 shrink-0" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="12" cy="12" r="8.5" /><path d="M12 11v5M12 8.2v.1" stroke-linecap="round" /></svg>
                <span>{{ ('About' | t) }}</span>
              </a>
              </nav>

              <p class="mb-2 mt-5 px-3 text-[11px] font-medium uppercase tracking-[0.18em] text-ink/40">{{ ('Categories' | t) }}</p>
              <nav class="grid gap-0.5" [attr.aria-label]="'Categories' | t">
                @for (category of categoryList(); track category._id) {
                  <a
                    [routerLink]="['/products']"
                    [queryParams]="{ category: category.slug }"
                    class="rounded-[4px] px-3 py-2 text-[14px] text-muted hover:bg-cream hover:text-ink"
                    (click)="closeMenu()"
                    >{{ category | categoryName }}</a
                  >
                }
              </nav>

              <div class="mt-5 border-t border-line pt-4">
                <app-lang-switch />
              </div>

              @if (!auth.isLoggedIn()) {
                <div class="mt-5 grid gap-2">
                  <a routerLink="/register" class="btn-primary w-full text-center" (click)="closeMenu()">{{ ('Sign Up' | t) }}</a>
                  <a routerLink="/login" class="btn-outline w-full text-center" (click)="closeMenu()">{{ ('Sign In' | t) }}</a>
                </div>
              }
            </div>
          </aside>
        </div>
      }
    </header>
  `,
})
export class SiteHeader {
  private readonly router = inject(Router);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly categoryService = inject(CategoryService);
  protected readonly auth = inject(AuthService);
  protected readonly cart = inject(CartService);
  protected readonly wishlist = inject(WishlistService);

  protected readonly categoryList = signal<Category[]>([]);
  protected readonly menuOpen = signal(false);
  protected readonly accountOpen = signal(false);

  /** Profile picture when the customer has uploaded one. */
  protected avatar(): string {
    return this.auth.avatarUrl();
  }

  protected closeAccount(): void {
    this.accountOpen.set(false);
  }

  /** Any click outside the menu closes it, the toggle button included in the check. */
  @HostListener('document:click', ['$event'])
  protected onDocumentClick(event: MouseEvent): void {
    if (!this.accountOpen()) return;
    const root = this.host.nativeElement.querySelector('[data-account-menu]');
    if (root && !root.contains(event.target as Node)) this.accountOpen.set(false);
  }

  @HostListener('document:keydown.escape')
  protected onEscape(): void {
    if (this.accountOpen()) this.accountOpen.set(false);
    if (this.menuOpen()) this.menuOpen.set(false);
  }
  protected readonly searchControl = new FormControl('', { nonNullable: true });

  constructor() {
    // Keep the page behind the drawer still while it is open.
    effect(() => {
      document.body.style.overflow = this.menuOpen() ? 'hidden' : '';
    });
    // A route change always leaves the drawer closed.
    this.router.events.subscribe(() => {
      if (this.menuOpen()) this.closeMenu();
    });
    this.categoryService.list().subscribe({
      next: (response) => this.categoryList.set(response.items),
      error: () => undefined,
    });
  }

  protected search(event: Event): void {
    event.preventDefault();
    const term = this.searchControl.value.trim();
    this.router.navigate(['/products'], { queryParams: term ? { q: term } : {} });
    this.closeMenu();
  }

  protected closeMenu(): void {
    this.menuOpen.set(false);
  }

  protected signOut(): void {
    this.auth.logout('/');
    this.cart.reset();
    this.wishlist.reset();
  }
}
