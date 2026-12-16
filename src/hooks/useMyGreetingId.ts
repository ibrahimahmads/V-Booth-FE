// hooks/useMyGreetingId.ts
import { useDemoStore } from '@/stores/useDemoStore';
import { isDemoSlug } from '@/utils/constant/constant-demo';
import { getStoredGreetingId } from '@/utils/helper/storage';

export function useMyGreetingId(slug?: string): string | null {
  const demoId = useDemoStore((s) => s.myGreeting?.id ?? null); // hook selalu dipanggil
  if (!slug) return null;
  return isDemoSlug(slug) ? demoId : getStoredGreetingId(slug);
}