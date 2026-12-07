import { toLatinDigits } from './normalize';
import type { ChatMessage } from './types';

const BIDI = /[​-‏‪-‮⁦-⁩﻿]/g;
// iOS: [7/12/26، 9:41:05 م] أبو فهد: النص
const IOS = /^\[(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})[،,]?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([صمAaPp][\.]?[Mm]?\.?)?\]\s*([^:]{1,60}?):\s?([\s\S]*)$/;
// Android: 7/12/26، 9:41 م - أبو فهد: النص   |  12/7/26, 9:41 PM - Abu Fahad: text
const ANDROID = /^(\d{1,4})[\/.\-](\d{1,2})[\/.\-](\d{1,4})[،,]?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([صمAaPp][\.]?[Mm]?\.?)?\s*[-–]\s*([\s\S]*)$/;
const PLAIN = /^([^:：]{1,40})[:：]\s*([\s\S]+)$/;

const IGNORE = [
  /<media omitted>/i, /غير مضمن(ة)?/, /تم حذف هذه الرسالة/, /this message was deleted/i, /you deleted this message/i,
  /(image|video|audio|sticker|gif|document) omitted/i, /تم استبعاد/, /end-to-end encrypted/i, /مشفّرة|مشفرة/, /<تم تعديل هذه الرسالة>|<this message was edited>/i,
];
export const isIgnorable = (t: string) => IGNORE.some((re) => re.test(t));

function toDate(a: number, b: number, y: number, h: number, min: number, s: number, ampm: string | undefined, english: boolean): string | null {
  let day: number, month: number;
  if (a > 31) { // y/m/d
    [y, month, day] = [a, b, y];
  } else if (english) { month = a; day = b; } else { day = a; month = b; }
  if (month > 12 && day <= 12) [day, month] = [month, day];
  if (y < 100) y += 2000;
  const p = (ampm || '').toLowerCase().replace(/\./g, '');
  if ((p === 'م' || p === 'pm' || p === 'p') && h < 12) h += 12;
  if ((p === 'ص' || p === 'am' || p === 'a') && h === 12) h = 0;
  const d = new Date(Date.UTC(y, month - 1, day, h, min, s));
  return isNaN(d.getTime()) ? null : d.toISOString();
}

export type ParseResult = { messages: ChatMessage[]; format: 'ios' | 'android' | 'plain'; skipped: number };

/** يحلل نص تصدير واتساب أو أسطر «الاسم: النص». يحتفظ بالنص الأصلي كما هو. */
export function parseChat(raw: string): ParseResult {
  const lines = raw.replace(/\r\n?/g, '\n').split('\n');
  const probe = (l: string) => toLatinDigits(l.replace(BIDI, '')).trim();
  const iosCount = lines.filter((l) => IOS.test(probe(l))).length;
  const andCount = lines.filter((l) => ANDROID.test(probe(l))).length;
  const format: ParseResult['format'] = iosCount === 0 && andCount === 0 ? 'plain' : iosCount >= andCount ? 'ios' : 'android';
  const english = /\b(AM|PM)\b/i.test(raw) && !/[صم]\]|\s[صم]\s-/.test(toLatinDigits(raw));
  const out: { sender: string; text: string; sentAt: string | null; system?: boolean }[] = [];
  let skipped = 0;

  for (const original of lines) {
    const clean = original.replace(BIDI, '');
    const p = toLatinDigits(clean).trim();
    let started = false;
    if (format === 'ios' || format === 'android') {
      const m = (format === 'ios' ? IOS : ANDROID).exec(p);
      if (m) {
        started = true;
        const sentAt = toDate(+m[1], +m[2], +m[3], +m[4], +m[5], +(m[6] || 0), m[7], english);
        // النص الأصلي (بأرقامه الأصلية): نأخذ ما بعد أول ": " بعد المرسل من السطر غير المحوّل
        let sender: string, body: string;
        if (format === 'ios') { sender = m[8].trim(); body = m[9]; }
        else {
          const rest = m[8];
          const pm = /^([^:]{1,60}?):\s?([\s\S]*)$/.exec(rest);
          if (!pm) { out.push({ sender: '', text: rest, sentAt, system: true }); skipped++; continue; } // رسالة نظام
          sender = pm[1].trim(); body = pm[2];
        }
        // استعادة النص بأرقامه الأصلية
        const idx = clean.indexOf(sender + ':');
        const origBody = idx >= 0 ? clean.slice(idx + sender.length + 1).replace(/^\s/, '') : body;
        out.push({ sender, text: origBody, sentAt });
        continue;
      }
    } else {
      const m = PLAIN.exec(clean.trim());
      if (m) { started = true; out.push({ sender: m[1].trim(), text: m[2].trim(), sentAt: null }); continue; }
    }
    if (!started) {
      if (!clean.trim()) { if (out.length) out[out.length - 1].text += '\n'; continue; }
      if (out.length) out[out.length - 1].text += '\n' + clean;
    }
  }
  const messages: ChatMessage[] = [];
  for (const o of out) {
    const text = o.text.replace(/\n+$/, '').trim();
    if (o.system || !text || isIgnorable(text)) { if (!o.system) skipped++; continue; }
    messages.push({ index: messages.length, sender: o.sender, text, sentAt: o.sentAt });
  }
  return { messages, format, skipped };
}

/** يستخرج _chat.txt من ملف zip لتصدير واتساب */
export async function chatFromZip(data: ArrayBuffer | Uint8Array): Promise<string> {
  const JSZip = (await import('jszip')).default;
  const zip = await JSZip.loadAsync(data);
  const file = zip.file('_chat.txt') ?? zip.file(/\.txt$/i)[0];
  if (!file) throw new Error('لم يُعثر على ملف المحادثة داخل الملف المضغوط');
  return file.async('string');
}
