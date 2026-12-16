import GalleryTemplate from '../components/templates/GalleryTemplate';
import { errorAlert } from '@/utils/alert/alert';
import { useParams } from 'react-router-dom';
import NotFoundPage from './NotFoundPage';
import { useEventBySlug } from '@/hooks/useEventBySlug';
import { useGreetingsByEvent } from '@/hooks/useGreetingByEvent';
import { isAxiosError } from 'axios';
import { useEffect } from 'react';
import { getErrorMessage } from '@/services/api';
import { useDemoStore } from '@/stores/useDemoStore';
import { isDemoSlug } from '@/utils/constant/constant-demo';

export default function GalleryPage() {
  const { slug } = useParams<{ slug: string }>();
  const eventQuery = useEventBySlug(slug);
  const event = eventQuery.data ?? null;
  const greetingsQuery = useGreetingsByEvent(event?.id);
  const demoGreeting = useDemoStore((s) => s.myGreeting);
  const serverGreetings = greetingsQuery.data ?? [];
  const greetings = isDemoSlug(slug) && demoGreeting ? [demoGreeting, ...serverGreetings] : serverGreetings;

  
  const is404 = isAxiosError(eventQuery.error) && eventQuery.error.response?.status === 404;
  const notFound = !slug || is404 || (eventQuery.isSuccess && !event);

  useEffect(() => {
    if (eventQuery.error && !is404) {
      errorAlert(getErrorMessage(eventQuery.error, 'Gagal ambil data acara'));
    }
  }, [eventQuery.error, is404]);

  useEffect(() => {
    if (greetingsQuery.error) {
      errorAlert(getErrorMessage(greetingsQuery.error, 'Gagal ambil data galeri'));
    }
  }, [greetingsQuery.error]);

  if(notFound) return <NotFoundPage/>

  return (
    <GalleryTemplate
      greetings={greetings}
      event={event}
      loading={eventQuery.isLoading || greetingsQuery.isLoading}
      onNavigateToAdd={() => {}}
    />
  );
}