import { Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterOutlet } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { filter, map } from 'rxjs';
import { SiteHeader } from './shared/components/site-header';
import { SiteFooter } from './shared/components/site-footer';
import { ToastHost } from './shared/components/toast-host';
import { AuthService } from './core/services/auth.service';
import { CartService } from './core/services/cart.service';
import { WishlistService } from './core/services/wishlist.service';
import { I18n } from './core/i18n/i18n.service';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SiteHeader, SiteFooter, ToastHost],
  templateUrl: './app.html',
})
export class App {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);
  // Instantiated here so the saved language is applied before the first paint.
  private readonly i18n = inject(I18n);

  private readonly currentUrl = toSignal(
    this.router.events.pipe(
      filter((event): event is NavigationEnd => event instanceof NavigationEnd),
      map((event) => event.urlAfterRedirects)
    ),
    { initialValue: this.router.url }
  );

  readonly isChromeless = computed(
    () => this.currentUrl().startsWith('/admin') || this.currentUrl().startsWith('/lab')
  );
  readonly ready = signal(false);

  constructor() {
    if (this.auth.isLoggedIn()) {
      this.cart.load()?.subscribe({ error: () => undefined });
      this.wishlist.load()?.subscribe({ error: () => undefined });
      this.auth.loadProfile().subscribe({
        error: () => undefined,
        complete: () => this.ready.set(true),
      });
    } else {
      this.ready.set(true);
    }
  }
}
