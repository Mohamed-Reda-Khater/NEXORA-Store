import {
  Component,
  ElementRef,
  EventEmitter,
  Output,
  computed,
  forwardRef,
  inject,
  input,
  signal,
  viewChildren,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { I18n } from '../../core/i18n/i18n.service';
import { TPipe } from '../../core/i18n/t.pipe';

const ARABIC_INDIC = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];

/** Accepts Arabic-Indic digits too, and always reports Western ones upward. */
function toWesternDigit(character: string): string {
  const code = character.charCodeAt(0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  return character;
}

function digitsOnly(text: string): string {
  return text
    .split('')
    .map(toWesternDigit)
    .filter((character) => character >= '0' && character <= '9')
    .join('');
}

/**
 * The six-box code field used by the signup and reset screens.
 *
 * It reports the code as one string, moves the caret on its own, accepts a
 * pasted code, and prints Arabic-Indic digits when the shop is in Arabic while
 * always handing the API Western digits.
 */
@Component({
  selector: 'app-otp-input',
  imports: [TPipe],
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => OtpInput),
      multi: true,
    },
  ],
  template: `
    <div class="flex items-center justify-between gap-2 sm:gap-3" dir="ltr">
      @for (index of slots(); track index) {
        <input
          #box
          type="text"
          inputmode="numeric"
          autocomplete="one-time-code"
          maxlength="1"
          class="h-14 w-full min-w-0 rounded-[4px] border border-line bg-white text-center text-[22px] font-medium leading-none text-ink outline-none transition focus:border-tangerine focus:ring-1 focus:ring-tangerine disabled:opacity-60"
          [class.border-tangerine]="value().length === length()"
          [value]="display(index)"
          [disabled]="disabled()"
          [attr.aria-label]="'Digit {index} of {total}' | t: { index: i18n.num(index + 1), total: i18n.num(length()) }"
          (input)="onInput($event, index)"
          (keydown)="onKeydown($event, index)"
          (paste)="onPaste($event)"
          (blur)="onBlur()"
        />
      }
    </div>
  `,
})
export class OtpInput implements ControlValueAccessor {
  private readonly i18n = inject(I18n);
  private readonly boxes = viewChildren<ElementRef<HTMLInputElement>>('box');

  /** How many boxes to draw; the API sends six digits. */
  readonly length = input(6);
  /** Fires as soon as the last box is filled, so the caller can submit. */
  @Output() readonly completed = new EventEmitter<string>();

  protected readonly slots = computed(() => Array.from({ length: this.length() }, (_, index) => index));
  protected readonly value = signal('');
  protected readonly disabled = signal(false);

  private onChange: (value: string) => void = () => undefined;
  private onTouched: () => void = () => undefined;

  writeValue(value: string | null): void {
    this.value.set(digitsOnly(value ?? '').slice(0, this.length()));
  }

  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this.disabled.set(isDisabled);
  }

  /** What the box shows: the stored Western digit, printed in the active locale. */
  protected display(index: number): string {
    const digit = this.value()[index] ?? '';
    if (!digit) return '';
    return this.i18n.lang() === 'ar' ? ARABIC_INDIC[Number(digit)] : digit;
  }

  protected onInput(event: Event, index: number): void {
    const input = event.target as HTMLInputElement;
    const typed = digitsOnly(input.value);
    input.value = this.display(index);

    if (!typed) {
      this.writeDigit(index, '');
      return;
    }

    // A fast typist or a phone keyboard can drop several digits in at once.
    const boxes = this.emptyBoxes();
    let cursor = index;
    for (const digit of typed.split('')) {
      if (cursor >= this.length()) break;
      boxes[cursor] = digit;
      cursor += 1;
    }
    this.commit(boxes);
  }

  protected onKeydown(event: KeyboardEvent, index: number): void {
    if (event.key === 'Backspace') {
      event.preventDefault();
      const boxes = this.emptyBoxes();
      if (boxes[index]) boxes[index] = '';
      else if (index > 0) boxes[index - 1] = '';
      this.commit(boxes);
      return;
    }
    if (event.key === 'ArrowLeft' && index > 0) {
      event.preventDefault();
      this.focus(index - 1);
    }
    if (event.key === 'ArrowRight' && index < this.length() - 1) {
      event.preventDefault();
      this.focus(index + 1);
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    const text = event.clipboardData?.getData('text') ?? '';
    const pasted = digitsOnly(text).slice(0, this.length());
    if (!pasted) return;
    event.preventDefault();
    const boxes = this.emptyBoxes();
    pasted.split('').forEach((digit, offset) => {
      if (offset < this.length()) boxes[offset] = digit;
    });
    this.commit(boxes);
  }

  protected onBlur(): void {
    this.onTouched();
  }

  /** One entry per box, so a digit keeps its place while the others are empty. */
  private emptyBoxes(): string[] {
    return Array.from({ length: this.length() }, (_, index) => this.value()[index] ?? '');
  }

  private writeDigit(index: number, digit: string): void {
    const boxes = this.emptyBoxes();
    boxes[index] = digit;
    this.commit(boxes);
  }

  /** Stores the code without gaps and puts the caret on the first empty box. */
  private commit(boxes: string[]): void {
    const next = boxes.join('').slice(0, this.length());
    this.value.set(next);
    this.onChange(next);
    this.focus(Math.min(next.length, this.length() - 1));
    if (next.length === this.length()) this.completed.emit(next);
  }

  private focus(index: number): void {
    const box = this.boxes()[index]?.nativeElement;
    if (box) {
      box.focus();
      box.select?.();
    }
  }
}
