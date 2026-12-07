'use client';
import { useState } from 'react';
import { CLAUSE_AR, CLAUSE_KEYS, type ClauseKey } from '@/lib/rules/types';
import { STATUS_CLS } from './ui';
import { STATUS_AR, type ClauseStatus } from '@/lib/rules/types';

type C = { status: string; quote?: string | null; messageIdx?: number | null; note?: string };

export function ClauseGrid({ clauses, approvedCount = 0 }: { clauses: Record<string, C>; approvedCount?: number }) {
  const [open, setOpen] = useState<ClauseKey | null>(null);
  const sel = open ? clauses[open] : null;
  return (
    <div>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="list">
        {CLAUSE_KEYS.map((k) => {
          const c = clauses[k] ?? { status: 'missing' };
          return (
            <button key={k} type="button" role="listitem" data-clause={k} data-status={c.status} onClick={() => setOpen(open === k ? null : k)}
              className={`min-h-[56px] rounded-2xl border px-3 py-2 text-start transition ${STATUS_CLS[c.status as ClauseStatus]} ${open === k ? 'ring-2 ring-accent/60' : ''}`}>
              <span className="block text-sm font-semibold text-text">{CLAUSE_AR[k]}</span>
              <span className="text-xs">{STATUS_AR[c.status as ClauseStatus]}</span>
            </button>
          );
        })}
      </div>
      {open && sel && (
        <div className="glass-2 appear mt-3 p-3 text-sm">
          <p className="font-semibold">{CLAUSE_AR[open]}</p>
          {sel.quote ? <p className="mt-1">«{sel.quote}» <span className="text-xs text-muted">— الرسالة {(sel.messageIdx ?? 0) + 1}</span></p> : <p className="mt-1 text-muted">لا يوجد اقتباس.</p>}
          {sel.note && <p className="mt-1 text-xs text-muted">{sel.note}</p>}
        </div>
      )}
      <p className="mt-3 text-sm text-muted">معتمد من الطرفين: {approvedCount} من 12. وجود المعلومة لا يعني اعتمادها.</p>
    </div>
  );
}
