import { Component, computed, inject, signal } from '@angular/core';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { Address, AddressPayload } from '../../core/models/user.model';
import { AddressService } from '../../core/services/address.service';
import { AuthService, DeletionSummary } from '../../core/services/auth.service';
import { ApiError } from '../../core/models/api.model';
import { CartService } from '../../core/services/cart.service';
import { WishlistService } from '../../core/services/wishlist.service';
import { ToastService } from '../../core/services/toast.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';

function passwordsMatch(control: AbstractControl): ValidationErrors | null {
  const current = control.get('newPassword')?.value;
  const confirm = control.get('confirmPassword')?.value;
  return current && confirm && current !== confirm ? { passwordsMismatch: true } : null;
}

@Component({
  selector: 'app-account-page',
  imports: [ReactiveFormsModule, RouterLink, TPipe],
  template: `
    <div class="container-page pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('My Account' | t) }}</span>
      </nav>

      <div class="mt-10 flex flex-wrap items-center justify-end gap-4 text-[16px]">
        <p>
          {{ ('Welcome!' | t) }} <span class="font-medium text-tangerine">{{ firstName() || 'there' }}</span>
        </p>
        <span class="rounded-[3px] border border-line px-2 py-0.5 text-[11px] uppercase tracking-[0.18em] text-ink/50">{{
          (auth.isAdmin() ? 'Admin' : 'Customer') | t
        }}</span>
        <button type="button" class="text-[16px] text-tangerine hover:underline" (click)="logOut()">
          {{ ('Log Out' | t) }}
        </button>
      </div>

      <div class="mt-8 grid gap-10 lg:grid-cols-[260px_1fr]">
        <aside class="text-[16px]">
          <h2 class="font-medium">{{ ('Manage My Account' | t) }}</h2>
          <ul class="mt-3 space-y-2 ps-5 text-muted">
            <li><a routerLink="/account" fragment="profile" class="text-tangerine hover:underline">{{ ('My Profile' | t) }}</a></li>
            <li><a routerLink="/account" fragment="addresses" class="hover:text-tangerine">{{ ('Address Book' | t) }}</a></li>
            <li><a routerLink="/account" fragment="password" class="hover:text-tangerine">{{ ('Password' | t) }}</a></li>
          </ul>

          <h2 class="mt-6 font-medium">{{ ('Orders' | t) }}</h2>
          <ul class="mt-3 space-y-2 ps-5 text-muted">
            <li><a routerLink="/orders" class="hover:text-tangerine">{{ ('My Orders' | t) }}</a></li>
            <li><a routerLink="/returns" class="hover:text-tangerine">{{ ('My Returns' | t) }}</a></li>
            <li><a routerLink="/orders" class="hover:text-tangerine">{{ ('My Cancellations' | t) }}</a></li>
          </ul>

          <h2 class="mt-6 font-medium">{{ ('Wishlist' | t) }}</h2>
          <ul class="mt-3 space-y-2 ps-5 text-muted">
            <li><a routerLink="/wishlist" class="hover:text-tangerine">{{ ('My Wishlist' | t) }}</a></li>
          </ul>
        </aside>

        <div class="space-y-10">
          <form [formGroup]="accountForm" (ngSubmit)="save()" class="rounded-[4px] px-0 sm:px-10 sm:py-10 sm:shadow-[0_1px_13px_rgba(0,0,0,0.05)]">
            <h1 id="profile" class="text-[20px] font-medium text-tangerine">{{ ('Edit Your Profile' | t) }}</h1>

            <!-- Profile picture: uploads immediately, with a preview while it is in flight. -->
            <div class="mt-6 flex flex-wrap items-center gap-5 border-b border-line pb-6">
              <img
                [src]="avatarPreview() ?? auth.avatarUrl()"
                [alt]="auth.displayName()"
                class="h-20 w-20 shrink-0 rounded-full bg-cream object-cover ring-2 ring-line"
              />
              <div class="min-w-0">
                <label
                  class="btn-outline btn-sm cursor-pointer"
                  [class.pointer-events-none]="avatarBusy()"
                  [class.opacity-60]="avatarBusy()"
                  for="avatar-input"
                >
                  {{ (auth.user()?.avatarUrl ? 'Change photo' : 'Upload a photo') | t }}
                </label>
                <input
                  id="avatar-input"
                  type="file"
                  class="sr-only"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  [disabled]="avatarBusy()"
                  (change)="onAvatarPicked($event)"
                />
                <p class="mt-2 text-[13px] text-muted">{{ ('JPG, PNG, WEBP or AVIF, up to 5 MB.' | t) }}</p>
                @if (avatarBusy()) {
                  <p class="mt-1 text-[13px] text-tangerine">{{ ('Uploading…' | t) }}</p>
                }
                @if (avatarError(); as message) {
                  <p class="field-error">{{ message | t }}</p>
                }
              </div>
            </div>

            <div class="mt-6 grid gap-4 sm:grid-cols-2">
              <div>
                <label class="label" for="firstName">{{ ('First name' | t) }}</label>
                <input id="firstName" class="input" formControlName="firstName" autocomplete="given-name" />
                @if (accountForm.controls.firstName.invalid && accountForm.controls.firstName.touched) {
                  <p class="field-error">{{ ('Enter your first name.' | t) }}</p>
                }
              </div>
              <div>
                <label class="label" for="lastName">{{ ('Last name' | t) }}</label>
                <input id="lastName" class="input" formControlName="lastName" autocomplete="family-name" />
                @if (accountForm.controls.lastName.invalid && accountForm.controls.lastName.touched) {
                  <p class="field-error">{{ ('Enter your last name.' | t) }}</p>
                }
              </div>
              <div>
                <label class="label" for="email">{{ ('Email' | t) }}</label>
                <input id="email" type="email" class="input" formControlName="email" autocomplete="email" />
                @if (accountForm.controls.email.invalid && accountForm.controls.email.touched) {
                  <p class="field-error">{{ ('Enter a valid email address.' | t) }}</p>
                }
              </div>
              <div>
                <label class="label" for="phone">{{ ('Phone' | t) }}</label>
                <input id="phone" class="input" formControlName="phone" autocomplete="tel" />
              </div>
              <div class="sm:col-span-2">
                <label class="label" for="nameAr">{{ ('Your name in Arabic' | t) }}</label>
                <input id="nameAr" class="input" formControlName="nameAr" maxlength="80" />
                <p class="mt-1 text-[13px] text-muted">
                  {{ ('Optional. Shown on the dashboard and in the store while the shop is in Arabic.' | t) }}
                </p>
                @if (accountForm.controls.nameAr.invalid && accountForm.controls.nameAr.touched) {
                  <p class="field-error">{{ ('Keep the Arabic name under 80 characters.' | t) }}</p>
                }
              </div>
            </div>

            <h2 id="password" class="mt-8 text-[20px] font-medium text-tangerine">{{ ('Password Changes' | t) }}</h2>

            <div class="mt-6 space-y-4">
              @if (auth.user()?.passwordSet !== false) {
                <div>
                  <label class="label" for="currentPassword">{{ ('Current password' | t) }}</label>
                  <div class="relative">
                    <input
                      id="currentPassword"
                      [type]="revealCurrent() ? 'text' : 'password'"
                      class="input pe-11"
                      formControlName="currentPassword"
                      autocomplete="current-password"
                      [attr.placeholder]="'Leave blank to keep your password' | t"
                    />
                    <button
                      type="button"
                      class="absolute end-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                      [attr.aria-label]="(revealCurrent() ? 'Hide password' : 'Show password') | t"
                      (click)="revealCurrent.set(!revealCurrent())"
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5">
                        <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                        <circle cx="12" cy="12" r="2.6" />
                      </svg>
                    </button>
                  </div>
                </div>
              } @else {
                <p class="rounded-[4px] border border-line bg-cream px-3 py-2 text-[14px] text-muted">
                  {{ ('You signed in with Google. Set a password here to also sign in with your email.' | t) }}
                </p>
              }
              <div>
                <label class="label" for="newPassword">{{ ('New password' | t) }}</label>
                <div class="relative">
                  <input
                    id="newPassword"
                    [type]="revealNew() ? 'text' : 'password'"
                    class="input pe-11"
                    formControlName="newPassword"
                    autocomplete="new-password"
                  />
                  <button
                    type="button"
                    class="absolute end-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                    [attr.aria-label]="(revealNew() ? 'Hide password' : 'Show password') | t"
                    (click)="revealNew.set(!revealNew())"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5">
                      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                      <circle cx="12" cy="12" r="2.6" />
                    </svg>
                  </button>
                </div>
                @if (accountForm.controls.newPassword.touched && accountForm.controls.newPassword.invalid) {
                  <p class="field-error">{{ ('Use at least 8 characters, including a letter and a number.' | t) }}</p>
                }
              </div>
              <div>
                <label class="label" for="confirmPassword">{{ ('Confirm new password' | t) }}</label>
                <div class="relative">
                  <input
                    id="confirmPassword"
                    [type]="revealConfirm() ? 'text' : 'password'"
                    class="input pe-11"
                    formControlName="confirmPassword"
                    autocomplete="new-password"
                  />
                  <button
                    type="button"
                    class="absolute end-3 top-1/2 -translate-y-1/2 text-ink/40 hover:text-ink"
                    [attr.aria-label]="(revealConfirm() ? 'Hide password' : 'Show password') | t"
                    (click)="revealConfirm.set(!revealConfirm())"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" class="h-5 w-5">
                      <path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z" />
                      <circle cx="12" cy="12" r="2.6" />
                    </svg>
                  </button>
                </div>
                @if (accountForm.hasError('passwordsMismatch') && accountForm.controls.confirmPassword.touched) {
                  <p class="field-error">{{ ('Passwords do not match.' | t) }}</p>
                }
                @if (accountForm.controls.currentPassword.touched && !accountForm.controls.currentPassword.value && (accountForm.controls.newPassword.value || accountForm.controls.confirmPassword.value)) {
                  <p class="field-error">{{ ('Enter your current password to set a new one.' | t) }}</p>
                }
              </div>
            </div>

            <div class="mt-8 flex flex-wrap items-center justify-end gap-8">
              <button type="button" class="text-[16px]" (click)="cancel()">{{ ('Cancel' | t) }}</button>
              @if (accountNotice(); as notice) {
                <p
                  class="mb-4 rounded-[4px] px-3 py-2 text-[14px]"
                  [class]="notice.kind === 'ok' ? 'bg-emerald-50 text-emerald-700' : 'bg-tangerine/10 text-tangerine'"
                >
                  {{ notice.text }}
                </p>
              }
              <button type="submit" class="btn-accent" [disabled]="saving()">
                {{ saving() ? ('Saving…' | t) : ('Save Changes' | t) }}
              </button>
            </div>
          </form>

          <section id="addresses" class="scroll-mt-28">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 class="text-[20px] font-medium">{{ ('Address Book' | t) }}</h2>
                <p class="mt-1 text-[14px] text-muted">{{ ('Up to 10 addresses, one marked as default.' | t) }}</p>
              </div>
              @if (!showForm()) {
                <button type="button" class="btn-outline btn-sm" (click)="startAdd()">{{ ('Add address' | t) }}</button>
              }
            </div>

            @if (addresses().length === 0 && !showForm()) {
              <p class="mt-4 text-[14px] text-muted">{{ ('No addresses saved yet.' | t) }}</p>
            }

            <div class="mt-4 grid gap-3 sm:grid-cols-2">
              @for (address of addresses(); track address._id) {
                <article class="rounded-[4px] border border-line p-4 text-[14px]">
                  <div class="flex items-center justify-between gap-2">
                    <span class="flex items-center gap-2 font-medium">
                      {{ address.label }}
                      @if (address.isDefault) {
                        <span class="rounded-[2px] bg-cream px-2 py-0.5 text-[11px] uppercase tracking-wide">{{ ('Default' | t) }}</span>
                      }
                    </span>
                    <div class="flex gap-3 text-[13px] text-muted">
                      <button type="button" class="hover:text-tangerine" (click)="startEdit(address)">{{ ('Edit' | t) }}</button>
                      <button type="button" class="hover:text-tangerine" (click)="askRemove(address)">{{ ('Delete' | t) }}</button>
                    </div>
                  </div>
                  <p class="mt-2">{{ address.fullName }}</p>
                  <p class="text-muted" dir="auto">{{ address.street }}, {{ address.city }}</p>
                  <p class="text-muted">{{ address.country }}</p>
                  <p class="mt-1 text-muted">{{ address.phone }}</p>

                  @if (!address.isDefault) {
                    <button type="button" class="mt-3 text-[13px] text-tangerine hover:underline" (click)="makeDefault(address)">
                      {{ ('Make default' | t) }}
                    </button>
                  }
                </article>
              }
            </div>

            @if (showForm()) {
              <form [formGroup]="addressForm" (ngSubmit)="saveAddress()" class="mt-6 border-t border-line pt-6">
                <h3 class="text-[16px] font-medium">{{ editingId() ? ('Edit address' | t) : ('New address' | t) }}</h3>

                <div class="mt-4 grid gap-4 sm:grid-cols-2">
                  <div>
                    <label class="label" for="addr-label">{{ ('Label' | t) }}</label>
                    <input id="addr-label" class="input" formControlName="label" [attr.placeholder]="'Home, Work…' | t" />
                  </div>
                  <div>
                    <label class="label" for="addr-name">{{ ('Recipient' | t) }}</label>
                    <input id="addr-name" class="input" formControlName="fullName" />
                    @if (addressForm.controls.fullName.touched && addressForm.controls.fullName.invalid) {
                      <p class="field-error">{{ "Enter the recipient's name." | t }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="addr-phone">{{ ('Phone' | t) }}</label>
                    <input id="addr-phone" class="input" formControlName="phone" />
                    @if (addressForm.controls.phone.touched && addressForm.controls.phone.invalid) {
                      <p class="field-error">{{ ('Enter a phone number.' | t) }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="addr-street">{{ ('Street' | t) }}</label>
                    <input id="addr-street" class="input" formControlName="street" />
                    @if (addressForm.controls.street.touched && addressForm.controls.street.invalid) {
                      <p class="field-error">{{ ('Enter the street and building.' | t) }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="addr-city">{{ ('City' | t) }}</label>
                    <input id="addr-city" class="input" formControlName="city" />
                    @if (addressForm.controls.city.touched && addressForm.controls.city.invalid) {
                      <p class="field-error">{{ ('Enter a city.' | t) }}</p>
                    }
                  </div>
                  <div>
                    <label class="label" for="addr-state">{{ ('Governorate / state' | t) }}</label>
                    <input id="addr-state" class="input" formControlName="state" />
                  </div>
                  <div>
                    <label class="label" for="addr-postal">{{ ('Postal code' | t) }}</label>
                    <input id="addr-postal" class="input" formControlName="postalCode" />
                  </div>
                  <div>
                    <label class="label" for="addr-country">{{ ('Country' | t) }}</label>
                    <input id="addr-country" class="input" formControlName="country" />
                  </div>
                </div>

                <label class="mt-4 flex items-center gap-2 text-[14px] text-muted">
                  <input type="checkbox" class="h-4 w-4 accent-black" formControlName="isDefault" />
                  {{ ('Use as my default address' | t) }}
                </label>

                <div class="mt-5 flex gap-3">
                  <button type="submit" class="btn-accent btn-sm" [disabled]="savingAddress()">
                    {{ savingAddress() ? ('Saving…' | t) : ('Save address' | t) }}
                  </button>
                  <button type="button" class="btn-outline btn-sm" (click)="cancelForm()">{{ ('Cancel' | t) }}</button>
                </div>
              </form>
            }

            @if (addressToDelete(); as pending) {
              <div class="mt-6 rounded-[4px] border border-tangerine/40 bg-tangerine/5 p-4">
                <p class="text-[15px] font-medium">
                  {{ 'Delete the {label} address?' | t: { label: pending.label } }}
                </p>
                <p class="mt-1 text-[14px] text-muted">{{ ('This cannot be undone.' | t) }}</p>
                <div class="mt-4 flex gap-3">
                  <button type="button" class="btn-accent btn-sm" (click)="confirmRemove()">{{ ('Delete' | t) }}</button>
                  <button type="button" class="btn-outline btn-sm" (click)="cancelRemove()">{{ ('Cancel' | t) }}</button>
                </div>
              </div>
            }
          </section>

          <section class="rounded-[4px] border border-line p-6">
            <div class="flex flex-wrap items-center justify-between gap-3">
              <h2 class="text-[20px] font-medium">{{ ('My Orders' | t) }}</h2>
              <a routerLink="/orders" class="text-[16px] font-medium text-tangerine hover:underline">{{ ('View All Orders' | t) }}</a>
            </div>
            <p class="mt-2 text-[14px] text-muted">
              {{ ('Track deliveries, see what you paid and reorder anything from your history.' | t) }}
            </p>
          </section>

          <section class="rounded-[4px] border border-tangerine/40 p-6">
            <h2 class="text-[20px] font-medium text-tangerine">{{ ('Delete my account' | t) }}</h2>
            <p class="mt-2 max-w-[560px] text-[14px] text-muted">
              {{
                'Closes your account for good: your orders, reviews, cart, wishlist and addresses go with it. This cannot be undone.'
                  | t
              }}
            </p>
            <button type="button" class="btn-outline mt-4 border-tangerine text-tangerine" (click)="askDeleteAccount()">
              {{ ('Delete my account' | t) }}
            </button>
          </section>
        </div>
      </div>
    </div>

    @if (deleteOpen()) {
      <div class="fixed inset-0 z-50 flex items-center justify-center bg-ink/50 p-4" role="dialog" aria-modal="true">
        <div class="w-full max-w-[520px] rounded-[4px] bg-white p-6 shadow-xl">
          <h2 class="font-display text-[20px] font-semibold text-ink">{{ ('Delete your account?' | t) }}</h2>
          <p class="mt-2 text-[13px] text-ink/60">{{ ('Everything below is removed for good:' | t) }}</p>

          @if (summaryLoading()) {
            <p class="mt-3 text-[13px] text-ink/50">{{ ('Counting what will be removed…' | t) }}</p>
          } @else if (summary(); as counts) {
            <ul class="mt-3 space-y-1 rounded-[4px] bg-cream px-4 py-3 text-[13px] text-ink/80">
              <li>{{ 'Orders: {count} (with all their items)' | t: { count: counts.orders } }}</li>
              <li>{{ 'Reviews: {count}' | t: { count: counts.reviews } }}</li>
              <li>{{ 'Cart lines: {count}' | t: { count: counts.cartItems } }}</li>
              <li>{{ 'Wishlist items: {count}' | t: { count: counts.wishlistItems } }}</li>
              <li>{{ 'Addresses: {count}' | t: { count: counts.addresses } }}</li>
            </ul>
          }

          <p class="mt-3 text-[13px] text-ink/60">
            {{ 'The email {email} will be free to register again. This cannot be undone.' | t: { email: auth.user()?.email ?? '' } }}
          </p>

          <label class="label mt-4 block" for="account-delete-confirm">{{
            'Type {email} to confirm.' | t: { email: auth.user()?.email ?? '' }
          }}</label>
          <input
            id="account-delete-confirm"
            class="input"
            dir="ltr"
            autocomplete="off"
            [value]="deleteConfirmText()"
            (input)="onDeleteConfirmInput($event)"
          />

          @if (auth.user()?.passwordSet !== false) {
            <label class="label mt-4 block" for="account-delete-password">{{ ('Your password' | t) }}</label>
            <input
              id="account-delete-password"
              type="password"
              class="input"
              autocomplete="current-password"
              [value]="deletePassword()"
              (input)="onDeletePasswordInput($event)"
            />
          } @else {
            <p class="mt-4 rounded-[4px] border border-line bg-cream px-3 py-2 text-[13px] text-muted">
              {{ ('This account was created with Google and has no password.' | t) }}
            </p>
          }

          @if (deleteError(); as message) {
            <p class="field-error mt-3">{{ message }}</p>
          }

          <div class="mt-5 flex flex-wrap items-center justify-end gap-3">
            <button type="button" class="btn-outline btn-sm" (click)="cancelDeleteAccount()" [disabled]="deletingAccount()">
              {{ ('Cancel' | t) }}
            </button>
            <button
              type="button"
              class="btn-accent btn-sm"
              [disabled]="!deleteReady() || deletingAccount()"
              (click)="confirmDeleteAccount()"
            >
              {{ deletingAccount() ? ('Deleting…' | t) : ('Delete my account' | t) }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
})
export class AccountPage {
  private readonly i18n = inject(I18n);
  protected readonly auth = inject(AuthService);
  private readonly addressService = inject(AddressService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly cart = inject(CartService);
  private readonly wishlist = inject(WishlistService);

  protected readonly addresses = computed(() => this.auth.user()?.addresses ?? []);
  protected readonly showForm = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly saving = signal(false);
  /** Inline result of a profile or password save, shown on the form itself. */
  protected readonly accountNotice = signal<{ kind: 'ok' | 'error'; text: string } | null>(null);\n  /** Eye toggles for the three password fields. */\n  protected readonly revealCurrent = signal(false);\n  protected readonly revealNew = signal(false);\n  protected readonly revealConfirm = signal(false);
  protected readonly avatarBusy = signal(false);
  protected readonly avatarPreview = signal<string | null>(null);
  protected readonly avatarError = signal<string | null>(null);
  protected readonly savingAddress = signal(false);
  /** The address waiting for a delete confirmation, so the prompt can be Arabic. */
  protected readonly addressToDelete = signal<Address | null>(null);

  // Closing the account: the dialog, the counts it shows, the typed address and
  // the password the API checks again.
  protected readonly deleteOpen = signal(false);
  protected readonly summary = signal<DeletionSummary | null>(null);
  protected readonly summaryLoading = signal(false);
  protected readonly deleteConfirmText = signal('');
  protected readonly deletePassword = signal('');
  protected readonly deletingAccount = signal(false);
  protected readonly deleteError = signal<string | null>(null);

  /** The greeting follows the language: the Arabic name in Arabic mode. */
  protected readonly firstName = computed(() =>
    this.i18n.personName(this.auth.user()).trim().split(/\s+/)[0] ?? '',
  );

  private readonly initialName = this.auth.user()?.name ?? '';

  protected readonly accountForm = this.fb.group(
    {
      firstName: [this.initialName.trim().split(/\s+/)[0] ?? '', [Validators.required, Validators.maxLength(40)]],
      lastName: [this.initialName.trim().split(/\s+/).slice(1).join(' '), [Validators.maxLength(40)]],
      email: [this.auth.user()?.email ?? '', [Validators.required, Validators.email]],
      phone: [this.auth.user()?.phone ?? ''],
      nameAr: [this.auth.user()?.nameAr ?? '', [Validators.maxLength(80)]],
      currentPassword: [''],
      newPassword: [''],
      confirmPassword: [''],
    },
    { validators: passwordsMatch }
  );

  protected readonly addressForm = this.fb.group({
    label: ['Home'],
    fullName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.maxLength(30)]],
    street: ['', [Validators.required, Validators.maxLength(160)]],
    city: ['', [Validators.required, Validators.maxLength(60)]],
    state: [''],
    postalCode: [''],
    country: ['Egypt'],
    isDefault: [false],
  });

  protected save(): void {
    const value = this.accountForm.getRawValue();
    const wantsPasswordChange = !!(value.newPassword || value.confirmPassword);

    if (this.accountForm.controls.firstName.invalid || this.accountForm.controls.lastName.invalid || this.accountForm.controls.email.invalid) {
      this.accountForm.markAllAsTouched();
      return;
    }

    if (wantsPasswordChange) {
      const newPassword = value.newPassword ?? '';
      const strongEnough = newPassword.length >= 8 && /[a-zA-Z]/.test(newPassword) && /[0-9]/.test(newPassword);
      const needsCurrent = this.auth.user()?.passwordSet !== false;
      if ((needsCurrent && !value.currentPassword) || !strongEnough || newPassword !== value.confirmPassword) {
        this.accountForm.markAllAsTouched();
        return;
      }
    }

    this.saving.set(true);
    const name = `${value.firstName ?? ''} ${value.lastName ?? ''}`.trim();

    this.auth
      .updateProfile({
        name,
        nameAr: (value.nameAr ?? '').trim(),
        email: value.email ?? '',
        phone: value.phone ?? '',
      })
      .subscribe({
      next: (response) => {
        if (response.requiresVerification && response.email) {
          this.saving.set(false);
          this.toast.show(this.i18n.t('Confirm the new address: we emailed you a code.'));
          this.router.navigate(['/confirm-email'], { queryParams: { email: response.email } });
          return;
        }
        if (!wantsPasswordChange) {
          this.saving.set(false);
          this.toast.success(this.i18n.t('Profile updated'));
          return;
        }
        this.auth
          .changePassword({
            ...(this.auth.user()?.passwordSet !== false ? { currentPassword: value.currentPassword ?? '' } : {}),
            newPassword: value.newPassword ?? '',
          })
          .subscribe({
            next: () => {
              this.saving.set(false);
              this.accountForm.patchValue({ currentPassword: '', newPassword: '', confirmPassword: '' });
              const done = this.i18n.t('Profile and password updated');
              this.accountNotice.set({ kind: 'ok', text: done });
              this.toast.success(done);
            },
            error: (error: { message?: string }) => {
              this.saving.set(false);
              // A wrong current password has to say so on the form itself.
              const text = this.i18n.t(error?.message ?? 'Could not change the password.');
              this.accountNotice.set({ kind: 'error', text });
              this.toast.error(text);
            },
          });
      },
      error: () => this.saving.set(false),
    });
  }

  /** Client-side guard first, then the API; every failure lands on a translated key. */
  protected onAvatarPicked(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;

    this.avatarError.set(null);
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/avif'];
    if (!allowed.includes(file.type)) {
      this.avatarError.set('Choose a JPG, PNG, WEBP or AVIF image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.avatarError.set('That image is larger than 5 MB. Choose a smaller one.');
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    this.avatarPreview.set(objectUrl);
    this.avatarBusy.set(true);

    this.auth.uploadAvatar(file).subscribe({
      next: () => {
        this.avatarBusy.set(false);
        this.avatarPreview.set(null);
        URL.revokeObjectURL(objectUrl);
        this.toast.success(this.i18n.t('Profile picture updated'));
      },
      error: () => {
        this.avatarBusy.set(false);
        this.avatarPreview.set(null);
        URL.revokeObjectURL(objectUrl);
        this.avatarError.set('Could not upload the picture. Please try again.');
      },
    });
  }

  protected cancel(): void {
    const user = this.auth.user();
    const name = user?.name ?? '';
    this.accountForm.reset({
      firstName: name.trim().split(/\s+/)[0] ?? '',
      lastName: name.trim().split(/\s+/).slice(1).join(' '),
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      nameAr: user?.nameAr ?? '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    });
  }

  protected askDeleteAccount(): void {
    this.deleteOpen.set(true);
    this.deleteConfirmText.set('');
    this.deletePassword.set('');
    this.deleteError.set(null);
    this.summary.set(null);
    this.summaryLoading.set(true);
    this.auth.deletionSummary().subscribe({
      next: (response) => {
        this.summary.set(response.summary);
        this.summaryLoading.set(false);
      },
      error: () => this.summaryLoading.set(false),
    });
  }

  protected cancelDeleteAccount(): void {
    if (this.deletingAccount()) return;
    this.deleteOpen.set(false);
    this.deleteError.set(null);
  }

  protected onDeleteConfirmInput(event: Event): void {
    this.deleteConfirmText.set((event.target as HTMLInputElement).value);
  }

  protected onDeletePasswordInput(event: Event): void {
    this.deletePassword.set((event.target as HTMLInputElement).value);
  }

  /** Both the typed address and, when the account has one, the password. */
  protected deleteReady(): boolean {
    const email = (this.auth.user()?.email ?? '').trim().toLowerCase();
    const typed = this.deleteConfirmText().trim().toLowerCase();
    if (!email || typed !== email) return false;
    if (this.auth.user()?.passwordSet === false) return true;
    return this.deletePassword().length > 0;
  }

  protected confirmDeleteAccount(): void {
    if (!this.deleteReady() || this.deletingAccount()) return;
    this.deletingAccount.set(true);
    this.deleteError.set(null);

    this.auth.deleteAccount(this.deletePassword()).subscribe({
      next: () => {
        this.deletingAccount.set(false);
        this.deleteOpen.set(false);
        this.toast.success(this.i18n.t('Your account was deleted'));
        this.cart.reset();
        this.wishlist.reset();
        this.auth.logout(null);
        this.router.navigateByUrl('/');
      },
      error: (failure: ApiError) => {
        this.deletingAccount.set(false);
        this.deleteError.set(
          failure?.code === 'PASSWORD_INCORRECT'
            ? this.i18n.t('That password is not correct')
            : failure?.message || this.i18n.t('The account could not be deleted. Please try again.')
        );
      },
    });
  }

  protected logOut(): void {
    this.auth.logout('/');
    this.router.navigateByUrl('/');
  }

  protected startAdd(): void {
    this.editingId.set(null);
    const user = this.auth.user();
    this.addressForm.reset({
      label: 'Home',
      fullName: user?.name ?? '',
      phone: user?.phone ?? '',
      street: '',
      city: '',
      state: '',
      postalCode: '',
      country: 'Egypt',
      isDefault: this.addresses().length === 0,
    });
    this.showForm.set(true);
  }

  protected startEdit(address: Address): void {
    this.editingId.set(address._id);
    this.addressForm.reset({
      label: address.label,
      fullName: address.fullName,
      phone: address.phone,
      street: address.street,
      city: address.city,
      state: address.state ?? '',
      postalCode: address.postalCode ?? '',
      country: address.country,
      isDefault: address.isDefault,
    });
    this.showForm.set(true);
  }

  protected cancelForm(): void {
    this.showForm.set(false);
    this.editingId.set(null);
  }

  protected saveAddress(): void {
    if (this.addressForm.invalid) {
      this.addressForm.markAllAsTouched();
      return;
    }

    const value = this.addressForm.getRawValue();
    const payload: AddressPayload = {
      label: value.label ?? 'Home',
      fullName: value.fullName ?? '',
      phone: value.phone ?? '',
      street: value.street ?? '',
      city: value.city ?? '',
      state: value.state ?? '',
      postalCode: value.postalCode ?? '',
      country: value.country ?? 'Egypt',
      isDefault: !!value.isDefault,
    };

    this.savingAddress.set(true);
    const id = this.editingId();
    const request = id ? this.addressService.update(id, payload) : this.addressService.create(payload);

    request.subscribe({
      next: (response) => {
        this.savingAddress.set(false);
        this.showForm.set(false);
        this.editingId.set(null);
        this.toast.success(this.i18n.t(id ? 'Address updated' : 'Address saved'));
        // Keep the list in step with what the server just stored: if the reply
        // did not carry the addresses, ask for them rather than show nothing.
        if (!Array.isArray(response?.addresses)) {
          this.addressService.list().subscribe({ error: () => undefined });
        }
      },
      error: () => this.savingAddress.set(false),
    });
  }

  protected askRemove(address: Address): void {
    this.addressToDelete.set(address);
  }

  protected cancelRemove(): void {
    this.addressToDelete.set(null);
  }

  protected confirmRemove(): void {
    const address = this.addressToDelete();
    if (!address) return;
    this.addressToDelete.set(null);
    this.addressService.remove(address._id).subscribe({
      next: () => this.toast.success(this.i18n.t('Address deleted')),
      error: () => undefined,
    });
  }

  protected makeDefault(address: Address): void {
    this.addressService.setDefault(address._id).subscribe({
      next: () => this.toast.success(this.i18n.t('Address updated')),
      error: () => undefined,
    });
  }
}
