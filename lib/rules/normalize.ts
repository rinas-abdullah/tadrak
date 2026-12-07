// تطبيع النص العربي للتحليل فقط. النص الأصلي يُحفظ كما هو.
const TASHKEEL = /[ؐ-ًؚ-ٰٟۖ-ۭ]/g;
const BIDI = /[​-‏‪-‮⁦-⁩﻿]/g;

export function toLatinDigits(s: string): string {
  return s
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x0660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x06f0))
    .replace(/٬/g, ',') // فاصل الآلاف العربي
    .replace(/٫/g, '.');
}

export function normalize(s: string): string {
  return toLatinDigits(s)
    .replace(BIDI, '')
    .replace(TASHKEEL, '')
    .replace(/ـ/g, '') // تطويل
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/ؤ/g, 'و')
    .replace(/ئ/g, 'ي')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** يطبّع قائمة كلمات مفتاحية مكتوبة بإملاء عادي */
export const nlist = (words: string[]) => words.map(normalize);

/** كلمات النص بعد التطبيع وإزالة علامات الترقيم */
export function words(n: string): string[] {
  return n.split(/[\s،,.!?؟:;\-–—()«»"'\/]+/).filter(Boolean);
}

/** هل يحتوي النص المطبّع على عبارة (بحدود كلمات، مع قبول بادئة و/ب/ف/ل/ك) */
export function hasPhrase(n: string, phrase: string): boolean {
  const esc = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`(^|[\\s،,.!?؟:;\\-])(?:[وبفلك]|ال)?${esc}(?=$|[\\s،,.!?؟:;\\-])`).test(n);
}
export const hasAny = (n: string, phrases: string[]) => phrases.some((p) => hasPhrase(n, p));
/** يحتوي على جذر الكلمة في أي موضع (للكلمات المتصرفة) */
export const hasStem = (n: string, stems: string[]) => stems.some((s) => n.includes(s));
