// stores/useDemoStore.ts
import { create } from 'zustand';
import type { GreetingResponse } from '@/types/greeting.types';

interface DemoState {
  myGreeting: GreetingResponse | null;
  saveGreeting: (input: { guestName: string; photo: Blob; audio: Blob }) => void;
  updateGreeting: (input: { guestName: string; photo?: Blob; audio?: Blob }) => void;
  clear: () => void;
}

const revokeIfBlob = (url?: string) => {
  if (url?.startsWith('blob:')) URL.revokeObjectURL(url);
};

// stores/useDemoStore.ts (di atas store)
const formatTgl = (d: Date) =>
  d.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });

const formatJam = (d: Date) =>
  d.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit', hour12: false })
    .replace('.', ':'); // locale id-ID memakai titik ("22.15"), samakan jadi titik dua

export const useDemoStore = create<DemoState>((set, get) => ({
  myGreeting: null,

  saveGreeting: ({ guestName, photo, audio }) => {
    get().clear(); // bebaskan URL lama kalau ada
    const now = new Date();
    set({
      myGreeting: {
        id: `demo-${crypto.randomUUID()}`,
        guestName,
        photoUrl: URL.createObjectURL(photo),
        audioUrl: URL.createObjectURL(audio),
        tgl: formatTgl(now),
        jam: formatJam(now),
      } as GreetingResponse,
    });
  },

  updateGreeting: ({ guestName, photo, audio }) => {
    const current = get().myGreeting;
    if (!current) return;
    if (photo) revokeIfBlob(current.photoUrl);
    if (audio) revokeIfBlob(current.audioUrl);
    set({
      myGreeting: {
        ...current,
        guestName,
        photoUrl: photo ? URL.createObjectURL(photo) : current.photoUrl,
        audioUrl: audio ? URL.createObjectURL(audio) : current.audioUrl,
      },
    });
  },

  clear: () => {
    const current = get().myGreeting;
    revokeIfBlob(current?.photoUrl);
    revokeIfBlob(current?.audioUrl);
    set({ myGreeting: null });
  },
}));