import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Step4ReviewTemplate from '../components/templates/Step4ReviewTemplate';
import { useGreetingFormStore } from '../stores/useGreetingStore'; 
import { createGreeting } from '../services/greeting.service'; 
import { setStoredGreetingId } from '../utils/helper/storage';
import { errorAlertWithTitle } from '@/utils/alert/alert';
import { useEventBySlug } from '@/hooks/useEventBySlug';
import { isAxiosError } from 'axios';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { ApiErrorResponse } from '@/services/api';
import NotFoundPage from './NotFoundPage';
import type { CreateGreetingPayload } from '@/types/greeting.types';
import { isDemoSlug } from '@/utils/constant/constant-demo';
import { useDemoStore } from '@/stores/useDemoStore';

export default function Step4ReviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { slug } = useParams<{ slug: string }>();
  const {
    framedPhoto,
    recordedAudio,
    guestName,
    setGuestName,
    setStep,
  } = useGreetingFormStore();
  const [progress, setProgress] = useState(0);

  const eventQuery = useEventBySlug(slug);
  const event = eventQuery.data ?? null;

  const is404 = isAxiosError(eventQuery.error) && eventQuery.error.response?.status === 404;
  const notFound = !slug || is404 || (eventQuery.isSuccess && !event);
  const isDemo = isDemoSlug(slug);
  const saveDemoGreeting = useDemoStore((s) => s.saveGreeting);

  const mutation = useMutation({
    mutationFn: (payload: CreateGreetingPayload) => createGreeting(payload, setProgress),
    onSettled: () => setProgress(0),
    onSuccess: (response) => {
      if (response?.id && slug) {
        setStoredGreetingId(slug, response.id);
      }
      // Galeri event ini harus dimuat ulang saat tamu kembali ke sana
      queryClient.invalidateQueries({ queryKey: ['greetings', event?.id] });
      navigate(`/${slug}/booth/success`);
    },
    onError: (error: unknown) => {
      const err = error as ApiErrorResponse;
      errorAlertWithTitle(
        'Gagal mengirim ucapan',
        err.response?.data?.message || 'Terjadi kesalahan, silakan coba lagi.'
      );
    },
  });

  useEffect(() => {
    if (!framedPhoto) {
      setStep(2);
      navigate(`/${slug}/booth/step-2`, { replace: true });
    } else if (!recordedAudio) {
      setStep(3);
      navigate(`/${slug}/booth/step-3`, { replace: true });
    }
  }, [framedPhoto, recordedAudio, navigate, setStep, slug]);

  // Handler Submit Ucapan ke Backend API
  const handleSubmit = async () => {
    if (!guestName.trim()) {
      errorAlertWithTitle('Nama belum diisi!','Tolong beri tahu pengantin siapa nama Anda.')
      return;
    }
    if (!framedPhoto || !recordedAudio) return;
    if(event === null) return;

    if (isDemo) {
      saveDemoGreeting({ guestName: guestName.trim(), photo: framedPhoto, audio: recordedAudio });
      navigate(`/${slug}/booth/success`);
      return;
    }

    mutation.mutate({
      eventId: event.id,
      guestName: guestName.trim(),
      photo: framedPhoto,
      audio: recordedAudio,
    });
    
  };

  const handleBackStep = () => {
    setStep(3);
    navigate(`/${slug}/booth/step-3`);
  };

  if (notFound) return <NotFoundPage />;

  return (
    <Step4ReviewTemplate
      framedPhoto={framedPhoto}
      recordedAudio={recordedAudio}
      uploadProgress={progress}
      guestName={guestName}
      isSubmitting={mutation.isPending}
      onGuestNameChange={setGuestName}
      onSubmit={handleSubmit}
      onBackStep={handleBackStep}
    />
  );
}