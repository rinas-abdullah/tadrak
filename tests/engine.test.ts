import { describe, it, expect } from 'vitest';
import { prisma } from '@/lib/db';
import { sha256, termsHash } from '@/lib/hash';
import { approve, uploadEvidence, postEvent, proposeVersion, AppError } from '@/lib/service';
import { verifyChain } from '@/lib/audit';
import { reevaluate } from '@/lib/cege/graph';
import { classifyEvent } from '@/lib/cege/events';
import { makeActiveAgreement, reqByKey, memStore, V1 } from './helpers';

const file = (s: string) => ({ name: `${s}.jpg`, type: 'image/jpeg', bytes: Buffer.from(s) });
async function upload(id: string, partyId: string, reqKey: string, content: string, clientHash?: string) {
  const r = await reqByKey(id, reqKey);
  const f = file(content);
  return uploadEvidence({ agreementId: id, partyId, requirementId: r.id, file: f, clientSha256: clientHash ?? sha256(f.bytes), clientTakenAt: null, store: memStore });
}

describe('البصمة المزدوجة للأدلة', () => {
  it('#17 تعديل بايت واحد مع إرسال البصمة القديمة يُرفض', async () => {
    const { id, provider } = await makeActiveAgreement();
    const original = Buffer.from('photo-bytes-v1');
    const tampered = Buffer.from('photo-bytes-v2');
    const r = await reqByKey(id, 'plumbing_photos');
    await expect(uploadEvidence({ agreementId: id, partyId: provider.id, requirementId: r.id, file: { name: 'a.jpg', type: 'image/jpeg', bytes: tampered }, clientSha256: sha256(original), clientTakenAt: null, store: memStore }))
      .rejects.toMatchObject({ status: 422 });
    expect(await prisma.evidence.count({ where: { agreementId: id } })).toBe(0);
  });
  it('#18 رفع نفس الملف مرتين يُرفض التكرار', async () => {
    const { id, provider } = await makeActiveAgreement();
    await upload(id, provider.id, 'plumbing_photos', 'same');
    await expect(upload(id, provider.id, 'demolition_photos', 'same')).rejects.toMatchObject({ status: 409 });
  });
});

describe('الموافقات المربوطة ببصمة البنود', () => {
  it('ترفض الموافقة على بصمة لا تطابق، وتُلغى الموافقة عند تغيّر البنود', async () => {
    const { id, client, provider } = await makeActiveAgreement();
    const v2terms = { ...V1, spec: 'عزل B', price: 9500, days: 13 };
    const p = await proposeVersion(id, provider.id, v2terms, 'تغيير مادة العزل');
    expect(p.number).toBe(2);
    await approve(id, provider.id, 2, p.termsHash, 't');
    await expect(approve(id, client.id, 2, termsHash(V1), 't')).rejects.toBeInstanceOf(AppError);
    // تعديل الإصدار المعلّق يلغي موافقة مقدّم الخدمة
    const edited = await proposeVersion(id, client.id, { ...v2terms, days: 14 }, 'مدة أطول');
    expect(edited.invalidated).toBe(1);
    expect(await prisma.approval.count({ where: { version: { agreementId: id, number: 2 } } })).toBe(0);
  });
});

