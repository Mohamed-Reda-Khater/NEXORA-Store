/**
 * Builds a case-insensitive regex for a search term that also matches Arabic
 * spelling variations: optional diacritics (tashkeel), the alef family
 * (ا أ إ آ ٱ), teh marbuta vs heh (ة/ه), alef maqsura vs yeh (ى/ي/ئ),
 * waw vs hamza-on-waw (و/ؤ), kaf variants (ك/ک) and Arabic-Indic digits.
 * Latin text behaves exactly as before.
 */

const DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

const ALTERNATES = {
  'ا': 'اأإآٱ',
  'أ': 'اأإآٱ',
  'إ': 'اأإآٱ',
  'آ': 'اأإآٱ',
  'ٱ': 'اأإآٱ',
  'ه': 'هة',
  'ة': 'هة',
  'ي': 'يىئ',
  'ى': 'يىئ',
  'ئ': 'يىئ',
  'و': 'وؤ',
  'ؤ': 'وؤ',
  'ك': 'كک',
  'ک': 'كک',
};

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';
const LATIN_DIGITS = '0123456789';

const REGEX_SPECIAL = /[.*+?^${}()|[\]\\]/;

/** Characters that must stay literal inside a character class. */
function classSafe(chars) {
  return chars.replace(/[\\\]^$.*+?(){}|/-]/g, (c) => '\\' + c);
}

function charPattern(ch) {
  const arabicDigit = ARABIC_DIGITS.indexOf(ch);
  if (arabicDigit !== -1) {
    return '[' + classSafe(ch + LATIN_DIGITS[arabicDigit]) + ']';
  }
  const latinDigit = LATIN_DIGITS.indexOf(ch);
  if (latinDigit !== -1) {
    return '[' + classSafe(ch + ARABIC_DIGITS[latinDigit]) + ']';
  }
  if (ALTERNATES[ch]) return '[' + classSafe(ALTERNATES[ch]) + ']';
  if (REGEX_SPECIAL.test(ch)) return '\\' + ch;
  return ch;
}

/** Optional diacritics and tatweel may sit after any letter. */
const OPTIONAL_MARKS = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670\\u06D6-\\u06ED\\u0640]*';

function arabicAwareRegex(term) {
  const cleaned = String(term == null ? '' : term).replace(DIACRITICS, '').trim();
  if (!cleaned) return null;
  const pattern = cleaned
    .split(/\s+/)
    .map((word) => Array.from(word).map(charPattern).join(OPTIONAL_MARKS))
    .join('\\s+');
  return new RegExp(pattern + OPTIONAL_MARKS, 'i');
}

module.exports = { arabicAwareRegex };
