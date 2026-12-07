'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';

export default function JoinButton({ token }: { token: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  return (
    <div>
      <button className="btn-primary w-full" disabled={busy} data-testid="join" onClick={async () => {
        setBusy(true); setErr('');
        const r = await fetch('/api/join', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ token }) });
        const j = await r.json();
        if (!r.ok) { setErr(j.error); setBusy(false); return; }
        router.push(`/a/${j.agreementId}`);
      }}>{busy ? '…' : 'راجع ووافق أو اعترض'}</button>
      {err && <p role="alert" className="mt-2 text-sm text-error">{err}</p>}
    </div>
  );
}
