import { Component, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { environment } from '../../../environments/environment';
import { Address } from '../../core/models/user.model';
import { CheckoutPayload, ShippingAddress } from '../../core/models/order.model';
import { AddressService } from '../../core/services/address.service';
import { AuthService } from '../../core/services/auth.service';
import { CartService } from '../../core/services/cart.service';
import { OrderService } from '../../core/services/order.service';
import { PaymentService } from '../../core/services/payment.service';
import { ToastService } from '../../core/services/toast.service';
import { fileUrl } from '../../core/utils';
import { MoneyPipe } from '../../core/pipes/money.pipe';
import { EmptyState } from '../../shared/components/empty-state';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { NumPipe, ProductNamePipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-checkout-page',
  imports: [ReactiveFormsModule, RouterLink, MoneyPipe, EmptyState, LoadingSpinner, TPipe, ProductNamePipe, NumPipe],
  template: `
    <div class="container-page pb-10 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <a routerLink="/cart">{{ ('Cart' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('Checkout' | t) }}</span>
      </nav>
      <h1 class="mt-10 font-display text-[36px] font-medium leading-tight">{{ ('Billing Details' | t) }}</h1>

      @if (loading()) {
        <app-loading-spinner label="Preparing checkout…" />
      } @else if (!cart() || cart()!.items.length === 0) {
        <div class="mt-8">
          <app-empty-state
            [attr.title]="'Your cart is empty' | t"
            message="Add a few products before checking out."
            actionLabel="Browse the shop"
            actionLink="/products"
          />
        </div>
      } @else {
        <form [formGroup]="form" (ngSubmit)="placeOrder()" class="mt-8 grid gap-10 lg:grid-cols-[1fr_430px]">
          <div class="space-y-8">
            <section>
              <h2 class="text-[20px] font-medium">{{ ('Delivery address' | t) }}</h2>

              @if (addresses().length > 0) {
                <div class="mt-4 space-y-3">
                  @for (address of addresses(); track address._id) {
                    <label
                      class="flex cursor-pointer gap-3 rounded-[4px] border p-4"
                      [class.border-ink]="selectedAddressId() === address._id && !useNewAddress()"
                      [class.border-line]="selectedAddressId() !== address._id || useNewAddress()"
                    >
                      <input
                        type="radio"
                        name="address"
                        class="mt-1 h-4 w-4 accent-tangerine"
                        [checked]="selectedAddressId() === address._id && !useNewAddress()"
                        (change)="selectAddress(address)"
                      />
                      <span class="text-sm">
                        <span class="flex items-center gap-2 font-medium text-ink">
                          {{ address.fullName }}
                          <span class="badge bg-sand text-stone-600 ring-line">{{ address.label }}</span>
                          @if (address.isDefault) {
                            <span class="badge bg-emerald-50 text-emerald-700 ring-emerald-200">{{ ('Default' | t) }}</span>
                          }
                        </span>
                        <span class="mt-1 block text-stone-600">
                          {{ address.street }}, {{ address.city }}
                          @if (address.state) {
                            , {{ address.state }}
                          }
                          @if (address.postalCode) {
                            , {{ address.postalCode }}
                          }
                          , {{ address.country }}
                        </span>
                        <span class="mt-0.5 block text-stone-500">{{ address.phone }}</span>
                      </span>
                    </label>
                  }

                  <label
                    class="flex cursor-pointer items-center gap-3 rounded-[4px] border p-4 text-sm"
                    [class.border-ink]="useNewAddress()"
                    [class.border-line]="!useNewAddress()"
                  >
                    <input
                      type="radio"
                      name="address"
                      class="h-4 w-4 accent-tangerine"
                      [checked]="useNewAddress()"
                      (change)="useNewAddress.set(true)"
                    />
                    {{ ('Use a different address' | t) }}
                  </label>
                </div>
              }

              @if (useNewAddress() || addresses().length === 0) {
                <div formGroupName="newAddress" class="mt-4 grid gap-4 sm:grid-cols-2">
                  <div class="sm:col-span-2">
                    <label class="label" for="fullName">{{ ('Full name' | t) }} <span class="text-tangerine">*</span></label>
                    <input id="fullName" class="input" formControlName="fullName" autocomplete="name" />
                    @if (newAddress.controls.fullName.invalid && newAddress.controls.fullName.touched) {
                      <p class="field-error">{{ "Enter the recipient's name." | t }}</p>
                    }
                  </div>

                  <div>
                    <label class="label" for="phone">{{ ('Phone' | t) }} <span class="text-tangerine">*</span></label>
                    <input id="phone" class="input" formControlName="phone" autocomplete="tel" />
                    @if (newAddress.controls.phone.invalid && newAddress.controls.phone.touched) {
                      <p class="field-error">{{ ('Enter a phone number for the courier.' | t) }}</p>
                    }
                  </div>

                  <div>
                    <label class="label" for="label">{{ ('Label' | t) }}</label>
                    <input id="label" class="input" formControlName="label" [attr.placeholder]="'Home, Work…' | t" />
                  </div>

                  <div class="sm:col-span-2">
                    <label class="label" for="street">{{ ('Street address' | t) }} <span class="text-tangerine">*</span></label>
                    <input id="street" class="input" formControlName="street" autocomplete="street-address" />
                    @if (newAddress.controls.street.invalid && newAddress.controls.street.touched) {
                      <p class="field-error">{{ ('Enter the street and building number.' | t) }}</p>
                    }
                  </div>

                  <div>
                    <label class="label" for="city">{{ ('City' | t) }} <span class="text-tangerine">*</span></label>
                    <input id="city" class="input" formControlName="city" autocomplete="address-level2" />
                    @if (newAddress.controls.city.invalid && newAddress.controls.city.touched) {
                      <p class="field-error">{{ ('Enter a city.' | t) }}</p>
                    }
                  </div>

                  <div>
                    <label class="label" for="state">{{ ('Governorate / state' | t) }}</label>
                    <input id="state" class="input" formControlName="state" autocomplete="address-level1" />
                  </div>

                  <div>
                    <label class="label" for="postalCode">{{ ('Postal code' | t) }}</label>
                    <input id="postalCode" class="input" formControlName="postalCode" autocomplete="postal-code" />
                  </div>

                  <div>
                    <label class="label" for="country">{{ ('Country' | t) }}</label>
                    <input id="country" class="input" formControlName="country" autocomplete="country-name" />
                  </div>

                  <label class="flex items-center gap-2 text-sm text-stone-600 sm:col-span-2">
                    <input type="checkbox" class="h-4 w-4 accent-tangerine" formControlName="saveAddress" />
                    {{ ('Save this address to my account' | t) }}
                  </label>
                </div>
              }
            </section>

            <section>
              <h2 class="text-[20px] font-medium">{{ ('Payment' | t) }}</h2>
              <div class="mt-4 space-y-3">
                <label
                  class="flex cursor-pointer gap-3 rounded-[4px] border p-4"
                  [class.border-ink]="paymentMethod() === 'cod'"
                  [class.border-line]="paymentMethod() !== 'cod'"
                >
                  <input
                    type="radio"
                    name="payment"
                    value="cod"
                    class="mt-1 h-4 w-4 accent-tangerine"
                    [checked]="paymentMethod() === 'cod'"
                    (change)="paymentMethod.set('cod')"
                  />
                  <span class="text-sm">
                    <span class="font-medium text-ink">{{ ('Cash on delivery' | t) }}</span>
                    <span class="mt-0.5 block text-stone-600">
                      {{ ('Pay the courier when your order arrives. No card needed.' | t) }}
                    </span>
                  </span>
                </label>

                @if (cardAvailable()) {
                  <label
                    class="flex cursor-pointer gap-3 rounded-[4px] border p-4"
                    [class.border-ink]="paymentMethod() === 'card'"
                    [class.border-line]="paymentMethod() !== 'card'"
                  >
                    <input
                      type="radio"
                      name="payment"
                      value="card"
                      class="mt-1 h-4 w-4 accent-tangerine"
                      [checked]="paymentMethod() === 'card'"
                      (change)="paymentMethod.set('card')"
                    />
                    <span class="text-sm">
                      <span class="font-medium text-ink">{{ ('Pay by card' | t) }}</span>
                      <span class="mt-0.5 block text-stone-600">
                        {{ ('You will be redirected to the Stripe checkout page to pay securely.' | t) }}
                        <span class="mt-1 block text-xs text-stone-500">{{ ('On the Stripe page, set the billing country to Egypt. Then no ZIP code is needed.' | t) }}</span>
                      </span>
                    </span>
                  </label>
                }
              </div>
            </section>

            <section>
              <h2 class="text-[20px] font-medium">{{ ('Order note' | t) }}</h2>
              <label class="sr-only" for="note">{{ ('Order note' | t) }}</label>
              <textarea
                id="note"
                rows="3"
                class="input mt-3"
                formControlName="customerNote"
                [attr.placeholder]="'Delivery instructions, landmark, preferred time…' | t"
              ></textarea>
            </section>
          </div>

          <aside class="lg:sticky lg:top-24 lg:self-start">
            <div class="rounded-[4px] border border-black/40 p-6">
              <h2 class="text-[20px] font-medium">{{ ('Your order' | t) }}</h2>

              <ul class="mt-4 space-y-4">
                @for (item of cart()!.items; track item.product._id) {
                  <li class="flex items-center justify-between gap-3">
                    <span class="flex items-center gap-3">
                      <span class="h-[54px] w-[54px] shrink-0 overflow-hidden rounded-[4px] bg-cream p-1">
                        <img [src]="image(item.product.images[0])" [alt]="item.product | productName" class="h-full w-full object-contain" />
                      </span>
                      <span class="text-[16px]">
                        {{ item.product | productName }}
                        <span class="block text-[12px] text-muted">{{ 'Qty' | t }} {{ item.quantity | num }}</span>
                      </span>
                    </span>
                    <span class="text-[16px]">{{ item.lineTotal | money }}</span>
                  </li>
                }
              </ul>

              <div class="mt-6 border-t border-line pt-4">
                <label class="text-[14px] font-medium" for="coupon">{{ ('Discount code' | t) }}</label>
                <div class="mt-2 flex gap-2">
                  <input
                    id="coupon"
                    class="input"
                    [value]="couponInput()"
                    (input)="couponInput.set($any($event.target).value)"
                    [attr.placeholder]="'Enter your code' | t"
                  />
                  <button type="button" class="btn-primary shrink-0 px-4" [disabled]="couponBusy()" (click)="applyCoupon()">
                    {{ ('Apply' | t) }}
                  </button>
                </div>
                @if (couponMessage()) {
                  <p class="mt-2 text-[13px]" [class.text-tangerine]="!couponPercent()">{{ couponMessage() }}</p>
                }
              </div>

              <dl class="mt-6 space-y-4 border-t border-line pt-4 text-[16px]">
                <div class="flex justify-between">
                  <dt>{{ ('Subtotal:' | t) }}</dt>
                  <dd>{{ cart()!.subtotal | money }}</dd>
                </div>
                @if (discountAmount() > 0) {
                  <div class="flex justify-between text-tangerine">
                    <dt>{{ ('Discount' | t) }} ({{ couponPercent() | num }}%)</dt>
                    <dd>-{{ discountAmount() | money }}</dd>
                  </div>
                }
                <div class="flex justify-between">
                  <dt>{{ ('Shipping:' | t) }}</dt>
                  <dd>{{ cart()!.shippingFee === 0 ? ('Free' | t) : (cart()!.shippingFee | money) }}</dd>
                </div>
                <div class="flex justify-between">
                  <dt>{{ ('Total:' | t) }}</dt>
                  <dd class="font-medium">{{ displayTotal() | money }}</dd>
                </div>
              </dl>

              @if (error()) {
                <p class="mt-4 rounded-[4px] bg-tangerine/10 px-3 py-2 text-[14px] text-tangerine">{{ error() }}</p>
              }

              <button type="submit" class="btn-accent mt-6 w-full" [disabled]="submitting()">
                {{ submitLabel() }}
              </button>
              <p class="mt-3 text-center text-[13px] text-muted">
                @if (paymentMethod() === 'card') {
                  {{ 'You will be redirected to Stripe to pay {total} securely.' | t: { total: (cart()!.total | money) } }}
                } @else {
                  {{ 'You will pay {total} on delivery.' | t: { total: (cart()!.total | money) } }}
                }
              </p>
            </div>
          </aside>
        </form>
      }
    </div>
  `,
})
export class CheckoutPage {
  private readonly i18n = inject(I18n);
  private readonly cartService = inject(CartService);
  private readonly orderService = inject(OrderService);
  private readonly paymentService = inject(PaymentService);
  private readonly addressService = inject(AddressService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly http = inject(HttpClient);

  protected image(path: string): string {
    return fileUrl(path);
  }

  protected readonly cart = this.cartService.cart;
  protected readonly addresses = computed(() => this.auth.user()?.addresses ?? []);
  protected readonly selectedAddressId = signal<string | null>(null);
  protected readonly useNewAddress = signal(false);
  protected readonly loading = signal(true);
  protected readonly submitting = signal(false);
  protected readonly error = signal<string | null>(null);
  /** Card is offered only when the API says Stripe is configured. */
  protected readonly couponInput = signal('');
  protected readonly couponPercent = signal(0);
  protected readonly couponBusy = signal(false);
  protected readonly couponMessage = signal('');

  /** The saving in money, so the summary shows what the code takes off. */
  protected readonly discountAmount = computed(() => {
    const percent = this.couponPercent();
    const subtotal = this.cart()?.subtotal ?? 0;
    if (!percent || !subtotal) return 0;
    return Math.round(subtotal * (percent / 100) * 100) / 100;
  });

  protected readonly displayTotal = computed(() => {
    const cart = this.cart();
    if (!cart) return 0;
    return Math.round((cart.subtotal - this.discountAmount() + cart.shippingFee) * 100) / 100;
  });

  protected applyCoupon(): void {
    const code = this.couponInput().trim().toUpperCase();
    if (!code) return;
    this.couponBusy.set(true);
    this.couponMessage.set('');
    this.http.get<{ code: string; percent: number }>(`${environment.apiUrl}/coupons/${encodeURIComponent(code)}`).subscribe({
      next: (response) => {
        this.couponBusy.set(false);
        this.couponPercent.set(response.percent);
        this.couponInput.set(response.code);
        this.couponMessage.set(this.i18n.t('Code applied: {percent}% off.', { percent: this.i18n.num(response.percent) }));
      },
      error: (error: { message?: string; code?: string }) => {
        this.couponBusy.set(false);
        this.couponPercent.set(0);
        // The API answers in English; show the Arabic wording for a bad code.
        this.couponMessage.set(
          error?.code === 'COUPON_INVALID'
            ? this.i18n.t('That code is not valid any more.')
            : (error?.message ?? this.i18n.t('That code is not valid.'))
        );
      },
    });
  }

  protected readonly paymentMethods = signal<string[]>(['cod']);
  protected readonly paymentMethod = signal<'cod' | 'card'>('cod');
  protected readonly cardAvailable = computed(() => this.paymentMethods().includes('card'));
  protected readonly submitLabel = computed(() => {
    const card = this.paymentMethod() === 'card';
    if (this.submitting()) {
      return this.i18n.t(card ? 'Redirecting to Stripe…' : 'Placing order…');
    }
    return this.i18n.t(card ? 'Pay by card' : 'Place Order');
  });

  protected readonly form = this.fb.group({
    customerNote: [''],
    newAddress: this.fb.group({
      fullName: ['', [Validators.required, Validators.maxLength(80)]],
      phone: ['', [Validators.required, Validators.maxLength(30)]],
      label: ['Home'],
      street: ['', [Validators.required, Validators.maxLength(160)]],
      city: ['', [Validators.required, Validators.maxLength(60)]],
      state: [''],
      postalCode: [''],
      country: ['Egypt'],
      saveAddress: [true],
    }),
  });

  protected get newAddress() {
    return this.form.controls.newAddress;
  }

  constructor() {
    const user = this.auth.user();
    this.newAddress.patchValue({
      fullName: user?.name ?? '',
      phone: user?.phone ?? '',
      country: 'Egypt',
    });

    const defaultAddress = user?.addresses.find((address) => address.isDefault) ?? user?.addresses[0];
    if (defaultAddress) {
      this.selectedAddressId.set(defaultAddress._id);
    } else {
      this.useNewAddress.set(true);
    }

    this.paymentService.methods().subscribe({
      next: (response) => this.paymentMethods.set(response.items.map((item) => item.method)),
      // No card option when the API cannot be reached; cash on delivery still works.
      error: () => this.paymentMethods.set(['cod']),
    });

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

  protected selectAddress(address: Address): void {
    this.selectedAddressId.set(address._id);
    this.useNewAddress.set(false);
  }

  protected placeOrder(): void {
    const currentCart = this.cart();
    if (!currentCart || currentCart.items.length === 0) return;

    const payload: CheckoutPayload = {
      paymentMethod: this.paymentMethod(),
      customerNote: this.form.controls.customerNote.value ?? '',
    };
    if (this.couponPercent() > 0) payload.couponCode = this.couponInput().trim().toUpperCase();

    const needsNewAddress = this.useNewAddress() || !this.selectedAddressId();
    if (!needsNewAddress) {
      payload.addressId = this.selectedAddressId()!;
    } else {
      if (this.newAddress.invalid) {
        this.newAddress.markAllAsTouched();
        this.error.set('Please complete the delivery address.');
        return;
      }
      const value = this.newAddress.getRawValue();
      payload.shippingAddress = {
        fullName: value.fullName ?? '',
        phone: value.phone ?? '',
        street: value.street ?? '',
        city: value.city ?? '',
        state: value.state ?? '',
        postalCode: value.postalCode ?? '',
        country: value.country ?? 'Egypt',
      } satisfies ShippingAddress;
    }

    this.submitting.set(true);
    this.error.set(null);

    this.orderService.checkout(payload).subscribe({
      next: (response) => {
        this.submitting.set(false);

        if (response.payment.redirectUrl) {
          // Card: the browser leaves for Stripe's own page. The order is already
          // created and its stock reserved; it becomes paid when Stripe confirms.
          window.location.assign(response.payment.redirectUrl);
          return;
        }

        const value = this.newAddress.getRawValue();
        if (needsNewAddress && value.saveAddress) {
          this.addressService
            .create({
              label: value.label || 'Home',
              fullName: payload.shippingAddress!.fullName,
              phone: payload.shippingAddress!.phone,
              street: payload.shippingAddress!.street,
              city: payload.shippingAddress!.city,
              state: payload.shippingAddress!.state,
              postalCode: payload.shippingAddress!.postalCode,
              country: payload.shippingAddress!.country,
            })
            .subscribe({ next: () => undefined, error: () => undefined });
        }

        this.cartService.load()?.subscribe({ next: () => undefined, error: () => undefined });
        this.toast.success(this.i18n.t('Order {number} placed', { number: response.order.orderNumber }));
        this.router.navigate(['/orders', response.order._id]);
      },
      error: (error) => {
        this.submitting.set(false);
        this.error.set(error?.message ?? 'Could not place the order. Please try again.');
      },
    });
  }
}
