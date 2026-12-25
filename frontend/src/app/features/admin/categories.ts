import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Category } from '../../core/models/product.model';
import { AdminService } from '../../core/services/admin.service';
import { ToastService } from '../../core/services/toast.service';
import { LoadingSpinner } from '../../shared/components/loading-spinner';
import { TPipe } from '../../core/i18n/t.pipe';
import { I18n } from '../../core/i18n/i18n.service';
import { CategoryDescriptionPipe, CategoryNamePipe, NumPipe } from '../../core/i18n/catalogue.pipes';

@Component({
  selector: 'app-admin-categories-page',
  imports: [ReactiveFormsModule, LoadingSpinner, TPipe, CategoryNamePipe, CategoryDescriptionPipe, NumPipe],
  template: `
    <div>
      <p class="admin-eyebrow">{{ ('Catalogue' | t) }}</p>
      <h1 class="admin-title mt-2">{{ ('Categories' | t) }}</h1>
      <p class="mt-2 text-[13px] text-ink/50">{{ ('Group products so customers can filter the shop.' | t) }}</p>
    </div>

    @if (loading()) {
      <app-loading-spinner label="Loading categories…" />
    } @else {
      <div class="mt-6 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div class="admin-card overflow-x-auto">
          <table class="admin-table">
            <thead>
              <tr>
                <th>{{ ('Name' | t) }}</th>
                <th>{{ ('Slug' | t) }}</th>
                <th>{{ ('Products' | t) }}</th>
                <th class="text-end">{{ ('Actions' | t) }}</th>
              </tr>
            </thead>
            <tbody>
              @for (category of categories(); track category._id) {
                <tr>
                  <td>
                    <p class="font-medium text-ink">{{ category | categoryName }}</p>
                    @if (category.description) {
                      <p class="text-xs text-ink/50">{{ category | categoryDescription }}</p>
                    }
                  </td>
                  <td class="text-ink/50">{{ category.slug }}</td>
                  <td>{{ category.productCount | num }}</td>
                  <td class="text-end">
                    <div class="flex justify-end gap-3 text-sm">
                      <button type="button" class="text-ink/60 hover:text-ink" (click)="edit(category)">
                        {{ ('Edit' | t) }}
                      </button>
                      <button type="button" class="text-ink/50 hover:text-tangerine" (click)="remove(category)">
                        {{ ('Delete' | t) }}
                      </button>
                    </div>
                  </td>
                </tr>
              } @empty {
                <tr>
                  <td colspan="4" class="py-8 text-center text-ink/50">{{ ('No categories yet.' | t) }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>

        <aside class="admin-card p-6">
          <h2 class="text-base text-ink">{{ editingId() ? ('Edit category' | t) : ('New category' | t) }}</h2>

          <form [formGroup]="form" (ngSubmit)="save()" class="mt-4 space-y-4">
            <div>
              <label class="label" for="category-name">{{ ('Name' | t) }}</label>
              <input id="category-name" class="input" formControlName="name" />
              @if (form.controls.name.touched && form.controls.name.invalid) {
                <p class="field-error">{{ ('Enter a name.' | t) }}</p>
              }
            </div>
            <div>
              <label class="label" for="category-description">{{ ('Description' | t) }}</label>
              <textarea id="category-description" rows="3" class="input" formControlName="description"></textarea>
            </div>

            @if (error()) {
              <p class="rounded-[4px] bg-red-50 px-3 py-2 text-sm text-red-700">{{ error() }}</p>
            }

            <div class="flex gap-2">
              <button type="submit" class="btn-accent btn-sm" [disabled]="saving()">
                {{ saving() ? ('Saving…' | t) : editingId() ? ('Save' | t) : ('Add category' | t) }}
              </button>
              @if (editingId()) {
                <button type="button" class="btn-outline btn-sm" (click)="resetForm()">{{ ('Cancel' | t) }}</button>
              }
            </div>
          </form>
        </aside>
      </div>
    }
  `,
})
export class AdminCategoriesPage {
  private readonly i18n = inject(I18n);
  private readonly admin = inject(AdminService);
  private readonly toast = inject(ToastService);
  private readonly fb = inject(FormBuilder);

  protected readonly categories = signal<Category[]>([]);
  protected readonly loading = signal(true);
  protected readonly saving = signal(false);
  protected readonly editingId = signal<string | null>(null);
  protected readonly error = signal<string | null>(null);

  protected readonly form = this.fb.group({
    name: ['', [Validators.required, Validators.maxLength(60)]],
    description: [''],
  });

  constructor() {
    this.load();
  }

  protected edit(category: Category): void {
    this.editingId.set(category._id);
    this.form.setValue({ name: category.name, description: category.description ?? '' });
  }

  protected resetForm(): void {
    this.editingId.set(null);
    this.form.reset({ name: '', description: '' });
  }

  protected save(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    this.saving.set(true);
    this.error.set(null);

    const id = this.editingId();
    const request = id
      ? this.admin.updateCategory(id, { name: value.name ?? '', description: value.description ?? '' })
      : this.admin.createCategory({ name: value.name ?? '', description: value.description ?? '' });

    request.subscribe({
      next: () => {
        this.saving.set(false);
        this.toast.success(this.i18n.t(id ? 'Category updated' : 'Category added'));
        this.resetForm();
        this.load();
      },
      error: (error) => {
        this.saving.set(false);
        this.error.set(error?.message ?? 'Could not save the category');
      },
    });
  }

  protected remove(category: Category): void {
    if (!confirm(`Delete the "${category.name}" category?`)) return;

    this.admin.deleteCategory(category._id).subscribe({
      next: () => {
        this.toast.success(this.i18n.t('Category deleted'));
        this.load();
      },
      error: (error) => this.toast.error(error?.message ?? this.i18n.t('Could not delete the category')),
    });
  }

  private load(): void {
    this.loading.set(true);
    this.admin.categories().subscribe({
      next: (response) => {
        this.categories.set(response.items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
