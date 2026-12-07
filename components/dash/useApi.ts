'use client';
import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';

export function useApi() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const call = useCallback(async <T,>(url: string, init?: RequestInit & { json?: unknown }): Promise<T | null> => {
    setBusy(true); setError('');
    try {
      const r = await fetch(url, { ...init, headers: init?.json !== undefined ? { 'Content-Type': 'application/json' } : init?.headers, body: init?.json !== undefined ? JSON.stringify(init.json) : init?.body });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setError(j.error ?? 'حدث خطأ'); return null; }
      router.refresh();
      return j as T;
    } catch { setError('تعذّر الاتصال'); return null; } finally { setBusy(false); }
  }, [router]);
  return { call, busy, error, setError };
}
