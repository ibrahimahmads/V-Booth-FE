import { getAllGreetingsByEventId } from "@/services/greeting.service";
import { useQuery } from "@tanstack/react-query";

export function useGreetingsByEvent(eventId?: string) {
  return useQuery({
    queryKey: ['greetings', eventId],
    queryFn: () => getAllGreetingsByEventId(eventId!),
    enabled: !!eventId, // baru jalan setelah event didapat
  });
}