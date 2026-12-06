import type { FrameItem } from '@/types/frame.types';

const cache = new Map<string, FrameItem[]>();

export const frameCache = {
  get: (eventId: string) => cache.get(eventId),
  set: (eventId: string, frames: FrameItem[]) => cache.set(eventId, frames),
  invalidate: (eventId: string) => cache.delete(eventId),
  clear: () => cache.clear(),
};