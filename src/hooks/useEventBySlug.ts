// hooks/useEventBySlug.ts
import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { getEventBySlug } from '@/services/event.service';

export function useEventBySlug(slug?: string) {
  return useQuery({
    queryKey: ['event', slug],
    queryFn: () => getEventBySlug(slug!),
    enabled: !!slug,
    // jangan retry kalau memang 404, retry hanya untuk error jaringan
    retry: (count, error) =>
      !(isAxiosError(error) && error.response?.status === 404) && count < 2,
  });
}