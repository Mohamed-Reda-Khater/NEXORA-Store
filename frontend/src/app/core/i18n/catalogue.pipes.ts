import { inject, Pipe, PipeTransform } from '@angular/core';
import { I18n } from './i18n.service';

/** Catalogue copy is stored in both languages; these pick the active one. */
@Pipe({ name: 'productName', pure: false })
export class ProductNamePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(product: { name: string; nameAr?: string } | null | undefined): string {
    return this.i18n.productName(product);
  }
}

@Pipe({ name: 'productDescription', pure: false })
export class ProductDescriptionPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(product: { description: string; descriptionAr?: string } | null | undefined): string {
    return this.i18n.productDescription(product);
  }
}

@Pipe({ name: 'categoryName', pure: false })
export class CategoryNamePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(category: { name: string; nameAr?: string } | null | undefined): string {
    return this.i18n.categoryName(category);
  }
}

@Pipe({ name: 'categoryDescription', pure: false })
export class CategoryDescriptionPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(category: { description?: string; descriptionAr?: string } | null | undefined): string {
    return this.i18n.categoryDescription(category);
  }
}

/** An account name: the Arabic one in Arabic mode, the usual one otherwise. */
@Pipe({ name: 'personName', pure: false })
export class PersonNamePipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(person: { name: string; nameAr?: string } | null | undefined): string {
    return this.i18n.personName(person);
  }
}

/** A plain number in the active language: ١٢٣ in Arabic, 123 in English. */
@Pipe({ name: 'num', pure: false })
export class NumPipe implements PipeTransform {
  private readonly i18n = inject(I18n);
  transform(value: number | string | null | undefined, options?: Intl.NumberFormatOptions): string {
    if (value === null || value === undefined || value === '') return '';
    const asNumber = Number(value);
    if (Number.isNaN(asNumber)) return '';
    return this.i18n.num(asNumber, options ?? {});
  }
}
