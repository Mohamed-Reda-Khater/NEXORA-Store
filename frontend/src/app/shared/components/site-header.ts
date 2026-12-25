import { Component, ElementRef, HostListener, inject, signal } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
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
  imports: [RouterLink, ReactiveFormsModule, TPipe, CategoryNamePipe, LangSwitch, NumPipe],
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
        <div class="border-t border-line bg-white lg:hidden">
          <div class="container-page space-y-4 py-4">
            <form (submit)="search($event)">
              <label class="sr-only" for="mobile-search">{{ ('Search products' | t) }}</label>
              <input
                id="mobile-search"
                type="search"
                class="input"
                [attr.placeholder]="'What are you looking for?' | t"
                [formControl]="searchControl"
              />
            </form>
            <div class="grid gap-1">
              <a routerLink="/" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Home' | t) }}</a>
              <a routerLink="/products" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Shop' | t) }}</a>
              @for (category of categoryList(); track category._id) {
                <a
                  [routerLink]="['/products']"
                  [queryParams]="{ category: category.slug }"
                  class="px-2 py-2 ps-6 text-[16px] text-muted hover:bg-cream"
                  (click)="closeMenu()"
                  >{{ category | categoryName }}</a
                >
              }
              <a routerLink="/orders" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Orders' | t) }}</a>
              <a routerLink="/contact" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Contact' | t) }}</a>
              <a routerLink="/about" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('About' | t) }}</a>
              <div class="px-2 py-2">
                <app-lang-switch class="lang-switch--light" />
              </div>
              @if (!auth.isLoggedIn()) {
                <a routerLink="/login" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Sign In' | t) }}</a>
                <a routerLink="/register" class="px-2 py-2 text-[16px] hover:bg-cream" (click)="closeMenu()">{{ ('Sign Up' | t) }}</a>
              }
            </div>
          </div>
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
  }
  protected readonly searchControl = new FormControl('', { nonNullable: true });

  constructor() {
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
