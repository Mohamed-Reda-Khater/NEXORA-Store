import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { ReturnRequest, ReturnService } from '../../core/services/return.service';
import { TPipe } from '../../core/i18n/t.pipe';
import { MoneyPipe } from '../../core/pipes/money.pipe';

@Component({
  selector: 'app-returns-page',
  imports: [RouterLink, TPipe, MoneyPipe],
  template: `
    <div class="container-page max-w-[900px] pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('My Returns' | t) }}</span>
      </nav>

      <h1 class="mt-8 font-display text-[32px] font-medium leading-tight">{{ ('My Returns' | t) }}</h1>
      <p class="mt-2 text-[15px] text-muted">
        {{ 'You can return a delivered order within {days} days.' | t: { days: 14 } }}
      </p>

      @if (loading()) {
        <p class="mt-10 text-muted">{{ ('Loading…' | t) }}</p>
      } @else if (items().length === 0) {
        <p class="mt-10 text-muted">{{ ('No returns yet.' | t) }}</p>
      } @else {
        <ul class="mt-8 space-y-4">
          @for (request of items(); track request.id) {
            <li class="rounded-[4px] border border-line p-5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <a [routerLink]="['/orders', request.orderNumber]" class="text-[16px] font-medium hover:text-tangerine">
                  {{ request.orderNumber }}
                </a>
                <span class="rounded-[4px] bg-cream px-2 py-1 text-[13px]">{{ request.status | t }}</span>
              </div>
              <p class="mt-2 text-[14px] text-muted">{{ request.reason }}</p>
              <p class="mt-1 text-[14px] text-muted">
                {{ request.items.length }} {{ 'item(s)' | t }} &middot;
                {{ request.items[0].name }}@if (request.items.length > 1) { … }
              </p>
              @if (request.adminNote) {
                <p class="mt-2 text-[14px]">{{ ('From the store:' | t) }} {{ request.adminNote }}</p>
              }
            </li>
          }
        </ul>
      }
    </div>
  `,
})
export class ReturnsPage {
  private readonly returns = inject(ReturnService);
  protected readonly items = signal<ReturnRequest[]>([]);
  protected readonly loading = signal(true);

  constructor() {
    this.returns.mine().subscribe({
      next: (response) => {
        this.items.set(response.items);
        this.loading.set(false);
      },
      error: () => this.loading.set(false),
    });
  }
}
