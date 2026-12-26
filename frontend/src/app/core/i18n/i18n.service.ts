import { computed, effect, Injectable, signal } from '@angular/core';
import AR from './catalog.ar.json';
import EN from './catalog.en.json';

export type Lang = 'en' | 'ar';
export type DateStyle = 'day' | 'dayTime' | 'full' | 'monthYear' | 'time';

const STORAGE_KEY = 'nexora.lang';

function readInitialLang(): Lang {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'ar' || stored === 'en') return stored;
  } catch {
    /* storage blocked: fall through to the default */
  }
  return 'en';
}

/**
 * One service owns the active language. It persists the choice, keeps
 * <html lang dir> in step, and formats numbers, prices and dates for the
 * active locale. Components read it through the `t` and `money` pipes or
 * through `t()` directly.
 */
@Injectable({ providedIn: 'root' })
export class I18n {
  private readonly current = signal<Lang>(readInitialLang());

  readonly lang = this.current.asReadonly();
  readonly isRtl = computed(() => this.current() === 'ar');
  readonly dir = computed(() => (this.current() === 'ar' ? 'rtl' : 'ltr'));
  /**
   * Arabic uses Arabic-Indic digits (٠١٢٣٤٥٦٧٨٩) everywhere the UI prints a
   * number: prices, quantities, percentages, the countdown. English keeps
   * Western digits. Intl handles both, so nothing is converted by hand.
   */
  readonly locale = computed(() => (this.current() === 'ar' ? 'ar-EG-u-nu-arab' : 'en-GB'));

  constructor() {
    effect(() => {
      const lang = this.current();
      const root = document.documentElement;
      root.lang = lang;
      root.dir = lang === 'ar' ? 'rtl' : 'ltr';
      root.classList.toggle('lang-ar', lang === 'ar');
      try {
        localStorage.setItem(STORAGE_KEY, lang);
      } catch {
        /* storage blocked: the choice lasts for this session only */
      }
    });
    effect(() => {
      document.title = this.t('app.title');
    });
  }

  set(lang: Lang): void {
    this.current.set(lang);
  }

  toggle(): void {
    this.current.set(this.current() === 'ar' ? 'en' : 'ar');
  }

  /** Translate a key. The English source text is the key, so a miss falls back to it. */
  t(key: string, params?: Record<string, string | number>): string {
    const arabic = this.current() === 'ar';
    const catalogue = arabic ? (AR as Record<string, string>) : (EN as Record<string, string>);
    let text = catalogue[key] ?? (EN as Record<string, string>)[key] ?? key;
    if (params) {
      text = text.replace(/\{(\w+)\}/g, (match, name: string) => {
        if (!(name in params)) return match;
        const value = params[name];
        // A number filled into a sentence follows the language: ١٢ in Arabic.
        // A caller that formatted it already passes a string and is left alone.
        return typeof value === 'number' ? this.num(value) : String(value);
      });
    }
    return text;
  }

  /** Counted nouns: Arabic needs singular, dual, few and many, English only two forms. */
  plural(count: number, key: string): string {
    const arabic = this.current() === 'ar';
    const forms = (suffix: string) => this.t(`${key}.${suffix}`);
    if (!arabic) return this.t(`${key}.${count === 1 ? 'one' : 'other'}`, { count: this.num(count) });
    const mod = count % 100;
    const suffix = count === 1 ? 'one' : count === 2 ? 'two' : mod >= 3 && mod <= 10 ? 'few' : 'other';
    return this.t(`${key}.${suffix}`, { count: this.num(count) });
  }