describe('#19 CEGE السيناريو المرجعي', () => {
  it('نقي: E3 فقط stale، واختبار التسرب sinceVersion=2', () => {
    const stages = [
      { id: 's1', key: 'demolition', name: 'الإزالة', covers: [] },
      { id: 's2', key: 'plumbing', name: 'السباكة', covers: [] },
      { id: 's3', key: 'insulation', name: 'العزل', covers: ['plumbing'] },
      { id: 's4', key: 'tiling', name: 'البلاط', covers: ['insulation'] },
      { id: 's5', key: 'handover', name: 'الاستلام', covers: [] },
    ];
    const requirements = [
      { id: 'r1', stageId: 's1', text: 'صور قبل الإزالة وبعدها', dependsOn: [], sinceVersion: 1 },
      { id: 'r2', stageId: 's2', text: 'صور التمديدات قبل التغطية', dependsOn: [], sinceVersion: 1 },
      { id: 'r3', stageId: 's3', text: 'صور تنفيذ العزل', dependsOn: ['spec'], sinceVersion: 1 },
      { id: 'r4', stageId: 's3', text: 'اختبار التسرب', dependsOn: ['spec'], sinceVersion: 1 },
      { id: 'r5', stageId: 's4', text: 'صور البلاط بعد التركيب', dependsOn: [], sinceVersion: 1 },
      { id: 'r6', stageId: 's5', text: 'محضر استلام', dependsOn: ['acceptance'], sinceVersion: 1 },
    ];
    const evidence = [
      { id: 'E1', requirementId: 'r1', fileName: 'صور الإزالة', versionNumber: 1, stale: false },
      { id: 'E2', requirementId: 'r2', fileName: 'صور السباكة', versionNumber: 1, stale: false },
      { id: 'E3', requirementId: 'r3', fileName: 'عبوة A', versionNumber: 1, stale: false },
    ];
    const v2 = { ...V1, spec: 'عزل B' };
    const impact = reevaluate({ versions: [{ number: 1, terms: V1, approvals: [] }, { number: 2, terms: v2, approvals: [] }], stages, requirements, evidence }, V1, v2, 1, 2);
    expect(impact.changedTerms).toEqual(['spec']);
    expect(impact.evidenceUpdates.map((e) => e.id)).toEqual(['E3']);
    expect(impact.requirementUpdates.map((r) => r.id).sort()).toEqual(['r3', 'r4']);
    expect(impact.requirementUpdates.find((r) => r.id === 'r4')!.sinceVersion).toBe(2);
    expect(impact.outOfScope.map((o) => o.id)).toEqual(expect.arrayContaining(['evidence:E1', 'evidence:E2', 'req:r1', 'req:r2']));
    expect(impact.affectedCount).toBe(3);
    expect(impact.total).toBe(9);
    expect(impact.summary).toBe('إعادة تقييم انتقائية: 3 من 9 عناصر');
  });

  it('عبر قاعدة البيانات: لا يُحذف أي دليل، وتغيير السعر وحده لا يمس الأدلة', async () => {
    const { id, client, provider } = await makeActiveAgreement();
    await upload(id, provider.id, 'demolition_photos', 'E1');
    await upload(id, provider.id, 'plumbing_photos', 'E2');
    const e3 = await upload(id, provider.id, 'insulation_photos', 'E3');
    const v2 = { ...V1, spec: 'عزل B', price: 9500, days: 13 };
    const p = await proposeVersion(id, provider.id, v2, 'تغيير العزل من A إلى B');
    // قبل موافقة الطرفين: لا أثر
    expect((await prisma.evidence.findUniqueOrThrow({ where: { id: e3.id } })).stale).toBe(false);
    await approve(id, provider.id, 2, p.termsHash, 't');
    const res = await approve(id, client.id, 2, p.termsHash, 't');
    expect(res.active).toBe(true);
    const ev = await prisma.evidence.findMany({ where: { agreementId: id } });
    expect(ev.length).toBe(3);
    expect(ev.filter((e) => e.stale).map((e) => e.id)).toEqual([e3.id]);
    expect((await reqByKey(id, 'leak_test')).sinceVersion).toBe(2);
    expect((await reqByKey(id, 'plumbing_photos')).sinceVersion).toBe(1);
    const log = await prisma.auditLog.findFirstOrThrow({ where: { agreementId: id, action: 'cege_reevaluated' } });
    expect((log.payload as any).summary).toBe('إعادة تقييم انتقائية: 3 من 9 عناصر');
    // v3: السعر فقط
    const p3 = await proposeVersion(id, provider.id, { ...v2, price: 9800 }, 'سعر');
    await approve(id, provider.id, 3, p3.termsHash, 't');
    const r3 = await approve(id, client.id, 3, p3.termsHash, 't');
    expect(r3.impact!.affectedCount).toBe(0);
    expect(await prisma.evidence.count({ where: { agreementId: id, stale: true } })).toBe(1);
  });
});

