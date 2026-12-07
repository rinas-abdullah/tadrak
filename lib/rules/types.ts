export const LABELS = ['offer', 'counter_offer', 'possible_acceptance', 'conditional_acceptance', 'possible_promise', 'ambiguous', 'info'] as const;
export type Label = (typeof LABELS)[number];

export const CLAUSE_KEYS = ['price', 'materials', 'parties', 'scope', 'duration', 'spec', 'payments', 'warranty', 'acceptance', 'delay', 'changes', 'dispute'] as const;
export type ClauseKey = (typeof CLAUSE_KEYS)[number];

export const CLAUSE_STATUSES = ['clear', 'unclear', 'conflicting', 'missing', 'mentioned'] as const;
export type ClauseStatus = (typeof CLAUSE_STATUSES)[number];

export type ChatMessage = { index: number; sender: string; text: string; sentAt?: string | null };

export type Row = ChatMessage & { label: Label; reason: string; source: 'rules' | 'ai' };

export type ClauseResult = { status: ClauseStatus; quote?: string | null; messageIdx?: number | null; note?: string };

export type Rejected = { key: ClauseKey; quote: string; messageIdx: number | null; claimedStatus: ClauseStatus; reason: string };

export type Extracted = {
  prices: number[];
  days: number[];
  payments: number[];
  materialsBy: 'provider' | 'client' | null;
};

export type Analysis = {
  rows: Row[];
  clauses: Record<ClauseKey, ClauseResult>;
  questions: { key: ClauseKey; text: string }[];
  rejected: Rejected[];
  source: 'rules' | 'ai';
  fallbackNote?: string;
  extracted: Extracted;
};

export const LABEL_AR: Record<Label, string> = {
  offer: 'عرض',
  counter_offer: 'عرض مضاد',
  possible_acceptance: 'قبول محتمل',
  conditional_acceptance: 'قبول محتمل مشروط',
  possible_promise: 'وعد محتمل',
  ambiguous: 'عبارة غامضة',
  info: 'معلومة',
};

export const CLAUSE_AR: Record<ClauseKey, string> = {
  price: 'السعر', materials: 'المواد', parties: 'الأطراف', scope: 'نطاق العمل', duration: 'المدة', spec: 'مواصفة المواد',
  payments: 'الدفعات', warranty: 'الضمان', acceptance: 'معايير الاستلام', delay: 'التأخير', changes: 'التعديلات', dispute: 'تسوية الخلاف',
};

export const STATUS_AR: Record<ClauseStatus, string> = {
  clear: 'واضح', unclear: 'غير واضح', conflicting: 'متعارض', missing: 'غير مذكور', mentioned: 'مذكور',
};
