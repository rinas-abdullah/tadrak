// خوارزمية نافذة الإثبات
export type WStage = { id: string; key: string; name: string; covers: string[] };
export type WReq = { id: string; stageId: string; text: string };
export type WEvidence = { requirementId: string; stale: boolean };

export type WindowResult = {
  stage: { id: string; key: string; name: string };
  covered: { key: string; name: string }[];
  missing: { requirementId: string; text: string; stageName: string; reason: 'none' | 'stale' }[];
  complete: boolean;
  title: string;
};

export function evaluateWindow(stageKey: string, stages: WStage[], reqs: WReq[], evidence: WEvidence[]): WindowResult | null {
  const stage = stages.find((s) => s.key === stageKey);
  if (!stage) return null;
  const covered = stage.covers.map((k) => stages.find((s) => s.key === k)).filter(Boolean) as WStage[];
  const missing: WindowResult['missing'] = [];
  for (const cs of covered) {
    for (const r of reqs.filter((x) => x.stageId === cs.id)) {
      const ev = evidence.filter((e) => e.requirementId === r.id);
      if (!ev.some((e) => !e.stale)) missing.push({ requirementId: r.id, text: r.text, stageName: cs.name, reason: ev.length ? 'stale' : 'none' });
    }
  }
  const coveredNames = covered.map((c) => c.name).join(' و');
  const missingNames = missing.map((m) => m.text).join(' و');
  const title = !covered.length
    ? `${stage.name}: لا توجد مرحلة سابقة تُغطّى`
    : missing.length
      ? `نافذة إثبات مهددة بالضياع: ${stage.name} سيغطي ${coveredNames}، ودليل ${missingNames} ${missing.length > 1 ? 'غير مسجلة' : 'غير مسجل'}`
      : `الأدلة مكتملة: ${stage.name} سيغطي ${coveredNames}، وأدلتها مسجلة`;
  return { stage: { id: stage.id, key: stage.key, name: stage.name }, covered: covered.map((c) => ({ key: c.key, name: c.name })), missing, complete: missing.length === 0, title };
}
