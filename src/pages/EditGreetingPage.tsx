import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Pencil, ArrowLeft, Save, Loader2, Sparkles } from 'lucide-react';
import Header from '../components/molecules/Header';
import AudioPreviewCard from '../components/organisms/AudioPreviewCard';
import Button from '../components/atoms/Button';
import BottomNav from '../components/molecules/BottomNav';
import { useGreetingFormStore } from '../stores/useGreetingStore';
import { removeStoredGreetingId } from '../utils/helper/storage';
import { updateGreeting } from '../services/greeting.service';
import type { ApiErrorResponse } from '@/services/api';
import { errorAlertWithTitle } from '@/utils/alert/alert';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useGreetingById } from '@/hooks/useGreetingById';
import { isAxiosError } from 'axios';
import { isDemoSlug } from '@/utils/constant/constant-demo';
import { useMyGreetingId } from '@/hooks/useMyGreetingId';
import { useDemoStore } from '@/stores/useDemoStore';

export default function EditGreetingPage() {
  const navigate = useNavigate();
  const { slug } = useParams<{ slug: string }>();
  const queryClient = useQueryClient();
  const isDemo = isDemoSlug(slug);
  const greetingId = useMyGreetingId(slug);
  const demoGreeting = useDemoStore((s) => s.myGreeting);
  const updateDemoGreeting = useDemoStore((s) => s.updateGreeting);

  // State Store Form (Foto & Audio Baru jika user mengedit)
  const {
    framedPhoto,
    recordedAudio,
    audioDuration,
    setStep,
    resetForm,
  } = useGreetingFormStore();

  const greetingQuery = useGreetingById(isDemo ? null : greetingId);
  const initialData = isDemo ? demoGreeting : greetingQuery.data ?? null;

  // State Form Edit Lokal
  const [guestNameInput, setGuestNameInput] = useState<string | null>(null);
  const guestName = guestNameInput ?? initialData?.guestName ?? '';

  const [newPhotoUrl, setNewPhotoUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!framedPhoto) {
      setNewPhotoUrl(null);
      return;
    }
    const url = URL.createObjectURL(framedPhoto);
    setNewPhotoUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [framedPhoto]);
  
  // Deteksi Apakah Ada Perubahan (Is Dirty Check)
  const isNameChanged = initialData ? guestName.trim() !== initialData.guestName : false;
  const hasChanges = isNameChanged || framedPhoto !== null || recordedAudio !== null;
  const is404 = isAxiosError(greetingQuery.error) && greetingQuery.error.response?.status === 404;

  useEffect(() => {
    if (!greetingQuery.error || !slug) return;

    if (is404) {
      // Ucapan sudah dihapus: bersihkan penanda lalu kembali ke awal
      removeStoredGreetingId(slug);
      errorAlertWithTitle('Ucapan tidak ditemukan', 'Ucapan Anda sudah tidak tersedia.');
      navigate(`/${slug}/booth/step-1`, { replace: true });
    } else {
      const err = greetingQuery.error as ApiErrorResponse;
      errorAlertWithTitle(
        'Gagal memuat ucapan',
        err.response?.data?.message || 'Terjadi kesalahan, silakan coba lagi.'
      );
    }
  }, [greetingQuery.error, is404, slug, navigate]);

  // ---------- Mutation update ----------
  const mutation = useMutation({
    mutationFn: (payload: Parameters<typeof updateGreeting>[1]) =>
      updateGreeting(greetingId!, payload),
    onSuccess: () => {
      resetForm();
      // Galeri dan detail ucapan ini harus dimuat ulang
      queryClient.invalidateQueries({ queryKey: ['greetings'] });
      queryClient.invalidateQueries({ queryKey: ['greeting', greetingId] });
      navigate(`/${slug}/booth/success`);
    },
    onError: (error: unknown) => {
      const err = error as ApiErrorResponse;
      errorAlertWithTitle(
        'Gagal Menyimpan Perubahan',
        err.response?.data?.message || 'Terjadi masalah pada koneksi server. Silakan coba lagi.'
      );
    },
  });

  // Handler Ke Step 1 untuk Edit Foto
  const handleEditPhoto = () => {
    setStep(1);
    navigate(`/${slug}/booth/step-1?mode=edit`);
  };

  // Handler Ke Step 3 untuk Edit Audio
  const handleEditAudio = () => {
    setStep(3);
    navigate(`/${slug}/booth/step-3?mode=edit`);
  };

  const handleCancel = () => {
    resetForm();
    navigate(`/${slug}`);
  };

  // Handler Submit Update Data ke API Spring Boot
  const handleSaveUpdate = async () => {
    if (!guestName.trim()) {
      errorAlertWithTitle('Nama Tidak Boleh Kosong','Silakan isi nama Anda terlebih dahulu sebelum menyimpan.')
      return;
    }
    if (!hasChanges) {
      errorAlertWithTitle('Tidak Ada Perubahan','Anda belum mengubah nama, foto, maupun suara.')
      return;
    }
    if (!greetingId) return;
    if (isDemo) {
      updateDemoGreeting({
        guestName: guestName.trim(),
        photo: framedPhoto || undefined,
        audio: recordedAudio || undefined,
      });
      resetForm();
      navigate(`/${slug}/booth/success`);
      return;
    }

    mutation.mutate({
      guestName: guestName.trim(),
      photo: framedPhoto || undefined,
      audio: recordedAudio || undefined,
    });
  };

  useEffect(() => {
    if (!greetingId) {
      navigate(`/${slug}/booth/step-1`, { replace: true });
    }
  }, [greetingId, navigate, slug]);

  if (greetingQuery.isLoading||!initialData) {
    return (
      <div className="min-h-screen bg-[#f7f9fb] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  return (
    <div className="relative min-h-screen bg-[#f7f9fb] flex flex-col justify-between pb-24">
      <Header />

      <main className="max-w-md w-full mx-auto px-4 py-4 space-y-5 flex-1">
        <div className="flex items-center justify-between">
          <button
            onClick={handleCancel}
            className="flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-slate-900"
          >
            <ArrowLeft className="w-4 h-4" /> Batal
          </button>
          <h2 className="text-base font-bold text-[#111827]">Edit Ucapan Anda</h2>
        </div>

        {/* 1. PREVIEW FOTO (DENGAN TOMBOL EDIT PEN) */}
        <div className="relative w-full aspect-9/16 max-h-380px bg-slate-950 rounded-3xl overflow-hidden shadow-lg border-2 border-white">
          <img
            src={newPhotoUrl ?? initialData?.photoUrl}
            alt="Preview Foto"
            className="w-full h-full object-contain"
          />

          {/* Tombol Icon Pen Edit Foto */}
          <button
            type="button"
            onClick={handleEditPhoto}
            className="absolute top-3 right-3 w-10 h-10 rounded-full bg-black/60 hover:bg-black/80 backdrop-blur-md text-white flex items-center justify-center transition-all shadow-md active:scale-90 cursor-pointer z-10"
            title="Ubah Foto"
          >
            <Pencil className="w-4 h-4 text-white" />
          </button>
        </div>

        {/* 2. PREVIEW AUDIO (DENGAN TOMBOL EDIT PEN) */}
        <div className="space-y-1.5">
          <div className="flex justify-between items-center px-1">
            <label className="text-xs font-bold text-slate-500 uppercase">
              Pesan Suara
            </label>
            <button
              type="button"
              onClick={handleEditAudio}
              className="text-xs font-semibold text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <Pencil className="w-3 h-3" /> Ubah Suara
            </button>
          </div>

          <AudioPreviewCard
            audioSource={recordedAudio? recordedAudio: initialData?.audioUrl || null}
            initialDuration={recordedAudio ? audioDuration : 0}
          />
        </div>

        {/* 3. INPUT NAMA TAMU */}
        <div className="space-y-1.5">
          <label className="text-xs font-bold text-slate-500 uppercase px-1">
            Nama Tamu
          </label>
          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestNameInput(e.target.value)}
            placeholder="Masukkan nama Anda"
            className="w-full px-4 py-3 bg-white border border-slate-200 rounded-2xl text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
          />
        </div>

        {/* 4. TOMBOL SIMPAN PERUBAHAN */}
        <Button
          variant="primary"
          fullWidth
          icon={<Save className="w-5 h-5" />}
          onClick={handleSaveUpdate}
          disabled={!hasChanges || mutation.isPending || !guestName.trim()}
          className={`rounded-sm px-5 py-3.5 ${!hasChanges ? 'opacity-50 cursor-not-allowed' : ''}`}
        >
          Simpan Perubahan
        </Button>
      </main>

      {/* 
        5. OVERLAY LOADING FULLSCREEN (PERSIS SEPERTI STEP 4)
        Akan muncul saat isSubmitting === true
      */}
      {mutation.isPending && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center animate-in fade-in">
          <div className="bg-white p-6 rounded-3xl shadow-2xl flex flex-col items-center gap-4 max-w-xs w-full">
            <div className="relative flex items-center justify-center">
              <div className="w-16 h-16 rounded-full border-4 border-primary/20 border-t-primary animate-spin" />
              <Sparkles className="w-6 h-6 text-primary absolute" />
            </div>
            
            <div className="space-y-1">
              <h3 className="font-bold text-slate-900 text-base">
                Memperbarui Ucapan...
              </h3>
              <p className="text-xs text-slate-500">
                Mohon tunggu sebentar, perubahan Anda sedang disimpan.
              </p>
            </div>
          </div>
        </div>
      )}

      <BottomNav />
    </div>
  );
}