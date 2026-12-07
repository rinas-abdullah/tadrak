// عمليات النطاق. الـ routes طبقة رقيقة فوق هذه الدوال.
import { randomInt } from 'node:crypto';
import type { Prisma } from '@prisma/client';
import { prisma, type Tx } from './db';
import { appendLog } from './audit';
import { sha256, termsHash } from './hash';
import { newToken } from './auth';
import { TEMPLATES } from './templates';
import { CLAUSE_KEYS, type Analysis, type ChatMessage } from './rules/types';
import { TermsSchema, type Terms } from './terms';
import { reevaluate, diffTerms, type Impact } from './cege/graph';
import { classifyEvent, type EventClassification } from './cege/events';
import { evaluateWindow } from './cege/window';

export class AppError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

const json = (v: unknown) => JSON.parse(JSON.stringify(v)) as Prisma.InputJsonValue;

export async function createAgreement(input: {
  chatText: string; messages: ChatMessage[]; analysis: Analysis; terms: Terms;
  creatorRole: 'client' | 'provider'; clientPhone?: string; providerPhone?: string; isExample?: boolean;
}) {
  const terms = TermsSchema.parse(input.terms);
  const clientToken = newToken();
  const providerToken = newToken();
  const chatHash = sha256(input.chatText);
  const hash = termsHash(terms);
  return prisma.$transaction(async (tx) => {
    const a = await tx.agreement.create({
      data: {
        title: terms.title, template: terms.template, chatText: input.chatText, chatHash, status: 'draft', isExample: !!input.isExample,
        analysis: json({ source: input.analysis.source, rejected: input.analysis.rejected, questions: input.analysis.questions, fallbackNote: input.analysis.fallbackNote ?? null }),
        parties: { create: [
          { role: 'client', name: terms.clientName, phone: input.clientPhone || null, inviteToken: clientToken, joinedAt: input.creatorRole === 'client' ? new Date() : null },
          { role: 'provider', name: terms.providerName, phone: input.providerPhone || null, inviteToken: providerToken, joinedAt: input.creatorRole === 'provider' ? new Date() : null },
        ] },
        messages: { create: input.analysis.rows.map((r) => ({ index: r.index, sender: r.sender, text: r.text, sentAt: r.sentAt ? new Date(r.sentAt) : null, label: r.label, reason: r.reason, source: r.source })) },
      },
      include: { parties: true },
    });
    const creator = a.parties.find((p) => p.role === input.creatorRole)!;
    await tx.version.create({
      data: {
        agreementId: a.id, number: 1, terms: json(terms), termsHash: hash, status: 'pending', proposedBy: creator.id, reason: 'الإصدار الأول من المحادثة',
        clauses: { create: CLAUSE_KEYS.map((k) => ({ key: k, status: input.analysis.clauses[k].status, quote: input.analysis.clauses[k].quote ?? null, messageIdx: input.analysis.clauses[k].messageIdx ?? null })) },
      },
    });
    const tpl = TEMPLATES[terms.template];
    for (const [i, s] of tpl.entries()) {
      await tx.stage.create({
        data: {
          agreementId: a.id, key: s.key, name: s.name, order: i, affectedByMaterial: !!s.affectedByMaterial, covers: s.covers ?? [],
          requirements: { create: s.req.map((r) => ({ key: r.key, text: r.text, dependsOn: r.dependsOn, sinceVersion: 1 })) },
        },
      });
    }
    await appendLog(a.id, creator.id, 'agreement_created', { title: terms.title, template: terms.template, chatHash, isExample: !!input.isExample }, tx);
    await appendLog(a.id, 'system', 'chat_analyzed', { source: input.analysis.source, messages: input.analysis.rows.length, rejected: input.analysis.rejected.length, labels: input.analysis.rows.map((r) => r.label) }, tx);
    await appendLog(a.id, creator.id, 'version_proposed', { number: 1, termsHash: hash }, tx);
    return { id: a.id, creatorToken: creator.inviteToken, inviteTokens: { client: clientToken, provider: providerToken }, otherRole: input.creatorRole === 'client' ? 'provider' : 'client' };
  });
}

export async function getView(agreementId: string, partyId: string) {
  const a = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: {
      parties: true,
      messages: { orderBy: { index: 'asc' } },
      versions: { orderBy: { number: 'asc' }, include: { approvals: true, clauses: true } },
      stages: { orderBy: { order: 'asc' }, include: { requirements: { include: { evidence: { orderBy: { serverAt: 'asc' } } } } } },
      events: { orderBy: { createdAt: 'desc' }, take: 30 },
      alerts: { orderBy: { createdAt: 'desc' } },
      log: { orderBy: { seq: 'asc' } },
      objections: { orderBy: { createdAt: 'desc' } },
    },
  });
  if (!a) throw new AppError(404, 'الاتفاق غير موجود');
  const me = a.parties.find((p) => p.id === partyId);
  if (!me) throw new AppError(403, 'لست طرفاً في هذا الاتفاق');
  return { ...a, me };
}

