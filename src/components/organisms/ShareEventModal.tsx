import { useEffect, useRef, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import { Copy, Download, RotateCcw, X } from 'lucide-react';
import type { EventResponse } from '@/types/event.types';
import { errorAlert, successAlert } from '@/utils/alert/alert';
import { PUBLIC_BASE_URL } from '@/utils/constant/constant.url';

// Ukuran kanvas hasil unduhan (rasio 18:25, tajam untuk dicetak)
const W = 1080;
const H = 1500;
const MAX_TEXT = 140;

interface Template {
  id: string;
  label: string;
  bg: string;
  fg: string;
  accent: string;
  defaultText: (eventName: string) => string;
}

const TEMPLATES: Template[] = [
  {
    id: 'default',
    label: 'Default',
    bg: '#FFFFFF',
    fg: '#1F2937',
    accent: '#4F46E5',
    defaultText: () => '',
  },
  {
    id: 'klasik',
    label: 'Klasik',
    bg: '#FFFFFF',
    fg: '#1F2937',
    accent: '#4F46E5',
    defaultText: () => 'Scan QR ini untuk berfoto dan tinggalkan ucapan untuk kami',
  },
  {
    id: 'elegan',
    label: 'Elegan',
    bg: '#4A0E1F',
    fg: '#FBEFE3',
    accent: '#D9A66C',
    defaultText: (name) => `Abadikan momen bersama kami di ${name}. Scan untuk mulai berfoto`,
  },
  {
    id: 'pastel',
    label: 'Pastel',
    bg: '#FDF2F4',
    fg: '#5B2A3A',
    accent: '#E58CA5',
    defaultText: () => 'Scan, berfoto, dan kirim doa terbaikmu untuk kami',
  },
];

function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const lines: string[] = [];
  text.split('\n').forEach((paragraph) => {
    const words = paragraph.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      return;
    }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width > maxWidth) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    lines.push(line);
  });
  return lines;
}

function drawLines(
  ctx: CanvasRenderingContext2D,
  lines: string[],
  startY: number,
  lineHeight: number,
): number {
  let y = startY;
  lines.forEach((line) => {
    ctx.fillText(line, W / 2, y);
    y += lineHeight;
  });
  return y;
}

interface Props {
  isOpen: boolean;
  event: EventResponse | null;
  onClose: () => void;
}