describe('نوافذ الإثبات', () => {
  it('#20 «بكرا الصباح برنكب البلاط» ودليل التسرب ناقص ← تنبيه evidence_window عاجل', async () => {
    const { id, provider, client } = await makeActiveAgreement();
    await upload(id, provider.id, 'insulation_photos', 'ins');
    const r = await postEvent(id, provider.id, 'بكرا الصباح برنكب البلاط', provider.id);
    expect(r.type).toBe('EvidenceWindowRisk');
    expect(r.alert?.kind).toBe('evidence_window');
    expect(r.window!.missing.map((m) => m.text)).toEqual(['اختبار التسرب']);
    expect(r.classification.urgent).toBe(true);
    expect(r.alert!.title).toBe('نافذة إثبات مهددة بالضياع: البلاط سيغطي العزل، ودليل اختبار التسرب غير مسجل');
    void client;
  });
  it('#21 نفس الرسالة بعد رفع دليل التسرب ← لا تنبيه', async () => {
    const { id, provider } = await makeActiveAgreement();
    await upload(id, provider.id, 'insulation_photos', 'ins2');
    await postEvent(id, provider.id, 'بكرا الصباح برنكب البلاط', provider.id);
    await upload(id, provider.id, 'leak_test', 'leak');
    const r = await postEvent(id, provider.id, 'بكرا الصباح برنكب البلاط', provider.id);
    expect(r.window!.complete).toBe(true);
    expect(r.alert).toBeNull();
    expect(await prisma.alert.count({ where: { agreementId: id, kind: 'evidence_window', resolved: false } })).toBe(0);
  });
  it('دليل مرتبط بإصدار سابق لا يكفي لإغلاق النافذة', async () => {
    const { id, provider, client } = await makeActiveAgreement();
    await upload(id, provider.id, 'insulation_photos', 'insA');
    await upload(id, provider.id, 'leak_test', 'leakA');
    const p = await proposeVersion(id, provider.id, { ...V1, spec: 'عزل B' }, 'B');
    await approve(id, provider.id, 2, p.termsHash, 't');
    await approve(id, client.id, 2, p.termsHash, 't');
    const r = await postEvent(id, provider.id, 'بكرا برنكب البلاط', provider.id);
    expect(r.window!.missing.map((m) => m.reason)).toEqual(['stale', 'stale']);
  });
});

describe('تصنيف الرسائل الواردة', () => {
  const t = (s: string, pending = false) => classifyEvent(s, 'bath', { pendingChange: pending });
  it('الأنواع', () => {
    expect(t('حولت لك 3,200').type).toBe('PaymentReported');
    expect(t('حولت لك 3,200').amount).toBe(3200);
    expect(t('خلصنا تمديدات السباكة')).toMatchObject({ type: 'MilestoneUpdate', stageKey: 'plumbing' });
    expect(t('بنسوي شغل زيادة بـ1500')).toMatchObject({ type: 'ChangeRequested', amount: 1500 });
    expect(t('بكرا الصباح برنكب البلاط')).toMatchObject({ type: 'EvidenceWindowRisk', stageKey: 'tiling', urgent: true });
    expect(t('الشغل مو مثل ما اتفقنا').type).toBe('DisputeSignal');
    const ack = t('تمام', true);
    expect(ack.type).toBe('General');
    expect(ack.note).toContain('لا يُعد موافقة');
  });
});

describe('#22 سلسلة السجل', () => {
  it('تعديل سطر مباشرة في القاعدة ← verify يعيد ok:false وbrokenAt', async () => {
    const { id } = await makeActiveAgreement();
    expect((await verifyChain(id)).ok).toBe(true);
    const row = await prisma.auditLog.findFirstOrThrow({ where: { agreementId: id, seq: 2 } });
    // عبث مباشر بالقاعدة (خارج كود التطبيق) لمحاكاة التلاعب
    await prisma.$executeRawUnsafe(`UPDATE "AuditLog" SET "payload" = '{"tampered":true}' WHERE "id" = '${row.id}'`);
    const v = await verifyChain(id);
    expect(v.ok).toBe(false);
    expect((v as any).brokenAt).toBe(2);
  });
});
