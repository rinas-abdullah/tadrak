// تحويل بيانات الاتفاق إلى شكل آمن للمتصفح (بدون رموز الدعوة للطرف الآخر، وبروابط ملفات موقّعة)
import type { getView } from './service';
import { approvedVersion } from './service';
import { signedFileUrl } from './storage';
import type { Terms } from './terms';
import type { Impact } from './cege/graph';

type Full = Awaited<ReturnType<typeof getView>>;

export type ReqStatus = 'required' | 'recorded' | 'stale';

export function toView(a: Full) {
  const active = approvedVersion(a.versions);
  const pending = a.versions.find((v) => v.status === 'pending');
  const iso = (d: Date | null | undefined) => (d ? d.toISOString() : null);
  return {
    id: a.id, title: a.title, template: a.template as 'bath' | 'general', status: a.status, isExample: a.isExample,
    createdAt: iso(a.createdAt), chatHash: a.chatHash,
    analysis: a.analysis as { source: 'rules' | 'ai'; rejected: { key: string; quote: string; messageIdx: number | null; reason: string }[]; questions: { key: string; text: string }[]; fallbackNote: string | null } | null,
    me: { id: a.me.id, role: a.me.role, name: a.me.name },
    parties: a.parties.map((p) => ({ id: p.id, role: p.role, name: p.name, phone: p.phone, joinedAt: iso(p.joinedAt), inviteToken: p.id !== a.me.id && !p.joinedAt ? p.inviteToken : undefined })),
    messages: a.messages.map((m) => ({ index: m.index, sender: m.sender, text: m.text, sentAt: iso(m.sentAt), label: m.label, reason: m.reason, source: m.source })),
    activeVersion: active?.number ?? null,
    pendingVersion: pending?.number ?? null,
    versions: a.versions.map((v) => ({
      number: v.number, createdAt: iso(v.createdAt), terms: v.terms as Terms, reason: v.reason, termsHash: v.termsHash, status: v.status, proposedBy: v.proposedBy,
      impact: (v.impact as Impact | null) ?? null,
      approvals: v.approvals.map((x) => ({ partyId: x.partyId, approvedAt: iso(x.approvedAt), termsHash: x.termsHash, valid: x.termsHash === v.termsHash })),
      clauses: v.clauses.map((c) => ({ key: c.key, status: c.status, quote: c.quote, messageIdx: c.messageIdx })),
    })),
    stages: a.stages.map((s) => ({
      id: s.id, key: s.key, name: s.name, order: s.order, covers: s.covers as string[], affectedByMaterial: s.affectedByMaterial,
      requirements: s.requirements.map((r) => {
        const fresh = r.evidence.filter((e) => !e.stale && e.versionNumber >= r.sinceVersion);
        const status: ReqStatus = fresh.length ? 'recorded' : r.evidence.length ? 'stale' : 'required';
        return {
          id: r.id, key: r.key, text: r.text, sinceVersion: r.sinceVersion, status,
          evidence: r.evidence.map((e) => ({
            id: e.id, fileName: e.fileName, mimeType: e.mimeType, size: e.size, sha256: e.sha256, clientTakenAt: iso(e.clientTakenAt), serverAt: iso(e.serverAt),
            versionNumber: e.versionNumber, stale: e.stale, staleReason: e.staleReason, captureCode: e.captureCode, uploadedBy: e.uploadedBy, url: signedFileUrl(e.id),
          })),
        };
      }),
    })),
    events: a.events.map((e) => ({ id: e.id, text: e.text, from: e.from, type: e.type, details: e.details, createdAt: iso(e.createdAt) })),
    alerts: a.alerts.map((x) => ({ id: x.id, kind: x.kind, title: x.title, details: x.details as Record<string, unknown>, resolved: x.resolved, createdAt: iso(x.createdAt) })),
    objections: a.objections.map((o) => ({ id: o.id, versionNumber: o.versionNumber, partyId: o.partyId, clauseKey: o.clauseKey, note: o.note, createdAt: iso(o.createdAt) })),
    log: a.log.map((l) => ({ seq: l.seq, at: iso(l.at), actor: l.actor, action: l.action, payload: l.payload, prevHash: l.prevHash, hash: l.hash })),
  };
}
export type AgreementView = ReturnType<typeof toView>;
