import { describe, it, expect } from 'vitest';
import { putFile, getFile, deleteFile, signedFileUrl, verifyFileSig } from '@/lib/storage';

describe('التخزين داخل القاعدة (وضع Vercel بلا Blob)', () => {
  it('يحفظ ويقرأ ويحذف، والروابط موقّعة ومؤقتة', async () => {
    process.env.FILE_STORAGE = 'db';
    const key = await putFile('agr/abc.png', Buffer.from('hello-bytes'), 'image/png');
    expect(key).toBe('db:agr/abc.png');
    expect((await getFile(key)).toString()).toBe('hello-bytes');
    await deleteFile(key);
    await expect(getFile(key)).rejects.toThrow();
    const u = new URL('http://x' + signedFileUrl('ev1', 60));
    expect(verifyFileSig('ev1', u.searchParams.get('exp'), u.searchParams.get('sig'))).toBe(true);
    expect(verifyFileSig('ev2', u.searchParams.get('exp'), u.searchParams.get('sig'))).toBe(false);
    expect(verifyFileSig('ev1', String(Math.floor(Date.now() / 1000) - 5), u.searchParams.get('sig'))).toBe(false);
    delete process.env.FILE_STORAGE;
  });
});
