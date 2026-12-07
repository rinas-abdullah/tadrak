// مكتبة التبعيات: أي عمل يُخفي أي عمل سابق
import { nlist } from '../rules/normalize';
import type { Template } from '../templates';

export type Dependency = {
  id: string;
  label: string;
  keywords: string[];
  hides: string;
  /** المرحلة المقابلة في كل قالب */
  stage: Partial<Record<Template, string>>;
};

export const DEPENDENCIES: Dependency[] = [
  { id: 'tiling', label: 'تركيب البلاط', keywords: nlist(['بلاط', 'سيراميك', 'بورسلان']), hides: 'العزل والتمديدات تحته', stage: { bath: 'tiling', general: 'finish' } },
  { id: 'wall_closing', label: 'إغلاق الجدران', keywords: nlist(['جبس', 'لياسة', 'لياسه', 'نسكر', 'نقفل الجدار', 'قفل الجدار', 'نسكر الجدار']), hides: 'تمديدات الكهرباء', stage: { bath: 'tiling', general: 'finish' } },
  { id: 'flooring', label: 'تغطية الأرضيات', keywords: nlist(['أرضيات', 'ارضيات', 'باركيه']), hides: 'السباكة', stage: { bath: 'tiling', general: 'finish' } },
  { id: 'concrete', label: 'صب الخرسانة', keywords: nlist(['صب', 'خرسانة', 'خرسانه']), hides: 'حديد التسليح', stage: { general: 'finish' } },
];

/** كلمات ربط الرسالة بمرحلة عند الإبلاغ عن إنجاز */
export const STAGE_KEYWORDS: Record<Template, Record<string, string[]>> = {
  bath: {
    demolition: nlist(['إزالة', 'ازالة', 'تكسير', 'كسرنا', 'شلنا']),
    plumbing: nlist(['سباكة', 'تمديدات', 'مواسير', 'السباكة']),
    insulation: nlist(['عزل', 'العزل']),
    tiling: nlist(['بلاط', 'سيراميك', 'بورسلان']),
    handover: nlist(['استلام', 'تسليم']),
  },
  general: {
    prep: nlist(['تجهيز', 'جهزنا']),
    work: nlist(['تمديدات', 'تنفيذ', 'سباكة', 'كهرباء']),
    finish: nlist(['تشطيب', 'دهان', 'جبس', 'بلاط']),
    handover: nlist(['استلام', 'تسليم']),
  },
};
