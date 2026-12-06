import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2, Plus, Save, Trash2, X } from 'lucide-react';
import ConfirmDialog from '@/components/organisms/ConfirmDialog';
import {
  addFrame,
  deleteFrame,
  getAllFramesByEventId,
  updateFrame,
} from '@/services/frame/frame.service';
import type { ApiErrorResponse } from '@/services/api';
import type { EventResponse } from '@/types/event.types';
import type { FrameItem } from '@/types/frame.types';
import { errorAlert, successAlert } from '@/utils/alert/alert';
import { frameCache } from '@/services/frame/frame.cache';

interface Edit {
  nameTheme: string;
  overlay: File | null;
}

interface Draft {
  key: string;
  nameTheme: string;
  overlay: File | null;
}

interface Props {
  isOpen: boolean;
  event: EventResponse | null;
  // hasChanges = true kalau ada tambah/update/hapus selama modal terbuka
  onClose: (hasChanges: boolean) => void;
}

const newDraft = (): Draft => ({ key: crypto.randomUUID(), nameTheme: '', overlay: null });

/* ---------- Komponen kecil ---------- */

function OverlayImage({ file, url }: { file: File | null; url?: string }) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setPreview(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);

  const src = preview ?? url;
  if (!src) return <ImagePlus className="h-6 w-6 text-text-muted" />;
  return <img src={src} alt="Preview overlay" className="h-full w-full object-contain" />;
}

function OverlayPicker({
  file,
  url,
  hasError,
  onChange,
}: {
  file: File | null;
  url?: string;
  hasError?: boolean;
  onChange: (file: File) => void;
}) {
  return (
    <label
      className={`flex h-24 w-24 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-lg border border-dashed bg-canvas-bg/60 hover:border-primary/50 ${
        hasError ? 'border-red-500' : 'border-canvas-border'
      }`}
    >
      <OverlayImage file={file} url={url} />
      <input
        type="file"
        accept="image/png,image/webp"
        className="hidden"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) onChange(picked);
          // izinkan memilih file yang sama lagi
          e.target.value = '';
        }}
      />
    </label>
  );
}

const inputClass = (hasError: boolean) =>
  `w-full rounded-lg border px-3 py-2 text-sm focus:outline-none focus:ring-2 ${
    hasError
      ? 'border-red-500 focus:border-red-500 focus:ring-red-200'
      : 'border-canvas-border focus:border-primary focus:ring-primary/20'
  }`;

/* ---------- Modal utama ---------- */

