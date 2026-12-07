import type { ClauseKey } from './rules/types';

export type ReqTemplate = { key: string; text: string; dependsOn: ClauseKey[] };
export type StageTemplate = { key: string; name: string; req: ReqTemplate[]; affectedByMaterial?: boolean; covers?: string[] };

const r = (key: string, text: string, dependsOn: ClauseKey[] = []): ReqTemplate => ({ key, text, dependsOn });

export const TEMPLATES: Record<'bath' | 'general', StageTemplate[]> = {
  bath: [
    { key: 'demolition', name: 'الإزالة', req: [r('demolition_photos', 'صور قبل الإزالة وبعدها')] },
    { key: 'plumbing', name: 'السباكة', req: [r('plumbing_photos', 'صور التمديدات قبل التغطية')] },
    { key: 'insulation', name: 'العزل', req: [r('insulation_photos', 'صور تنفيذ العزل', ['spec']), r('leak_test', 'اختبار التسرب', ['spec'])], affectedByMaterial: true, covers: ['plumbing'] },
    { key: 'tiling', name: 'البلاط', req: [r('tiling_photos', 'صور البلاط بعد التركيب')], covers: ['insulation'] },
    { key: 'handover', name: 'الاستلام', req: [r('handover_record', 'محضر استلام موقّع من الطرفين', ['acceptance'])] },
  ],
  general: [
    { key: 'prep', name: 'التجهيز', req: [r('site_photos', 'صور الموقع قبل البدء')] },
    { key: 'work', name: 'التنفيذ', req: [r('work_photos', 'صور الأعمال قبل التغطية', ['spec'])], affectedByMaterial: true },
    { key: 'finish', name: 'التشطيب', req: [r('finish_photos', 'صور التشطيب')], covers: ['work'] },
    { key: 'handover', name: 'الاستلام', req: [r('handover_record', 'محضر استلام موقّع من الطرفين', ['acceptance'])] },
  ],
};

export type Template = keyof typeof TEMPLATES;
