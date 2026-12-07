import type { ClauseKey, ClauseStatus } from './types';

// أسئلة محايدة جاهزة للطرفين لكل بند ليس «واضح»
export const QUESTIONS: Record<ClauseKey, string> = {
  price: 'ما المبلغ الإجمالي المتفق عليه للعمل، وهل يشمل المواد؟',
  materials: 'من يوفّر المواد: مقدّم الخدمة أم العميل؟',
  parties: 'ما الاسم الكامل لكل طرف ورقم التواصل المعتمد؟',
  scope: 'ما الأعمال المشمولة بالتحديد، وما غير المشمول؟',
  duration: 'كم يوماً مدة التنفيذ، ومن أي تاريخ تبدأ؟',
  spec: 'ما نوع المادة الرئيسة أو علامتها التجارية أو مواصفتها؟',
  payments: 'كيف تُقسَّم الدفعات، ومتى تُستحق كل دفعة؟',
  warranty: 'هل يوجد ضمان على العمل؟ وما مدته وما يشمله؟',
  acceptance: 'كيف يتم الاستلام، وما الذي يُفحص قبل اعتباره مكتملاً؟',
  delay: 'ماذا يحدث إذا تأخر التنفيذ عن المدة المتفق عليها؟',
  changes: 'كيف تُعتمد أي أعمال إضافية أو تغييرات وتُسعَّر؟',
  dispute: 'إذا حصل خلاف، ما الطريقة التي تفضّلانها لحله؟',
};

const PREFIX: Partial<Record<ClauseStatus, string>> = {
  conflicting: 'وردت قيم مختلفة في المحادثة. ',
  unclear: '',
  mentioned: 'ذُكر هذا البند دون تفاصيل كافية. ',
  missing: '',
};

export function questionFor(key: ClauseKey, status: ClauseStatus): string {
  return (PREFIX[status] ?? '') + QUESTIONS[key];
}
