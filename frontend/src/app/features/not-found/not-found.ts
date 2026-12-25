import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/i18n/t.pipe';

@Component({
  selector: 'app-not-found-page',
  imports: [RouterLink, TPipe],
  template: `
    <div class="container-page pb-24 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ ('404 Error' | t) }}</span>
      </nav>

      <div class="py-28 text-center">
        <h1 class="font-display text-[clamp(40px,7vw,110px)] font-medium leading-none tracking-tight">
          {{ ('404 Not Found' | t) }}
        </h1>
        <p class="mt-8 text-[16px]">
          {{ ('Your visited page not found. You may go home page.' | t) }}
        </p>
        <a routerLink="/" class="btn-accent mt-8 inline-flex">{{ ('Back to home page' | t) }}</a>
      </div>
    </div>
  `,
})
export class NotFoundPage {}