export function approvedVersion<T extends { status: string; number: number }>(versions: T[]): T | undefined {
  return [...versions].reverse().find((v) => v.status === 'approved');
}

export async function approve(agreementId: string, partyId: string, versionNumber: number, hash: string, userAgent: string | null) {
  return prisma.$transaction(async (tx) => {
    const v = await tx.version.findUnique({ where: { agreementId_number: { agreementId, number: versionNumber } }, include: { approvals: true } });
    if (!v) throw new AppError(404, 'الإصدار غير موجود');
    if (v.status !== 'pending') throw new AppError(409, 'هذا الإصدار ليس بانتظار الموافقة');
    if (hash !== v.termsHash) throw new AppError(409, 'البنود تغيّرت بعد عرضها عليك. حدّث الصفحة وراجعها من جديد');
    if (v.approvals.some((x) => x.partyId === partyId)) throw new AppError(409, 'سبق أن وافقت على هذا الإصدار');
    await tx.approval.create({ data: { versionId: v.id, partyId, termsHash: hash, userAgent: userAgent?.slice(0, 300) ?? null } });
    await tx.party.update({ where: { id: partyId }, data: { joinedAt: new Date() } });
    await appendLog(agreementId, partyId, 'version_approved', { number: versionNumber, termsHash: hash }, tx);
    const count = await tx.approval.count({ where: { versionId: v.id, termsHash: v.termsHash } });
    let impact: Impact | null = null;
    if (count >= 2) {
      const prev = await tx.version.findFirst({ where: { agreementId, status: 'approved' }, orderBy: { number: 'desc' } });
      await tx.version.updateMany({ where: { agreementId, status: 'approved' }, data: { status: 'superseded' } });
      await tx.version.update({ where: { id: v.id }, data: { status: 'approved' } });
      await tx.agreement.update({ where: { id: agreementId }, data: { status: 'active' } });
      await tx.alert.updateMany({ where: { agreementId, kind: 'pending_approval', resolved: false }, data: { resolved: true } });
      await appendLog(agreementId, 'system', 'version_activated', { number: v.number, termsHash: v.termsHash, supersedes: prev?.number ?? null }, tx);
      if (prev) impact = await applyCege(tx, agreementId, prev.terms as Terms, prev.number, v.terms as Terms, v.number);
    }
    return { approvedBy: count, active: count >= 2, impact };
  });
}

async function applyCege(tx: Tx, agreementId: string, prevTerms: Terms, prevNum: number, nextTerms: Terms, nextNum: number): Promise<Impact> {
  const stages = await tx.stage.findMany({ where: { agreementId }, include: { requirements: { include: { evidence: true } } } });
  const versions = await tx.version.findMany({ where: { agreementId }, include: { approvals: true, clauses: true } });
  const impact = reevaluate({
    versions: versions.map((v) => ({ number: v.number, terms: v.terms as Terms, approvals: v.approvals })),
    clauses: versions.find((v) => v.number === nextNum)?.clauses ?? [],
    stages: stages.map((s) => ({ id: s.id, key: s.key, name: s.name, covers: s.covers as string[] })),
    requirements: stages.flatMap((s) => s.requirements.map((r) => ({ id: r.id, stageId: s.id, text: r.text, dependsOn: r.dependsOn as string[], sinceVersion: r.sinceVersion }))),
    evidence: stages.flatMap((s) => s.requirements.flatMap((r) => r.evidence.map((e) => ({ id: e.id, requirementId: r.id, fileName: e.fileName, versionNumber: e.versionNumber, stale: e.stale, staleReason: e.staleReason })))),
  }, prevTerms, nextTerms, prevNum, nextNum);
  for (const r of impact.requirementUpdates) await tx.requirement.update({ where: { id: r.id }, data: { sinceVersion: r.sinceVersion } });
  for (const e of impact.evidenceUpdates) await tx.evidence.update({ where: { id: e.id }, data: { stale: true, staleReason: e.staleReason } });
  await tx.version.update({ where: { agreementId_number: { agreementId, number: nextNum } }, data: { impact: json(impact) } });
  if (impact.evidenceUpdates.length || impact.requirementUpdates.length) {
    await tx.alert.create({ data: { agreementId, kind: 'stale_evidence', title: `${impact.summary}. لم يُحذف أي دليل.`, details: json(impact) } });
  }
  await appendLog(agreementId, 'system', 'cege_reevaluated', {
    summary: impact.summary, from: prevNum, to: nextNum, changedFields: impact.changedFields,
    staleEvidence: impact.evidenceUpdates.map((e) => e.id), requirements: impact.requirementUpdates.map((r) => r.id), deleted: 0,
  }, tx);
  return impact;
}

