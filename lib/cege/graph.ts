// CEGE: Contractual Evidence Graph Engine
// الاتفاق شبكة عقد وحواف. التعديل يعيد تقييم ما تصل إليه الحواف العكسية من البنود المتغيّرة فقط.
import { canonicalJSON } from '../hash';
import { FIELD_TO_CLAUSE, type Terms } from '../terms';

export type NodeType = 'Message' | 'Version' | 'Term' | 'Stage' | 'Requirement' | 'Evidence' | 'Approval' | 'Party';
export type EdgeType = 'requires' | 'supports' | 'supersedes' | 'covers' | 'sourcedFrom' | 'approvedBy' | 'dependsOnTerm';
export type GNode = { id: string; type: NodeType; label: string };
export type GEdge = { from: string; to: string; type: EdgeType };

export type GraphInput = {
  versions: { number: number; terms: Terms; approvals: { partyId: string }[] }[];
  clauses?: { key: string; messageIdx: number | null }[];
  stages: { id: string; key: string; name: string; covers: string[] }[];
  requirements: { id: string; stageId: string; text: string; dependsOn: string[]; sinceVersion: number }[];
  evidence: { id: string; requirementId: string; fileName: string; versionNumber: number; stale: boolean; staleReason?: string | null }[];
};

export function buildGraph(g: GraphInput) {
  const nodes: GNode[] = [];
  const edges: GEdge[] = [];
  const add = (n: GNode) => nodes.push(n);
  for (const v of g.versions) {
    add({ id: `version:${v.number}`, type: 'Version', label: `v${v.number}` });
    if (v.number > 1) edges.push({ from: `version:${v.number}`, to: `version:${v.number - 1}`, type: 'supersedes' });
    for (const a of v.approvals) edges.push({ from: `version:${v.number}`, to: `party:${a.partyId}`, type: 'approvedBy' });
  }
  const termKeys = new Set(Object.values(FIELD_TO_CLAUSE));
  for (const k of termKeys) add({ id: `term:${k}`, type: 'Term', label: k! });
  for (const c of g.clauses ?? []) if (c.messageIdx != null) edges.push({ from: `term:${c.key}`, to: `message:${c.messageIdx}`, type: 'sourcedFrom' });
  const stageByKey = new Map(g.stages.map((s) => [s.key, s]));
  for (const s of g.stages) {
    add({ id: `stage:${s.id}`, type: 'Stage', label: s.name });
    for (const c of s.covers) { const t = stageByKey.get(c); if (t) edges.push({ from: `stage:${s.id}`, to: `stage:${t.id}`, type: 'covers' }); }
  }
  for (const r of g.requirements) {
    add({ id: `req:${r.id}`, type: 'Requirement', label: r.text });
    edges.push({ from: `stage:${r.stageId}`, to: `req:${r.id}`, type: 'requires' });
    for (const t of r.dependsOn) edges.push({ from: `req:${r.id}`, to: `term:${t}`, type: 'dependsOnTerm' });
  }
  for (const e of g.evidence) {
    add({ id: `evidence:${e.id}`, type: 'Evidence', label: e.fileName });
    edges.push({ from: `evidence:${e.id}`, to: `req:${e.requirementId}`, type: 'supports' });
  }
  return { nodes, edges };
}

/** المفاتيح المتغيّرة بين بنود إصدارين (مفاتيح Term في الشبكة) */
export function diffTerms(prev: Terms, next: Terms): { fields: (keyof Terms)[]; termKeys: string[] } {
  const fields = (Object.keys(next) as (keyof Terms)[]).filter((k) => canonicalJSON(prev[k]) !== canonicalJSON(next[k]));
  const termKeys = [...new Set(fields.map((f) => FIELD_TO_CLAUSE[f]).filter(Boolean) as string[])];
  return { fields, termKeys };
}

export type Impact = {
  fromVersion: number;
  toVersion: number;
  changedFields: string[];
  changedTerms: string[];
  requirementUpdates: { id: string; text: string; sinceVersion: number }[];
  evidenceUpdates: { id: string; fileName: string; staleReason: string; fromVersion: number }[];
  affectedIds: string[];
  outOfScope: { id: string; type: 'Requirement' | 'Evidence'; label: string }[];
  affectedCount: number;
  total: number;
  summary: string;
};

/**
 * إعادة التقييم الانتقائي.
 * يبدأ من كل Term متغيّر ويمشي على الحواف العكسية (dependsOnTerm ثم supports) بـ BFS.
 * العناصر القابلة للتقييم = عقد Requirement وEvidence. لا يُحذف أي دليل.
 */
export function reevaluate(g: GraphInput, prev: Terms, next: Terms, fromVersion: number, toVersion: number): Impact {
  const { fields, termKeys } = diffTerms(prev, next);
  const { edges, nodes } = buildGraph(g);
  const reverse = new Map<string, GEdge[]>();
  for (const e of edges) {
    if (e.type !== 'dependsOnTerm' && e.type !== 'supports') continue;
    const list = reverse.get(e.to) ?? [];
    list.push(e);
    reverse.set(e.to, list);
  }
  const visited = new Set<string>();
  const queue = termKeys.map((k) => `term:${k}`);
  while (queue.length) {
    const id = queue.shift()!;
    if (visited.has(id)) continue;
    visited.add(id);
    for (const e of reverse.get(id) ?? []) if (!visited.has(e.from)) queue.push(e.from);
  }
  const reqById = new Map(g.requirements.map((r) => [r.id, r]));
  const requirementUpdates: Impact['requirementUpdates'] = [];
  const evidenceUpdates: Impact['evidenceUpdates'] = [];
  for (const id of visited) {
    if (id.startsWith('req:')) {
      const r = reqById.get(id.slice(4))!;
      requirementUpdates.push({ id: r.id, text: r.text, sinceVersion: toVersion });
    }
  }
  for (const e of g.evidence) {
    if (!visited.has(`evidence:${e.id}`)) continue;
    if (e.versionNumber < toVersion) {
      evidenceUpdates.push({ id: e.id, fileName: e.fileName, fromVersion: e.versionNumber, staleReason: `مرتبط بالإصدار v${e.versionNumber}؛ لا يكفي تلقائياً للمادة الجديدة` });
    }
  }
  const evaluable = nodes.filter((n) => n.type === 'Requirement' || n.type === 'Evidence');
  const affectedIds = evaluable.filter((n) => visited.has(n.id)).map((n) => n.id);
  const outOfScope = evaluable.filter((n) => !visited.has(n.id)).map((n) => ({ id: n.id, type: n.type as 'Requirement' | 'Evidence', label: n.label }));
  const affectedCount = affectedIds.length;
  const total = evaluable.length;
  return {
    fromVersion, toVersion, changedFields: fields, changedTerms: termKeys,
    requirementUpdates, evidenceUpdates, affectedIds, outOfScope, affectedCount, total,
    summary: `إعادة تقييم انتقائية: ${affectedCount} من ${total} عناصر`,
  };
}
