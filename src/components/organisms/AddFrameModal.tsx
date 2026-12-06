import { useEffect, useState } from 'react';
import { Controller, useFieldArray, useForm } from 'react-hook-form';
import { ImagePlus, Loader2, Plus, Trash2, X } from 'lucide-react';
import { saveBatchFrame } from '@/services/frame/frame.service';
import type { ApiErrorResponse } from '@/services/api';
import type { EventResponse } from '@/types/event.types';
import { errorAlert, successAlert } from '@/utils/alert/alert';
import type { FormFrameValue, FrameFormItem } from '@/types/frame.types';

interface Props {
  isOpen: boolean;
  event: EventResponse | null;
  onClose: () => void;
  onSuccess: () => void;
}

const emptyFrame = (): FrameFormItem => ({ nameTheme: '', overlay: null });

// Preview gambar; object URL dibersihkan otomatis saat file berganti / komponen dilepas
function OverlayPreview({ file }: { file: File | null }) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setUrl(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  if (!url) return <ImagePlus className="h-6 w-6 text-text-muted" />;
  return <img src={url} alt="Preview overlay" className="h-full w-full object-contain" />;
}

export default function AddFrameModal({ isOpen, event, onClose, onSuccess }: Props) {
  const {
    register,
    control,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormFrameValue>({
    defaultValues: { frames: [emptyFrame()] },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'frames' });

  // Reset form setiap modal dibuka
  useEffect(() => {
    if (isOpen) reset({ frames: [emptyFrame()] });
  }, [isOpen, reset]);

  if (!isOpen || !event) return null;

  const remainingSlots = Math.max(event.paket.maxFrames - event.numberOfFrames, 0);
  const canAddMore = fields.length < remainingSlots;

  const onSubmit = async (values: FormFrameValue) => {
    if (values.frames.length > remainingSlots) {
      errorAlert(`Sisa slot frame hanya ${remainingSlots}`);
      return;
    }

    try {
      await saveBatchFrame({
        eventId: event.id,
        frames: values.frames.map((f) => ({
          nameTheme: f.nameTheme.trim(),
          overlay: f.overlay as File,
        })),
      });
      onSuccess();
      onClose();
      successAlert("Berhasil menambahkan frame");
    } catch (error: unknown) {
      const err = error as ApiErrorResponse;
      errorAlert(err.response?.data?.message || 'Gagal menyimpan frame');
    }
  };

  const handleClose = () => {
    if (!isSubmitting) onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <form
        onSubmit={handleSubmit(onSubmit)}
        noValidate
        className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl"
      >
        {isSubmitting && (
            <div
            role="status"
            aria-live="polite"
            className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/85 backdrop-blur-sm"
            >
            <Loader2 className="h-10 w-10 animate-spin text-primary" />
            <p className="text-sm font-medium text-text-main">Sedang menyimpan frame...</p>
            <p className="text-xs text-text-muted">
                Mengunggah gambar, mohon jangan tutup halaman ini.
            </p>
            </div>
        )}
        {/* Header */}
        <div className="flex items-start justify-between border-b border-canvas-border px-5 py-4">
          <div>
            <h2 className="font-serif text-xl text-text-main">Tambah Frame</h2>
            <p className="text-xs text-text-muted">
              Sisa slot: {Math.max(remainingSlots - fields.length, 0)} dari {remainingSlots} (paket{' '}
              {event.paket.name}: {event.numberOfFrames}/{event.paket.maxFrames} terpakai)
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            aria-label="Tutup"
            className="rounded-full p-1 text-text-muted hover:bg-canvas-placeholder"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Daftar frame */}
        <div className="space-y-3 overflow-y-auto p-5">
          {fields.map((field, index) => {
            const nameError = errors.frames?.[index]?.nameTheme?.message;
            const overlayError = errors.frames?.[index]?.overlay?.message;

            return (
              <div
                key={field.id}
                className="flex gap-3 rounded-xl border border-canvas-border p-3"
              >
                {/* Upload overlay */}
                <div className="shrink-0">
                  <Controller
                    control={control}
                    name={`frames.${index}.overlay`}
                    rules={{
                      validate: (file) => !!file || 'Gambar overlay tidak boleh kosong',
                    }}
                    render={({ field: { value, onChange } }) => (
                      <label
                        className={`flex h-24 w-24 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-canvas-bg/60 hover:border-primary/50 ${
                          overlayError ? 'border-red-500' : 'border-canvas-border'
                        }`}
                      >
                        <OverlayPreview file={value} />
                        <input
                          type="file"
                          accept="image/png,image/webp"
                          className="hidden"
                          onChange={(e) => {
                            onChange(e.target.files?.[0] ?? null);
                            // izinkan memilih file yang sama lagi setelah diganti
                            e.target.value = '';
                          }}
                        />
                      </label>
                    )}
                  />
                </div>

                {/* Nama tema */}
                <div className="min-w-0 flex-1">
                  <label className="mb-1 block text-xs font-medium text-text-muted">
                    Nama tema #{index + 1}
                  </label>
                  <input
                    type="text"
                    placeholder="Contoh: Natal"
                    {...register(`frames.${index}.nameTheme`, {
                      validate: (v) => v.trim() !== '' || 'Nama tema tidak boleh kosong',
                    })}
                    className={`w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
                      nameError
                        ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
                        : 'border-canvas-border focus:border-primary focus:ring-primary/20'
                    }`}
                  />
                  {nameError && <p className="mt-1 text-xs text-red-600">{nameError}</p>}
                  {overlayError ? (
                    <p className="mt-1 text-xs text-red-600">{overlayError}</p>
                  ) : (
                    <p className="mt-1 text-xs text-text-muted">
                      Klik kotak untuk pilih overlay (PNG/WebP)
                    </p>
                  )}
                </div>

                {fields.length > 1 && (
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    disabled={isSubmitting}
                    aria-label="Hapus frame"
                    className="self-start rounded-full p-1.5 text-text-muted hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            );
          })}

          {canAddMore ? (
            <button
              type="button"
              onClick={() => append(emptyFrame())}
              disabled={isSubmitting}
              className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover"
            >
              <Plus className="h-4 w-4" />
              Tambah frame lain
            </button>
          ) : (
            <p className="text-xs text-text-muted">
              Batas frame paket {event.paket.name} sudah tercapai.
            </p>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end gap-2 border-t border-canvas-border px-5 py-4">
          <button
            type="button"
            onClick={handleClose}
            disabled={isSubmitting}
            className="rounded-lg border border-canvas-border px-4 py-2 text-sm font-medium text-text-main hover:bg-canvas-placeholder"
          >
            Batal
          </button>
          <button
            type="submit"
            disabled={isSubmitting || remainingSlots === 0}
            className="rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover disabled:opacity-60"
          >
            {isSubmitting ? 'Menyimpan...' : `Simpan ${fields.length} Frame`}
          </button>
        </div>
      </form>
    </div>
  );
}