export async function objectTo(agreementId: string, partyId: string, versionNumber: number, clauseKey: string, note: string) {
  const v = await prisma.version.findUnique({ where: { agreementId_number: { agreementId, number: versionNumber } } });
  if (!v) throw new AppError(404, 'الإصدار غير موجود');
  return prisma.$transaction(async (tx) => {
    const o = await tx.objection.create({ data: { agreementId, versionNumber, partyId, clauseKey, note } });
    await appendLog(agreementId, partyId, 'objection_recorded', { version: versionNumber, clauseKey, note }, tx);
    return o;
  });
}

/** يقترح إصداراً جديداً، أو يعدّل الإصدار المعلّق (فتُلغى الموافقات التي لا تطابق البصمة الجديدة) */
export async function proposeVersion(agreementId: string, partyId: string, terms: Terms, reason: string) {
  const parsed = TermsSchema.parse(terms);
  return prisma.$transaction(async (tx) => {
    const versions = await tx.version.findMany({ where: { agreementId }, orderBy: { number: 'asc' }, include: { clauses: true } });
    const pending = versions.find((v) => v.status === 'pending');
    const hash = termsHash(parsed);
    const base = approvedVersion(versions) ?? versions[versions.length - 1];
    if (diffTerms(base.terms as Terms, parsed).fields.length === 0 && !pending) throw new AppError(400, 'لا يوجد تغيير عن الإصدار المعتمد');
    if (pending) {
      if (pending.termsHash === hash) return { number: pending.number, termsHash: hash, invalidated: 0 };
      const stale = await tx.approval.deleteMany({ where: { versionId: pending.id, termsHash: { not: hash } } });
      await tx.version.update({ where: { id: pending.id }, data: { terms: json(parsed), termsHash: hash, reason, proposedBy: partyId } });
      await appendLog(agreementId, partyId, 'version_edited', { number: pending.number, termsHash: hash, approvalsInvalidated: stale.count, reason }, tx);
      return { number: pending.number, termsHash: hash, invalidated: stale.count };
    }
    const number = versions[versions.length - 1].number + 1;
    await tx.version.create({
      data: {
        agreementId, number, terms: json(parsed), termsHash: hash, reason, proposedBy: partyId, status: 'pending',
        clauses: { create: base.clauses.map((c) => ({ key: c.key, status: c.status, quote: c.quote, messageIdx: c.messageIdx })) },
      },
    });
    const d = diffTerms(base.terms as Terms, parsed);
    await tx.alert.create({ data: { agreementId, kind: 'pending_approval', title: `الإصدار v${number} بانتظار موافقة الطرفين`, details: json({ number, changed: d.fields, reason }) } });
    await appendLog(agreementId, partyId, 'version_proposed', { number, termsHash: hash, changed: d.fields, reason }, tx);
    return { number, termsHash: hash, invalidated: 0 };
  });
}

export async function uploadEvidence(input: {
  agreementId: string; partyId: string; requirementId: string; file: { name: string; type: string; bytes: Buffer };
  clientSha256: string; clientTakenAt: Date | null; captureCode?: string | null;
  store: (key: string, data: Buffer, type: string) => Promise<string>;
}) {
  const serverHash = sha256(input.file.bytes);
  if (serverHash !== input.clientSha256.toLowerCase()) throw new AppError(422, 'البصمة المحسوبة في الخادم لا تطابق بصمة المتصفح؛ رُفض الرفع');
  const req = await prisma.requirement.findUnique({ where: { id: input.requirementId }, include: { stage: true } });
  if (!req || req.stage.agreementId !== input.agreementId) throw new AppError(404, 'المتطلب غير موجود');
  const dup = await prisma.evidence.findUnique({ where: { agreementId_sha256: { agreementId: input.agreementId, sha256: serverHash } } });
  if (dup) throw new AppError(409, 'هذا الملف مسجّل مسبقاً في هذا الاتفاق (نفس البصمة)');
  const versions = await prisma.version.findMany({ where: { agreementId: input.agreementId } });
  const active = approvedVersion(versions.sort((a, b) => a.number - b.number));
  if (!active) throw new AppError(409, 'لا يوجد إصدار معتمد من الطرفين بعد؛ اعتمدوا البنود قبل رفع الأدلة');
  let captureCode: string | null = null;
  if (input.captureCode) {
    const ch = await prisma.captureChallenge.findFirst({ where: { agreementId: input.agreementId, partyId: input.partyId, code: input.captureCode, usedAt: null, expiresAt: { gt: new Date() } } });
    if (!ch) throw new AppError(422, 'رمز الالتقاط غير صالح أو انتهت صلاحيته');
    await prisma.captureChallenge.update({ where: { id: ch.id }, data: { usedAt: new Date() } });
    captureCode = ch.code;
  }
  const ext = (input.file.name.match(/\.[a-z0-9]{1,5}$/i)?.[0] ?? '').toLowerCase();
  const storageKey = await input.store(`${input.agreementId}/${serverHash}${ext}`, input.file.bytes, input.file.type);
  return prisma.$transaction(async (tx) => {
    const ev = await tx.evidence.create({
      data: {
        agreementId: input.agreementId, requirementId: req.id, uploadedBy: input.partyId, fileName: input.file.name.slice(0, 200), mimeType: input.file.type,
        size: input.file.bytes.length, storageKey, sha256: serverHash, clientTakenAt: input.clientTakenAt, versionNumber: active.number, captureCode,
      },
    });
    await appendLog(input.agreementId, input.partyId, 'evidence_uploaded', {
      evidenceId: ev.id, requirement: req.text, stage: req.stage.name, sha256: serverHash, size: ev.size, version: active.number,
      serverAt: ev.serverAt.toISOString(), clientTakenAt: input.clientTakenAt?.toISOString() ?? null, captureCode,
    }, tx);
    return ev;
  });
}

