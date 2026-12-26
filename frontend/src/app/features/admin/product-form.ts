import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Category } from '../../core/models/product.model';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { fileUrl } from '../../core/utils';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { CategoryNamePipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-admin-product-form-page',
  imports: [ReactiveFormsModule, RouterLink, LoadingSpinner, TPipe, CategoryNamePipe],
  template: `
    <div class="flex items-center justify-between gap-3">
      <div>
        <h1 class="admin-title mt-2">{{ productId() ? ('Edit product' | t) : ('New product' | t) }}</h1>
        <p class="mt-1 text-sm text-ink/60">
          {{ productId() ? ('Update the details customers see.' | t) : ('Add a piece to the catalogue.' | t) }}
        </p>
      </div>
      <a routerLink="/admin/products" class="text-sm text-ink/60 hover:text-ink">{{ ('← Back to products' | t) }}</a>
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading product…" />
    } @else {
      <form [formGroup]="form" (ngSubmit)="save()" class="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div class="admin-card space-y-6 p-6">
          <div>
            <label class="label" for="name">{{ ('Product name' | t) }}</label>
            <input id="name" class="input" formControlName="name" />
            @if (form.controls.name.touched && form.controls.name.invalid) {
              <p class="field-error">{{ ('Enter a product name.' | t) }}</p>
            }
          </div>

          <div class="grid gap-4 sm:grid-cols-2">
            <div>
              <label class="label" for="brand">{{ ('Brand' | t) }}</label>
              <input id="brand" class="input" formControlName="brand" />
            </div>
            <div>
              <label class="label" for="sku">{{ ('SKU' | t) }}</label>
              <input id="sku" class="input" formControlName="sku" />
            </div>
          </div>

          <div>
            <label class="label" for="description">{{ ('Description' | t) }}</label>
            <textarea id="description" rows="5" class="input" formControlName="description"></textarea>
            @if (form.controls.description.touched && form.controls.description.invalid) {
              <p class="field-error">{{ ('Add a short description.' | t) }}</p>
            }
          </div>

          <div class="grid gap-4 sm:grid-cols-3">
            <div>
              <label class="label" for="price">{{ ('Price (EGP)' | t) }}</label>
              <input id="price" type="number" min="0" step="1" class="input" formControlName="price" />
              @if (form.controls.price.touched && form.controls.price.invalid) {
                <p class="field-error">{{ ('Enter a price.' | t) }}</p>
              }
            </div>
            <div>
              <label class="label" for="compareAtPrice">{{ ('Compare-at price' | t) }}</label>
              <input
                id="compareAtPrice"
                type="number"
                min="0"
                step="1"
                class="input"
                formControlName="compareAtPrice"
                [attr.placeholder]="'Optional' | t"
              />
            </div>
            <div>
              <label class="label" for="stock">{{ ('Stock' | t) }}</label>
              <input id="stock" type="number" min="0" step="1" class="input" formControlName="stock" />
              @if (form.controls.stock.touched && form.controls.stock.invalid) {
                <p class="field-error">{{ 'Enter a stock of 0 or more.' | t }}</p>
              }
            </div>
          </div>

          <div>
            <label class="label" for="category">{{ ('Category' | t) }}</label>
            <select id="category" class="input" formControlName="category">
              <option value="">{{ ('Choose a category' | t) }}</option>
              @for (category of categories(); track category._id) {
                <option [value]="category._id">{{ category | categoryName }}</option>
              }
            </select>
            @if (form.controls.category.touched && form.controls.category.invalid) {
              <p class="field-error">{{ ('Choose a category.' | t) }}</p>
            }
          </div>

          <label class="flex items-center gap-2 text-sm text-ink/75">
            <input type="checkbox" class="h-4 w-4 accent-black" formControlName="isActive" />
            {{ ('Visible in the shop' | t) }}
          </label>

          @if (error()) {
            <p class="rounded-[4px] bg-red-50 px-3 py-2 text-sm text-red-700">{{ error() }}</p>
          }

          <div class="flex items-center gap-2 border-t border-line pt-4">
            <button type="submit" class="btn-accent" [disabled]="saving()">
              {{ saving() ? ('Saving…' | t) : productId() ? ('Save changes' | t) : ('Create product' | t) }}
            </button>
            <a routerLink="/admin/products" class="btn-outline">{{ ('Cancel' | t) }}</a>
            @if (productId()) {
              @if (confirmDelete()) {
                <div class="ms-auto flex items-center gap-2">
                  <span class="text-sm">{{ ('Delete this product? This also removes its reviews.' | t) }}</span>
                  <button type="button" class="btn-danger" (click)="remove()">{{ ('Delete' | t) }}</button>
                  <button type="button" class="btn-outline" (click)="confirmDelete.set(false)">{{ ('Cancel' | t) }}</button>
                </div>
              } @else {
                <button type="button" class="btn-danger ms-auto" (click)="confirmDelete.set(true)">{{ ('Delete' | t) }}</button>
              }
            }
          </div>
        </div>

        <aside class="admin-card p-6">
          <h2 class="text-base text-ink">{{ ('Images' | t) }}</h2>
          <p class="mt-1 text-xs text-ink/50">{{ ('JPG, PNG, WEBP or AVIF up to 5 MB.' | t) }}</p>

          <div class="mt-4 space-y-3">
            @for (image of images(); track image) {
              <div class="relative overflow-hidden rounded-[4px] border border-line">
                <img [src]="resolve(image)" [attr.alt]="'Product image' | t" class="aspect-square w-full object-cover" />
                <button
                  type="button"
                  class="absolute end-2 top-2 rounded bg-white/90 px-2 py-1 text-[12px] text-ink/60 hover:text-tangerine"
                  (click)="removeImage(image)"
                >
                  {{ ('Remove' | t) }}
                </button>
              </div>
            }
            @if (images().length === 0) {
              <div class="flex aspect-square items-center justify-center rounded-[4px] border border-dashed border-line text-[12px] text-ink/35">
                {{ ('No image yet' | t) }}
              </div>
            }
          </div>

          <label class="btn-outline mt-4 w-full cursor-pointer">
            {{ uploading() ? ('Uploading…' | t) : ('Upload image' | t) }}
            <input type="file" class="hidden" accept="image/*" (change)="upload($event)" [disabled]="uploading()" />
          </label>
        </aside>
      </form>
    }
  `,
})
export class AdminProductFormPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly productId = signal<string | null>(null);
  /** True while the in-page delete confirmation is showing. */
  protected readonly confirmDelete = signal(false);
  protected readonly categories = signal<Category[]>([]);
  protected readonly images = signal<string[]>([]);
  protected readonly loading = signal(false);
  protected readonly saving = signal(false);
  protected readonly uploading = signal(false);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(140)]],
    brand: [''],
    sku: [''],
    description: ['', [Validators.required, Validators.maxLength(4000)]],
    price: [null as number | null, [Validators.required, Validators.min(0)]],
    compareAtPrice: [null as number | null],
    stock: [0, [Validators.required, Validators.min(0)]],
    category: ['', [Validators.required]],
    isActive: [true],
  });

  constructor() {
    this.admin.categories().subscribe({
      next: (response) => this.categories.set(response.items),
      error: () => undefined,
    });

    const id = this.route.snapshot.paramMap.get('id');
    if (id) {
      this.productId.set(id);
      this.load(id);
    }
  }

  protected resolve(path: string): string {
    return fileUrl(path);
  }

  protected upload(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.uploading.set(true);
    this.admin.uploadImage(file).subscribe({
      next: (response) => {
        this.images.update((current) => [...current, response.url]);
        this.uploading.set(false);
        this.toast.success(this.i18n.t('Image uploaded'));
        input.value = '';
      },
      error: () => this.uploading.set(false),
    });
  }

  protected removeImage(image: string): void {
    this.images.update((current) => current.filter((item) => item !== image));
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const payload = {
      name: value.name ?? '',
      brand: value.brand ?? '',
      sku: value.sku ?? '',
      description: value.description ?? '',
      price: value.price ?? 0,
      compareAtPrice: value.compareAtPrice ?? null,
      stock: value.stock ?? 0,
      category: value.category ?? '',
      images: this.images(),
      isActive: !!value.isActive,
    };

    this.saving.set(true);
    this.error.set(null);

    const id = this.productId();
    const request = id ? this.admin.updateProduct(id, payload) : this.admin.createProduct(payload);

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(this.i18n.t(id ? 'Product updated' : 'Product created'));
        this.router.navigate(['/admin/products']);
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(error?.message ?? 'Could not save the product');
      },
    });
  }

  protected remove(): void {
    const id = this.productId();
    if (!id) return;
    this.confirmDelete.set(false);

    this.admin.deleteProduct(id).subscribe({
      next: () => {
        this.toast.success(this.i18n.t('Product deleted'));
        this.router.navigate(['/admin/products']);
      },
      error: () => undefined,
    });
  }

  private load(id: string): void {
    this.loading.set(true);
    this.admin.product(id).subscribe({
      next: (response) => {
        const product = response.product;
        this.form.patchValue({
          name: product.name,
          brand: product.brand,
          sku: product.sku ?? '',
          description: product.description,
          price: product.price,
          compareAtPrice: product.compareAtPrice,
          stock: product.stock,
          category: product.category?._id ?? '',
          isActive: product.isActive,
        });
        this.images.set(product.images ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('Could not load this product.');
      },
    });
  }
}
