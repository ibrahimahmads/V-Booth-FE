import { useQuery } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { getGreetingById } from '@/services/greeting.service';

export function useGreetingById(id?: string | null) {
  return useQuery({
    queryKey: ['greeting', id],
    queryFn: () => getGreetingById(id!),
    enabled: !!id,
    retry: (count, error) =>
      !(isAxiosError(error) && error.response?.status === 404) && count < 2,
  });
}