  num(value: number, options: Intl.NumberFormatOptions = {}): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '';
    const formatted = new Intl.NumberFormat(this.locale(), options).format(value);
    // Arabic-Indic digits, but the group separator stays the plain comma on the
    // baseline: the Arabic thousands sign (U+066C) sits high and reads wrong.
    return this.current() === 'ar' ? formatted.replace(/\u066C/g, ',') : formatted;
  }

  /** "EGP 8,900" in English, "8,900 ج.م" in Arabic. */
  price(value: number | null | undefined): string {
    if (value === null || value === undefined || Number.isNaN(value)) return '';
    const rounded = Math.round(value * 100) / 100;
    const digits = Math.round(rounded) === rounded ? 0 : 2;
    const amount = this.num(rounded, { minimumFractionDigits: digits, maximumFractionDigits: digits });
    return this.current() === 'ar' ? `${amount} ج.م` : `EGP ${amount}`;
  }

  date(value: string | Date | null | undefined, style: DateStyle = 'day'): string {
    if (!value) return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    const options: Record<DateStyle, Intl.DateTimeFormatOptions> = {
      day: { day: 'numeric', month: 'short', year: 'numeric' },
      dayTime: { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' },
      full: { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' },
      monthYear: { month: 'long', year: 'numeric' },
      time: { hour: '2-digit', minute: '2-digit' },
    };
    return new Intl.DateTimeFormat(this.locale(), options[style]).format(date);
  }

  /** Payment statuses arrive from the API as lowercase keys. */
  paymentStatusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'Pending payment',
      paid: 'Paid',
      failed: 'Failed',
      refunded: 'Refunded',
    };
    return this.t(labels[status] ?? status);
  }

  /** Payment methods arrive from the API as lowercase keys ("cod"). */
  paymentMethodLabel(method: string): string {
    const labels: Record<string, string> = {
      cod: 'Cash on delivery',
      card: 'Card',
      stripe: 'Card',
    };
    return this.t(labels[method] ?? method);
  }

  /** Order statuses arrive from the API as lowercase keys. */
  statusLabel(status: string): string {
    const labels: Record<string, string> = {
      pending: 'Pending',
      confirmed: 'Confirmed',
      processing: 'Processing',
      shipped: 'Shipped',
      delivered: 'Delivered',
      cancelled: 'Cancelled',
    };
    return this.t(labels[status] ?? status);
  }

  /**
   * A person's name: the optional Arabic name in Arabic mode, the usual name
   * otherwise. An empty Arabic name always falls back, so nothing shows blank.
   */
  personName(person: { name: string; nameAr?: string } | null | undefined): string {
    if (!person) return '';
    const arabic = (person.nameAr ?? '').trim();
    return this.current() === 'ar' && arabic ? arabic : person.name;
  }

  /**
   * An order-history note. Notes the system writes itself are stored in English
   * and translated here; a note an admin typed is shown exactly as typed.
   */
  historyNote(note: string | null | undefined): string {
    const text = (note ?? '').trim();
    if (!text) return '';
    const stripe = text.match(/^Refunded through Stripe \((.+)\)$/);
    if (stripe) return this.t('Refunded through Stripe ({id})', { id: stripe[1] });
    const systemNotes = [
      'Order placed',
      'Cancelled by customer',
      'Paid by card through Stripe',
      'Payment cancelled by customer',
      'Cash refunded to the customer',
    ];
    return systemNotes.includes(text) ? this.t(text) : text;
  }

  /** Countries are stored in English; the ones the shop ships to read in Arabic too. */
  countryName(country: string | null | undefined): string {
    const text = (country ?? '').trim();
    if (!text) return '';
    const labels: Record<string, string> = {
      Egypt: 'Egypt',
      'Saudi Arabia': 'Saudi Arabia',
      'United Arab Emirates': 'United Arab Emirates',
    };
    return this.t(labels[text] ?? text);
  }

  /** Catalogue names ship in both languages; Arabic wins when it is there. */
  productName(product: { name: string; nameAr?: string } | null | undefined): string {
    if (!product) return '';
    return this.current() === 'ar' && product.nameAr ? product.nameAr : product.name;
  }

  productDescription(product: { description: string; descriptionAr?: string } | null | undefined): string {
    if (!product) return '';
    return this.current() === 'ar' && product.descriptionAr ? product.descriptionAr : product.description;
  }

  categoryName(category: { name: string; nameAr?: string } | null | undefined): string {
    if (!category) return '';
    return this.current() === 'ar' && category.nameAr ? category.nameAr : category.name;
  }

  categoryDescription(category: { description?: string; descriptionAr?: string } | null | undefined): string {
    if (!category) return '';
    return this.current() === 'ar' && category.descriptionAr ? category.descriptionAr : category.description ?? '';
  }
}
