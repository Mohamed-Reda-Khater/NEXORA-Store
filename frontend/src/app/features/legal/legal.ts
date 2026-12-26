import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TPipe } from '../../core/i18n/t.pipe';

const PAGES: Record<string, { title: string; intro: string; sections: { heading: string; body: string }[] }> = {
  privacy: {
    title: 'Privacy Policy',
    intro: 'What this store keeps, why it keeps it, and how to have it removed.',
    sections: [
      {
        heading: 'What we store',
        body: 'Your name, email, phone number and delivery address, plus the orders you place. Passwords are stored as bcrypt hashes, never as plain text.',
      },
      {
        heading: 'What we do not store',
        body: 'Card numbers. Card payments run on Stripe\'s own secure page, so no card details ever reach this store.',
      },
      {
        heading: 'Who sees it',
        body: 'Only the store team, and the courier who needs your name, address and phone to deliver the order.',
      },
      {
        heading: 'Removing your data',
        body: 'Email hello@nexora.store from the address on your account and the account, its addresses and its wishlist are deleted. Order records are kept for accounting.',
      },
    ],
  },
  terms: {
    title: 'Terms Of Use',
    intro: 'The short version of how buying here works.',
    sections: [
      {
        heading: 'Orders',
        body: 'An order is confirmed when it appears in your account with a status. Prices are in Egyptian pounds and include VAT.',
      },
      {
        heading: 'Delivery',
        body: 'Two to four working days across Egypt, next day in Cairo and Giza. Delivery is free over EGP 3,000.',
      },
      {
        heading: 'Payment',
        body: 'Cash on delivery, or card on Stripe\'s secure checkout page. With cash on delivery you pay the courier when the box arrives, with no extra fee.',
      },
      {
        heading: 'Returns',
        body: 'Fourteen days from delivery, in the original packaging. Email hello@nexora.store and we arrange the pickup.',
      },
    ],
  },
  faq: {
    title: 'FAQ',
    intro: 'The questions that come up most.',
    sections: [
      {
        heading: 'How long does delivery take?',
        body: 'Two to four working days, and next day for Cairo and Giza when the order is placed before 2pm.',
      },
      {
        heading: 'Can I pay by card?',
        body: 'Yes. Choose Pay by card at checkout and Stripe\'s secure page opens for the card details. Cash on delivery is still there if you prefer it.',
      },
      {
        heading: 'How do I return something?',
        body: 'Email hello@nexora.store within fourteen days of delivery with your order number and we arrange the pickup.',
      },
      {
        heading: 'Do you ship outside Egypt?',
        body: 'Not at the moment. Delivery is inside Egypt only.',
      },
    ],
  },
};

@Component({
  selector: 'app-legal-page',
  imports: [RouterLink, TPipe],
  template: `
    <div class="container-page max-w-[820px] pb-16 pt-6">
      <nav class="breadcrumb" [attr.aria-label]="'Breadcrumb' | t">
        <a routerLink="/">{{ ('Home' | t) }}</a>
        <span>/</span>
        <span class="current">{{ (page()?.title ?? 'Page not found') | t }}</span>
      </nav>

      @if (!page()) {
        <div class="py-20 text-center">
          <h1 class="font-display text-[32px] font-medium leading-tight">{{ ('Page not found' | t) }}</h1>
          <p class="mt-3 text-[16px] text-muted">{{ ('We could not find that page.' | t) }}</p>
          <a routerLink="/" class="btn-primary mt-8 inline-flex">{{ ('Back to home page' | t) }}</a>
        </div>
      } @else {
        <h1 class="mt-10 font-display text-[36px] font-medium leading-tight">{{ page()!.title | t }}</h1>
        <p class="mt-3 text-[16px] text-muted">{{ page()!.intro | t }}</p>

        <div class="mt-10 space-y-8">
          @for (section of page()!.sections; track section.heading) {
            <section>
              <h2 class="text-[20px] font-medium">{{ section.heading | t }}</h2>
              <p class="mt-2 text-[16px] leading-relaxed">{{ section.body | t }}</p>
            </section>
          }
        </div>

        <p class="mt-12 text-[14px] text-muted">
          {{ ('Questions? Write to' | t) }}
          <a href="mailto:hello@nexora.store" class="text-tangerine underline underline-offset-4">{{ ('hello@nexora.store' | t) }}</a>
          {{ ('or use the' | t) }} <a routerLink="/contact" class="text-tangerine underline underline-offset-4">{{ ('contact form' | t) }}</a>.
        </p>
      }
    </div>
  `,
})
export class LegalPage {
  readonly slug = input<string>('privacy');

  /** An unknown slug is a missing page, not the privacy policy. */
  protected readonly page = computed(() => PAGES[this.slug()] ?? null);
}
