# i18n audit — keys used in the UI that have no Arabic entry

408 distinct keys are passed through the `t` pipe / `i18n.t()`; 10 of them are absent from catalog.ar.json, so Arabic mode falls back to the English text for those.

- `A NEXORA desk setup: mechanical keyboard, wireless mouse and a monitor` — features/about/about.ts
- `All deals` — features/home/home.ts
- `Delivery instructions, landmark, preferred time…` — features/checkout/checkout.ts
- `Maximum price` — features/shop/filter-panel.ts
- `Minimum price` — features/shop/filter-panel.ts
- `Mohamed Reda Khater, founder of NEXORA` — features/about/about.ts
- `Open menu` — shared/components/site-header.ts
- `Your Email *` — features/contact/contact.ts
- `Your Name *` — features/contact/contact.ts
- `Your Phone *` — features/contact/contact.ts

## Arabic text written directly in templates (shows up in English mode)

- src/app/core/i18n/i18n.service.ts:96: return this.current() === 'ar' ? `${amount} ج.م` : `EGP ${amount}`;
- src/app/shared/components/lang-switch.ts:31: العربية
