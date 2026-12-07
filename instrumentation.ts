export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { ensureSchema } = await import('./lib/ensure-schema');
  try { await ensureSchema(); } catch (e) { console.error('[tadrak] ensureSchema failed', e); }
}
