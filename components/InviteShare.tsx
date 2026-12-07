'use client';
import { useState } from 'react';

export function InviteShare({ link, title }: { link: string; title: string }) {
  const [copied, setCopied] = useState(false);
  const text = `دعوة لمراجعة اتفاق «${title}» على تَدراك والموافقة عليه:\n${link}`;
  return (
    <div className="space-y-2">
      <input readOnly dir="ltr" className="field mono text-xs" value={link} aria-label="رابط الدعوة" data-testid="invite-link" onFocus={(e) => e.target.select()} />
      <div className="grid grid-cols-2 gap-2">
        <button type="button" className="btn-ghost btn-sm" onClick={async () => { await navigator.clipboard?.writeText(link).catch(() => {}); setCopied(true); }}>{copied ? 'نُسخ ✓' : 'انسخ رابط الدعوة'}</button>
        <a className="btn-ghost btn-sm" target="_blank" rel="noopener noreferrer" href={`https://wa.me/?text=${encodeURIComponent(text)}`}>أرسل عبر واتساب</a>
      </div>
    </div>
  );
}
