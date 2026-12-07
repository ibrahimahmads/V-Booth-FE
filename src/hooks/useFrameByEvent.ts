import { getAllFramesByEventId } from "@/services/frame/frame.service";
import { useQuery } from "@tanstack/react-query";

export function useFramesByEvent(eventId?: string) {
  return useQuery({
    queryKey: ['frames', eventId],
    queryFn: () => getAllFramesByEventId(eventId!),
    enabled: !!eventId, // baru jalan setelah event didapat
  });
}