import { useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import Step3AudioTemplate from '../components/templates/Step3AudioTemplate';
import { useGreetingFormStore } from '../stores/useGreetingStore';
import { getStoredGreetingId } from '../utils/helper/storage';
import { errorAlertWithTitle, successAlert } from '@/utils/alert/alert';

export default function Step3AudioPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { slug } = useParams<{ slug: string }>();
  const { setRecordedAudio, recordedAudio, setStep, framedPhoto } = useGreetingFormStore();

  // Cek apakah user sedang dalam mode edit ucapan
  const searchParams = new URLSearchParams(location.search);
  const isEditMode = searchParams.get('mode') === 'edit' || !!getStoredGreetingId(slug ?? "");

  // Guard Clause: Hanya tendang ke Step 2 JIKA BUKAN MODE EDIT
  useEffect(() => {
    if (!framedPhoto && !isEditMode) {
      errorAlertWithTitle('Selesaikan Bingkai Foto dahulu','Anda harus menyelesaikan bingkai foto di Step 2 sebelum merekam suara.')
      setStep(2);
      navigate(`/${slug}/booth/step-2`, { replace: true });
    }
  }, [framedPhoto, isEditMode, navigate, setStep,slug]);

  const handleRecordingComplete = (file: File, duration: number) => {
    setRecordedAudio(file, duration);
  };

  const handleResetRecording = () => {
    setRecordedAudio(null, 0);
  };

  const handleNextStep = () => {
    if (!recordedAudio) {
      errorAlertWithTitle('Rekam Suara Anda','Tekan tombol mikrofon untuk merekam pesan ucapan Anda.')
      return;
    }

    // JIKA DALAM MODE EDIT: Langsung balik ke Halaman Edit Hub
    if (isEditMode) {
      successAlert('Pesan Suara Diperbarui!');
      navigate(`/${slug}/booth/edit`);
    } else {
      setStep(4);
      navigate(`/${slug}/booth/step-4`);
    }
  };

  const handleBackStep = () => {
    if (isEditMode) {
      navigate(`/${slug}/booth/edit`);
    } else {
      setStep(2);
      navigate(`/${slug}/booth/step-2`);
    }
  };

  return (
    <Step3AudioTemplate
      hasRecording={!!recordedAudio}
      onRecordingComplete={handleRecordingComplete}
      onResetRecording={handleResetRecording}
      onNextStep={handleNextStep}
      onBackStep={handleBackStep}
    />
  );
}