export default function ShareEventModal({ isOpen, event, onClose }: Props) {
  const [templateId, setTemplateId] = useState<string>(TEMPLATES[0].id);
  const [customText, setCustomText] = useState<string | null>(null); // null = pakai teks bawaan template
  const previewRef = useRef<HTMLCanvasElement>(null);
  const qrWrapperRef = useRef<HTMLDivElement>(null);

  const template = TEMPLATES.find((t) => t.id === templateId) ?? TEMPLATES[0];
  const url = event?.slug ? `${PUBLIC_BASE_URL}/${event.slug}` : '';
  const text = customText ?? template.defaultText(event?.eventName ?? '');

  // Reset setiap modal dibuka
  useEffect(() => {
    if (isOpen) {
      setTemplateId(TEMPLATES[0].id);
      setCustomText(null);
    }
  }, [isOpen, event?.id]);

  // Esc menutup modal
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  // Gambar ulang kanvas setiap template / teks berubah
  useEffect(() => {
    if (!isOpen || !event || !url) return;
    const canvas = previewRef.current;
    const qrCanvas = qrWrapperRef.current?.querySelector('canvas');
    const ctx = canvas?.getContext('2d');
    if (!canvas || !qrCanvas || !ctx) return;

    canvas.width = W;
    canvas.height = H;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    // Latar + bingkai
    ctx.fillStyle = template.bg;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = template.accent;
    ctx.lineWidth = 6;
    ctx.strokeRect(40, 40, W - 80, H - 80);

    // Nama event
    ctx.fillStyle = template.fg;
    ctx.font = 'bold 64px Georgia, serif';
    const titleLines = wrapText(ctx, templateId != "default"? event.eventName:"", W - 220).slice(0, 2);
    let y = drawLines(ctx, titleLines, 190, 78);
    const z = drawLines(ctx, titleLines, 190, 78);

    // Garis aksen
    ctx.fillStyle = template.accent;
    ctx.fillRect(W / 2 - 60, y - 10, 120, 6);
    ctx.fillStyle = template.accent;
    ctx.fillRect(W / 2 - 60, z+740 , 120, 6);
    y += 20;

    // Kotak putih + QR
    const box = 700;
    const pad = 30;
    const boxX = (W - box) / 2;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.roundRect(boxX, y, box, box, 28);
    ctx.fill();
    ctx.drawImage(qrCanvas, boxX + pad, y + pad, box - pad * 2, box - pad * 2);
    y += box + 90;

    // Kalimat (bisa diedit user)
    ctx.fillStyle = template.fg;
    ctx.font = '46px "Helvetica Neue", Arial, sans-serif';
    drawLines(ctx, wrapText(ctx, text, W - 240), y, 62);

    // URL di bagian bawah
    ctx.fillStyle = template.accent;
    ctx.font = 'bold 34px "Helvetica Neue", Arial, sans-serif';
    ctx.fillText(url.replace(/^https?:\/\//, ''), W / 2, H - 100);
  }, [isOpen, event, url, template, text]);

  if (!isOpen || !event || !url) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      successAlert('Link berhasil disalin');
    } catch {
      errorAlert('Gagal menyalin link');
    }
  };

  const handleDownload = () => {
    const canvas = previewRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/png');
    link.download = `qr-${event.slug}.png`;
    link.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Bagikan event"
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-2xl bg-white shadow-xl"
      >
        <div className="flex items-start justify-between border-b border-canvas-border px-5 py-4">
          <div>
            <h2 className="font-serif text-xl text-text-main">Bagikan Event</h2>
            <p className="text-xs text-text-muted">{event.eventName}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="rounded-full p-1 text-text-muted hover:bg-canvas-placeholder"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid gap-5 overflow-y-auto p-5 md:grid-cols-[minmax(0,260px)_1fr]">
          {/* Pratinjau (sama persis dengan file yang diunduh) */}
          <div className="mx-auto w-full max-w-65">
            <canvas
              ref={previewRef}
              className="w-full rounded-lg border border-canvas-border shadow-sm"
              style={{ aspectRatio: `${W} / ${H}` }}
            />
          </div>

          {/* Pengaturan */}
          <div className="space-y-5">
            <div>
              <p className="mb-2 text-xs font-medium text-text-muted">Template</p>
              <div className="flex gap-2">
                {TEMPLATES.map((t) => {
                  const active = t.id === templateId;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemplateId(t.id)}
                      className={`flex flex-1 flex-col items-center gap-2 rounded-xl border p-2.5 text-xs font-medium transition ${
                        active
                          ? 'border-primary ring-2 ring-primary/20'
                          : 'border-canvas-border hover:border-primary/40'
                      }`}
                    >
                      <span
                        className="h-8 w-full rounded-md border"
                        style={{ background: t.bg, borderColor: t.accent }}
                      />
                      {t.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              {templateId != "default" && (
                <>
                    <div className="mb-1 flex items-center justify-between">
                        <label htmlFor="share-text" className="text-xs font-medium text-text-muted">
                        Kalimat di bawah QR
                        </label>
                        {customText !== null && (
                        <button
                            type="button"
                            onClick={() => setCustomText(null)}
                            className="flex items-center gap-1 text-xs font-medium text-primary hover:text-primary-hover"
                        >
                            <RotateCcw className="h-3 w-3" />
                            Kembalikan
                        </button>
                        )}
                    </div>
                    <textarea
                        id="share-text"
                        value={text}
                        maxLength={MAX_TEXT}
                        rows={3}
                        onChange={(e) => setCustomText(e.target.value)}
                        className="w-full resize-none rounded-lg border border-canvas-border px-3 py-2 text-sm focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
                        />
                    <p className="mt-1 text-right text-[11px] text-text-muted">
                        {text.length}/{MAX_TEXT}
                    </p>
                </>
              )}
            </div>

            <div>
              <p className="mb-1 text-xs font-medium text-text-muted">Link event</p>
              <div className="flex items-center gap-2 rounded-lg border border-canvas-border bg-canvas-bg/60 px-3 py-2">
                <code className="min-w-0 flex-1 truncate text-xs">{url}</code>
                <button
                  type="button"
                  onClick={handleCopy}
                  aria-label="Salin link"
                  className="shrink-0 rounded-md p-1.5 text-text-muted hover:bg-canvas-placeholder hover:text-text-main"
                >
                  <Copy className="h-4 w-4" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={handleDownload}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-medium text-white hover:bg-primary-hover"
            >
              <Download className="h-4 w-4" />
              Unduh Gambar (PNG)
            </button>
          </div>
        </div>
      </div>

      {/* QR sumber (tersembunyi): resolusi tinggi supaya hasil cetak tajam */}
      <div ref={qrWrapperRef} className="hidden" aria-hidden="true">
        <QRCodeCanvas value={url} size={1024} level="M" marginSize={0} />
      </div>
    </div>
  );
}