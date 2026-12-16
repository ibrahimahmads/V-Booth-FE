import { useState, useRef, useEffect } from 'react';
import { useNavigate, useLocation, useParams } from 'react-router-dom';
import Konva from 'konva';
import Step2FrameTemplate from '../components/templates/Step2FrameTemplate';
import { type PhotoLayerItem } from '../components/organisms/KonvaFrameEditor';
import { useGreetingFormStore } from '../stores/useGreetingStore';
import { useEventBySlug } from '@/hooks/useEventBySlug';
import { useFramesByEvent } from '@/hooks/useFrameByEvent';
import { isAxiosError } from 'axios';
import { getErrorMessage } from '@/services/api';
import { errorAlert, errorAlertWithTitle, successAlert } from '@/utils/alert/alert';
import NotFoundPage from './NotFoundPage';
import { useMyGreetingId } from '@/hooks/useMyGreetingId';

export default function Step2FramePage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { slug } = useParams<{ slug: string }>();
  const eventQuery = useEventBySlug(slug);
  const event = eventQuery.data ?? null;
  const frameQuery = useFramesByEvent(event?.id);
  const stageRef = useRef<Konva.Stage | null>(null);

  const { rawPhotos, setFramedPhoto, setStep } = useGreetingFormStore();

  const frames = frameQuery.data ?? [];
  const loading = eventQuery.isLoading || frameQuery.isLoading;
  const [selectedFrameId, setSelectedFrameId] = useState<string | null>(null);
  const selectedFrame = frames.find((f) => f.id === selectedFrameId) ?? frames[0] ?? null;
  const is404 = isAxiosError(eventQuery.error) && eventQuery.error.response?.status === 404;
  const notFound = !slug || is404 || (eventQuery.isSuccess && !event);

  // Cek apakah user sedang dalam mode edit ucapan
  const searchParams = new URLSearchParams(location.search);
  const myGreetingId = useMyGreetingId(slug);
  const isEditMode = searchParams.get('mode') === 'edit' || !!myGreetingId;

  // State untuk mengelola foto-foto yang tempel di Canvas
  const [photoLayers, setPhotoLayers] = useState<PhotoLayerItem[]>([]);
  const [selectedPhotoId, setSelectedPhotoId] = useState<string | null>(null);

  useEffect(() => {
    if (rawPhotos.length === 0 && !isEditMode) {
      errorAlertWithTitle('Ambil Foto Terlebih Dahulu','Silakan ambil foto di Step 1 sebelum memilih bingkai.')
      setStep(1);
      navigate(`/${slug}/booth/step-1`, { replace: true });
    }
  }, [rawPhotos, isEditMode, navigate, setStep, slug]);

  useEffect(() => {
    if (eventQuery.error && !is404) {
      errorAlert(getErrorMessage(eventQuery.error, 'Gagal mengambil data acara'));
    }
  }, [eventQuery.error, is404]);

  useEffect(() => {
    if (frameQuery.error) {
      errorAlert(getErrorMessage(frameQuery.error, 'Gagal mengambil data bingkai'));
    }
  }, [frameQuery.error]);

  // Handler Tambah Foto ke Canvas (Dengan Normalisasi Orientasi)
  const handleAddPhotoToCanvas = (url: string) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.src = url;

    img.onload = () => {
      const newId = `photo-${Date.now()}-${Math.random()}`;

      const isLandscape = img.width > img.height;
      const targetWidth = 160;
      const initialScale = isLandscape 
        ? targetWidth / img.height 
        : targetWidth / img.width;

      const newLayer: PhotoLayerItem = {
        id: newId,
        url: url,
        x: 150,
        y: 220 + photoLayers.length * 30,
        scale: initialScale,
        rotation: isLandscape ? 90 : 0,
      };

      setPhotoLayers((prev) => [...prev, newLayer]);
      setSelectedPhotoId(newId);
    };
  };

  const handleUpdatePhotoLayer = (id: string, newAttrs: Partial<PhotoLayerItem>) => {
    setPhotoLayers((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...newAttrs } : item))
    );
  };

  const handleRemovePhotoLayer = (id: string) => {
    setPhotoLayers((prev) => prev.filter((item) => item.id !== id));
    if (selectedPhotoId === id) setSelectedPhotoId(null);
  };

  const handleNextStep = () => {
    if (photoLayers.length === 0) {
      errorAlertWithTitle('Bingkai Masih Kosong','Masukkan minimal 1 foto dari koleksi ke dalam bingkai.')
      return;
    }

    if (!selectedFrame) {
      errorAlertWithTitle('Pilih Bingkai','Silakan pilih desain bingkai terlebih dahulu.')
      return;
    }

    if (stageRef.current) {
      setSelectedPhotoId(null);

      setTimeout(() => {
        if (stageRef.current) {
          const dataUrl = stageRef.current.toDataURL({
            mimeType: 'image/jpeg',
            quality: 0.75,
            pixelRatio: 1.5,
          });
          fetch(dataUrl)
            .then((res) => res.blob())
            .then((blob) => {
              const framedFile = new File([blob], 'framed-greeting.jpg', {
                type: 'image/jpeg',
              });
              setFramedPhoto(framedFile);

              // JIKA DALAM MODE EDIT: Langsung balik ke Halaman Edit Hub
              if (isEditMode) {
                successAlert('Foto Berhasil Diperbarui!');
                navigate(`/${slug}/booth/edit`);
              } else {
                setStep(3);
                navigate(`/${slug}/booth/step-3`);
              }
            });
        }
      }, 50);
    }
  };

  const handleBackStep = () => {
    setStep(1);
    navigate(isEditMode ? `/${slug}/booth/step-1?mode=edit` : `/${slug}/booth/step-1`);
  };

  if (notFound) return <NotFoundPage />;

  return (
    <Step2FrameTemplate
      rawPhotos={rawPhotos}
      photoLayers={photoLayers}
      frames={frames}
      selectedFrame={selectedFrame}
      selectedPhotoId={selectedPhotoId}
      loading={loading}
      isEditMode={isEditMode}
      stageRef={stageRef}
      onSelectFrame={(frame) => setSelectedFrameId(frame.id)}
      onSelectPhotoLayer={(id) => setSelectedPhotoId(id)}
      onAddPhotoToCanvas={handleAddPhotoToCanvas}
      onUpdatePhotoLayer={handleUpdatePhotoLayer}
      onRemovePhotoLayer={handleRemovePhotoLayer}
      onNextStep={handleNextStep}
      onBackStep={handleBackStep}
    />
  );
}