export default function EditFrameModal({ isOpen, event, onClose }: Props) {
  const [frames, setFrames] = useState<FrameItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyMessage, setBusyMessage] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, Edit>>({});
  const [drafts, setDrafts] = useState<Draft[]>([]);
  const [deleteTarget, setDeleteTarget] = useState<FrameItem | null>(null);
  const [confirmClose, setConfirmClose] = useState(false);

  const changedRef = useRef(false);
  const eventIdRef = useRef<string | null>(null);
  const shouldFocusRef = useRef(false);
  const lastDraftRef = useRef<HTMLDivElement | null>(null);
  const requestCloseRef = useRef<() => void>(() => {});

  const eventId = event?.id ?? null;

  // Ambil data frame (pakai cache per event kalau ada)
  useEffect(() => {
    if (!isOpen || !eventId) return;

    eventIdRef.current = eventId;
    changedRef.current = false;
    setEdits({});
    setDrafts([]);
    setDeleteTarget(null);
    setConfirmClose(false);
    setLoadError(false);

    const cached = frameCache.get(eventId);
    if (cached) {
      setFrames(cached);
      setLoading(false);
      return;
    }

    // mencegah respons lama menimpa respons baru (race condition)
    let ignore = false;
    setFrames([]);
    setLoading(true);

    getAllFramesByEventId(eventId)
      .then((res) => {
        if (ignore) return;
        frameCache.set(eventId, res);
        setFrames(res);
      })
      .catch((error: unknown) => {
        if (ignore) return;
        const err = error as ApiErrorResponse;
        errorAlert(err.response?.data?.message || 'Gagal memuat frame');
        setLoadError(true);
      })
      .finally(() => {
        if (!ignore) setLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [isOpen, eventId, reloadKey]);

  // Scroll + fokus ke card draft yang baru ditambahkan
  useEffect(() => {
    if (!shouldFocusRef.current) return;
    shouldFocusRef.current = false;
    lastDraftRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    lastDraftRef.current?.querySelector<HTMLInputElement>('input[type="text"]')?.focus();
  }, [drafts.length]);

  // Tombol Esc = sama seperti klik X
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') requestCloseRef.current();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen]);

  /* ---------- Turunan state ---------- */

  const getEdit = (frame: FrameItem): Edit =>
    edits[frame.id] ?? { nameTheme: frame.nameTheme, overlay: null };

  const isDirty = (frame: FrameItem): boolean => {
    const e = edits[frame.id];
    if (!e) return false;
    return e.nameTheme.trim() !== frame.nameTheme || e.overlay !== null;
  };

  const hasUnsaved =
    drafts.some((d) => d.nameTheme.trim() !== '' || d.overlay !== null) ||
    frames.some(isDirty);

  const requestClose = () => {
    if (busyMessage || deleteTarget || confirmClose) return;
    if (hasUnsaved) {
      setConfirmClose(true);
      return;
    }
    onClose(changedRef.current);
  };
  requestCloseRef.current = requestClose;

  if (!isOpen || !event) return null;

  const maxFrames = event.paket.maxFrames;
  const canAddDraft = !loading && !loadError && frames.length + drafts.length < maxFrames;
  const busy = busyMessage !== null;

  /* ---------- Aksi ---------- */

  const setEdit = (frame: FrameItem, patch: Partial<Edit>) =>
    setEdits((prev) => ({
      ...prev,
      [frame.id]: { ...(prev[frame.id] ?? { nameTheme: frame.nameTheme, overlay: null }), ...patch },
    }));

  const removeEdit = (id: string) =>
    setEdits((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });

  const updateDraft = (key: string, patch: Partial<Draft>) =>
    setDrafts((prev) => prev.map((d) => (d.key === key ? { ...d, ...patch } : d)));

  const addDraft = () => {
    shouldFocusRef.current = true;
    setDrafts((prev) => [...prev, newDraft()]);
  };

  const refetch = async (id: string) => {
    frameCache.invalidate(id);
    try {
      const fresh = await getAllFramesByEventId(id);
      frameCache.set(id, fresh);
      if (eventIdRef.current === id) setFrames(fresh);
    } catch {
      errorAlert('Gagal memuat ulang daftar frame. Tutup lalu buka kembali modal ini.');
    }
  };

  // Jalankan aksi: tampilkan overlay -> aksi -> refetch -> toast
  const runAction = async (
    loadingMessage: string,
    task: () => Promise<void>,
    successMessage: string,
    failMessage: string,
  ): Promise<void> => {
    setBusyMessage(loadingMessage);
    try {
      await task();
    } catch (error: unknown) {
      const err = error as ApiErrorResponse;
      errorAlert(err.response?.data?.message || failMessage);
      // request bisa saja sudah tersimpan di server (mis. timeout), jadi sinkronkan ulang
      changedRef.current = true;
      await refetch(eventId as string);
      setBusyMessage(null);
      return;
    }
    changedRef.current = true;
    await refetch(eventId as string);
    setBusyMessage(null);
    successAlert(successMessage);
  };

  const handleUpdate = (frame: FrameItem) => {
    const edit = getEdit(frame);
    void runAction(
      'Sedang memperbarui frame...',
      async () => {
        await updateFrame(frame.id, {
          nameTheme: edit.nameTheme.trim(),
          overlay: edit.overlay,
        });
        removeEdit(frame.id);
      },
      'Frame berhasil diperbarui',
      'Gagal memperbarui frame',
    );
  };

  const handleSaveDraft = (draft: Draft) => {
    if (!draft.overlay) return;
    const overlay = draft.overlay;
    void runAction(
      'Sedang menyimpan frame...',
      async () => {
        await addFrame({
          eventId: event.id,
          nameTheme: draft.nameTheme.trim(),
          overlay,
        });
        setDrafts((prev) => prev.filter((d) => d.key !== draft.key));
      },
      'Frame berhasil ditambahkan',
      'Gagal menyimpan frame',
    );
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    await runAction(
      'Sedang menghapus frame...',
      async () => {
        await deleteFrame(target.id);
        removeEdit(target.id);
      },
      'Frame berhasil dihapus',
      'Gagal menghapus frame',
    );
    setDeleteTarget(null);
  };

  /* ---------- Render ---------- */

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Edit Frame"
          className="relative flex max-h-[90vh] w-full max-w-2xl flex-col rounded-2xl bg-white shadow-xl"
        >
          {/* Overlay proses: menutup seluruh modal termasuk tombol X */}
          {busy && (
            <div
              role="status"
              aria-live="polite"
              className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 rounded-2xl bg-white/85 backdrop-blur-sm"
            >
              <Loader2 className="h-10 w-10 animate-spin text-primary" />
              <p className="text-sm font-medium text-text-main">{busyMessage}</p>
              <p className="text-xs text-text-muted">Mohon jangan tutup halaman ini.</p>
            </div>
          )}

          {/* Header */}
          <div className="flex items-start justify-between border-b border-canvas-border px-5 py-4">
            <div>
              <h2 className="font-serif text-xl text-text-main">Edit Frame</h2>
              <p className="text-xs text-text-muted">
                {event.eventName} · Paket {event.paket.name}: {frames.length}/{maxFrames} frame
                terpakai
              </p>
            </div>
            <button
              type="button"
              onClick={requestClose}
              disabled={busy}
              aria-label="Tutup"
              className="rounded-full p-1 text-text-muted hover:bg-canvas-placeholder"
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          {/* Isi */}
          <div className="space-y-3 overflow-y-auto p-5">
            {/* Skeleton saat fetch awal */}
            {loading &&
              Array.from({ length: 2 }).map((_, i) => (
                <div
                  key={i}
                  className="flex animate-pulse gap-3 rounded-xl border border-canvas-border p-3"
                >
                  <div className="h-24 w-24 rounded-lg bg-canvas-placeholder" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-24 rounded bg-canvas-placeholder" />
                    <div className="h-9 w-full rounded bg-canvas-placeholder" />
                  </div>
                </div>
              ))}

            {loadError && !loading && (
              <div className="py-8 text-center text-sm text-text-muted">
                <p>Gagal memuat frame.</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((k) => k + 1)}
                  className="mt-2 font-medium text-primary hover:text-primary-hover"
                >
                  Coba lagi
                </button>
              </div>
            )}

            {!loading && !loadError && frames.length === 0 && drafts.length === 0 && (
              <div className="py-8 text-center text-sm text-text-muted">
                <ImagePlus className="mx-auto mb-2 h-10 w-10 opacity-40" />
                Belum ada frame. Klik &quot;Tambah frame lain&quot; untuk menambahkan.
              </div>
            )}

            {/* Frame yang sudah tersimpan */}
            {!loading &&
              frames.map((frame, index) => {
                const edit = getEdit(frame);
                const dirty = isDirty(frame);
                const nameEmpty = edit.nameTheme.trim() === '';

                return (
                  <div
                    key={frame.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      dirty ? 'border-amber-300 bg-amber-50/40' : 'border-canvas-border'
                    }`}
                  >
                    <div className="flex gap-3">
                      <OverlayPicker
                        file={edit.overlay}
                        url={frame.overlayUrl}
                        onChange={(file) => setEdit(frame, { overlay: file })}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <label className="text-xs font-medium text-text-muted">
                            Nama tema #{index + 1}
                          </label>
                          {dirty && (
                            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[10px] font-medium text-amber-700">
                              Belum disimpan
                            </span>
                          )}
                        </div>
                        <input
                          type="text"
                          value={edit.nameTheme}
                          onChange={(e) => setEdit(frame, { nameTheme: e.target.value })}
                          className={inputClass(nameEmpty)}
                        />
                        {nameEmpty ? (
                          <p className="mt-1 text-xs text-red-600">Nama tema tidak boleh kosong</p>
                        ) : edit.overlay ? (
                          <p className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                            <span className="truncate">Gambar baru: {edit.overlay.name}</span>
                            <button
                              type="button"
                              onClick={() => setEdit(frame, { overlay: null })}
                              className="shrink-0 font-medium text-primary hover:text-primary-hover"
                            >
                              Batalkan
                            </button>
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-text-muted">
                            Klik kotak untuk mengganti overlay (PNG/WebP)
                          </p>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => setDeleteTarget(frame)}
                        aria-label="Hapus frame"
                        className="self-start rounded-full p-1.5 text-text-muted hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {dirty && !nameEmpty && (
                      <div className="mt-3 flex justify-end border-t border-canvas-border pt-3">
                        <button
                          type="button"
                          onClick={() => handleUpdate(frame)}
                          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
                        >
                          <Save className="h-4 w-4" />
                          Update
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

            {/* Draft frame baru */}
            {!loading &&
              drafts.map((draft, index) => {
                const ready = draft.nameTheme.trim() !== '' && draft.overlay !== null;
                return (
                  <div
                    key={draft.key}
                    ref={index === drafts.length - 1 ? lastDraftRef : undefined}
                    className="rounded-xl border border-dashed border-primary/60 bg-primary/5 p-3"
                  >
                    <div className="flex gap-3">
                      <OverlayPicker
                        file={draft.overlay}
                        onChange={(file) => updateDraft(draft.key, { overlay: file })}
                      />

                      <div className="min-w-0 flex-1">
                        <div className="mb-1 flex items-center gap-2">
                          <label className="text-xs font-medium text-text-muted">
                            Nama tema (frame baru)
                          </label>
                          <span className="rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-medium text-primary">
                            Baru
                          </span>
                        </div>
                        <input
                          type="text"
                          value={draft.nameTheme}
                          onChange={(e) => updateDraft(draft.key, { nameTheme: e.target.value })}
                          placeholder="Contoh: Natal"
                          className={inputClass(false)}
                        />
                        <p className="mt-1 truncate text-xs text-text-muted">
                          {draft.overlay
                            ? draft.overlay.name
                            : 'Klik kotak untuk pilih overlay (PNG/WebP)'}
                        </p>
                      </div>

                      <button
                        type="button"
                        onClick={() => setDrafts((prev) => prev.filter((d) => d.key !== draft.key))}
                        aria-label="Buang frame baru"
                        className="self-start rounded-full p-1.5 text-text-muted hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {ready && (
                      <div className="mt-3 flex justify-end border-t border-primary/20 pt-3">
                        <button
                          type="button"
                          onClick={() => handleSaveDraft(draft)}
                          className="flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary-hover"
                        >
                          <Save className="h-4 w-4" />
                          Simpan
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}

            {!loading && !loadError &&
              (canAddDraft ? (
                <button
                  type="button"
                  onClick={addDraft}
                  className="flex items-center gap-2 text-sm font-medium text-primary hover:text-primary-hover"
                >
                  <Plus className="h-4 w-4" />
                  Tambah frame lain
                </button>
              ) : (
                <p className="text-xs text-text-muted">
                  Batas frame paket {event.paket.name} sudah tercapai.
                </p>
              ))}
          </div>
        </div>
      </div>

      {/* Konfirmasi hapus frame */}
      <ConfirmDialog
        open={deleteTarget !== null}
        onOpenChange={(open) => {
          if (!open && !busy) setDeleteTarget(null);
        }}
        title="Hapus frame ini?"
        description={
          <>
            Frame <strong>{deleteTarget?.nameTheme}</strong> beserta gambar overlay-nya akan dihapus
            permanen dan tidak bisa dikembalikan.
          </>
        }
        actionText="Hapus"
        variant="danger"
        isLoading={busy}
        onAction={handleConfirmDelete}
      />

      {/* Konfirmasi keluar saat ada perubahan belum disimpan */}
      <ConfirmDialog
        open={confirmClose}
        onOpenChange={setConfirmClose}
        title="Keluar tanpa menyimpan?"
        description="Ada perubahan atau frame baru yang belum disimpan. Jika keluar, semuanya akan hilang."
        cancelText="Lanjut mengedit"
        actionText="Keluar"
        variant="danger"
        onAction={() => {
          setConfirmClose(false);
          onClose(changedRef.current);
        }}
      />
    </>
  );
}