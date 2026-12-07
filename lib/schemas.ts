import { z } from 'zod';
export const MessageIn = z.object({ index: z.number().int().min(0), sender: z.string().max(80), text: z.string().min(1).max(4000), sentAt: z.string().nullable().optional() });
export const MessagesIn = z.array(MessageIn).min(1).max(500);