export async function postEvent(agreementId: string, actorPartyId: string, text: string, fromPartyId: string, aiClassify?: (text: string) => Promise<EventClassification | null>) {
  const a = await prisma.agreement.findUnique({
    where: { id: agreementId },
    include: { parties: true, versions: true, stages: { include: { requirements: { include: { evidence: true } } } } },
  });
  if (!a) throw new AppError(404, 'الاتفاق غير موجود');
  const from = a.parties.find((p) => p.id === fromPartyId);
  if (!from) throw new AppError(400, 'المرسل ليس طرفاً');
  const template = a.template as 'bath' | 'general';
  const pendingChange = a.versions.some((v) => v.status === 'pending' && v.number > 1);
  let cls = classifyEvent(text, template, { pendingChange });
  let classifiedBy: 'rules' | 'ai' = 'rules';
  if (cls.type === 'General' && !cls.isBareAck && aiClassify) {
    const ai = await aiClassify(text).catch(() => null);
    if (ai && ai.type !== 'General') { cls = ai; classifiedBy = 'ai'; }
  }
  const stages = a.stages.map((s) => ({ id: s.id, key: s.key, name: s.name, covers: s.covers as string[] }));
  const reqs = a.stages.flatMap((s) => s.requirements.map((r) => ({ id: r.id, stageId: s.id, text: r.text })));
  const evidence = a.stages.flatMap((s) => s.requirements.flatMap((r) => r.evidence.map((e) => ({ requirementId: r.id, stale: e.stale }))));
  const window = cls.type === 'EvidenceWindowRisk' && cls.stageKey ? evaluateWindow(cls.stageKey, stages, reqs, evidence) : null;
  let milestone: { stage: string; missing: string[] } | null = null;
  if (cls.type === 'MilestoneUpdate' && cls.stageKey) {
    const st = a.stages.find((s) => s.key === cls.stageKey);
    if (st) milestone = { stage: st.name, missing: st.requirements.filter((r) => !r.evidence.some((e) => !e.stale)).map((r) => r.text) };
  }
  return prisma.$transaction(async (tx) => {
    const ev = await tx.event.create({ data: { agreementId, text, from: from.id, type: cls.type, details: json({ ...cls, classifiedBy, window, milestone }) } });
    let alert = null;
    if (window && !window.complete) {
      alert = await tx.alert.create({ data: { agreementId, eventId: ev.id, kind: 'evidence_window', title: window.title, details: json({ ...window, urgent: !!cls.urgent, dependency: cls.dependency }) } });
    } else if (window && window.complete) {
      await tx.alert.updateMany({ where: { agreementId, kind: 'evidence_window', resolved: false }, data: { resolved: true } });
    }
    await appendLog(agreementId, actorPartyId, 'event_received', { eventId: ev.id, from: from.id, type: cls.type, classifiedBy, text }, tx);
    if (window) await appendLog(agreementId, 'system', window.complete ? 'evidence_window_ok' : 'evidence_window_alert', { stage: window.stage.key, covered: window.covered.map((c) => c.key), missing: window.missing.map((m) => m.text), urgent: !!cls.urgent, alertId: alert?.id ?? null }, tx);
    return { event: ev, type: cls.type, classification: cls, classifiedBy, window, milestone, alert };
  });
}

export async function createChallenge(agreementId: string, partyId: string) {
  const code = String(randomInt(1000, 10000));
  const expiresAt = new Date(Date.now() + 5 * 60 * 1000);
  await prisma.captureChallenge.create({ data: { agreementId, partyId, code, expiresAt } });
  await appendLog(agreementId, partyId, 'capture_challenge_issued', { code, expiresAt: expiresAt.toISOString() });
  return { code, expiresAt };
}
