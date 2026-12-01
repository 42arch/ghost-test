import { useEffect } from 'react';
import { X } from 'lucide-react';
import { ERAS, SEGMENTS, TOTAL_DURATION, type EraMetadata } from '../timeline/eras';
import { formatTimecode } from '../timeline/timeline';
import { splitAlbumSpread } from '../compositor/albumLayout';

interface StampDirectoryModalProps {
  open: boolean;
  activeSegmentIndex: number;
  thumbnails: readonly (string | null)[];
  onClose: () => void;
  onSelectTime: (time: number) => void;
}

/**
 * Two-Page (3×4 per page) Postcard Quick-Jump Directory Modal (+ Intro & Outro bookends).
 * Displays Page 1 (01–12) and Page 2 (13–21) side-by-side on desktop just like the open album spread.
 */
export function StampDirectoryModal({
  open,
  activeSegmentIndex,
  thumbnails,
  onClose,
  onSelectTime,
}: StampDirectoryModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const introSeg = SEGMENTS[0];
  const outroSeg = SEGMENTS[SEGMENTS.length - 1];
  const spread = splitAlbumSpread(ERAS);

  const renderEraCard = (era: EraMetadata) => {
    const idx = era.index - 1;
    const seg = SEGMENTS[era.index];
    const active = activeSegmentIndex === era.index;
    const thumbUrl = thumbnails[idx] ?? null;

    return (
      <button
        key={era.id}
        type="button"
        onClick={() => {
          onSelectTime(seg.startTime + 1.02);
          onClose();
        }}
        title={`${era.zhName} · ${era.interactionNote}`}
        className={`group relative cursor-pointer text-left rounded-[5px] p-1.5 border transition-all flex flex-col ${
          active
            ? 'bg-[#2B231B] text-[#FAF3E6] border-[#2B231B] shadow-md'
            : 'bg-[#FCF8F0] text-[#2F251C] border-[#CBBBA1] hover:border-[#9B7F5B] hover:-translate-y-0.5 shadow-[0_2px_8px_rgba(48,34,18,0.08)]'
        }`}
      >
        <div
          className={`relative aspect-[16/9] w-full overflow-hidden rounded-[3px] border ${
            active ? 'border-[#6A5743]' : 'border-[#D6C7AE]'
          }`}
          style={{ backgroundColor: era.palette.bg }}
        >
          {thumbUrl && (
            <img
              src={thumbUrl}
              alt={era.zhName}
              className="w-full h-full object-cover block"
              draggable={false}
            />
          )}
        </div>

        <div className="mt-1.5 px-0.5 min-w-0">
          <div className="flex items-center justify-between gap-1">
            <span
              className={`font-mono-tabular text-[9.5px] truncate ${
                active ? 'text-[#E5C27F]' : 'text-[#7C6852]'
              }`}
            >
              {era.index.toString().padStart(2, '0')} · {era.yearLabel}
            </span>
            <span
              className={`font-mono-tabular text-[9.5px] shrink-0 ${
                active ? 'text-[#CBBBA3]' : 'text-[#8C7962]'
              }`}
            >
              {formatTimecode(seg.startTime)}
            </span>
          </div>
          <div className="font-editorial text-[11.5px] font-semibold leading-tight truncate mt-0.5">
            {era.zhName}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${ERAS.length} 张时代明信片画册`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#120F0C]/80 p-3 sm:p-5"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-[1220px] max-h-[90vh] overflow-y-auto rounded-xl bg-[#F5EFE2] text-[#2B221A] border border-[#C9B79C] shadow-[0_24px_70px_rgba(0,0,0,0.55)] p-4 sm:p-6">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#C9B79C]/70 pb-3 mb-3.5">
          <div>
            <p className="font-mono-tabular text-[11px] tracking-[0.18em] text-[#7F6B54] mb-0.5">
              POSTCARD ALBUM · 2 PAGES × 3×4 · {SEGMENTS.length} CHAPTERS · {formatTimecode(TOTAL_DURATION)}
            </p>
            <h2 className="font-editorial text-lg sm:text-xl font-semibold text-[#2A2119]">
              《小幽灵的跨时代串门记》明信片画册
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="关闭明信片画册"
            className="w-9 h-9 rounded-lg flex items-center justify-center text-[#5B4B3A] hover:text-[#1F1812] hover:bg-[#E7DCC7] transition-colors shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Bookends: Intro & Outro quick jump row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-4">
          {[introSeg, outroSeg].map((seg) => {
            const active = seg.segmentIndex === activeSegmentIndex;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() => {
                  onSelectTime(seg.startTime);
                  onClose();
                }}
                className={`flex items-center justify-between px-3.5 py-2 rounded-lg border text-left transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#2B231B] text-[#FAF3E6] border-[#2B231B]'
                    : 'bg-[#FBF8F1] text-[#352B21] border-[#D4C5AE] hover:border-[#9E8462]'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className="w-2.5 h-2.5 rounded-sm shrink-0"
                    style={{ backgroundColor: seg.swatch }}
                    aria-hidden="true"
                  />
                  <div className="min-w-0 flex items-baseline gap-2">
                    <span className="font-editorial text-sm font-semibold truncate">{seg.zhName}</span>
                    <span className={`text-xs truncate ${active ? 'text-[#CBBBA3]' : 'text-[#7C6954]'}`}>
                      {seg.enName}
                    </span>
                  </div>
                </div>
                <span className={`font-mono-tabular text-xs shrink-0 ml-2 ${active ? 'text-[#E5C27F]' : 'text-[#7C6954]'}`}>
                  {formatTimecode(seg.startTime)}
                </span>
              </button>
            );
          })}
        </div>

        {/* Two Pages Side-by-Side (Each Page: 3 Columns × 4 Rows) */}
        <div
          data-testid="directory-album-spread"
          className="grid grid-cols-1 lg:grid-cols-[1fr_18px_1fr] gap-y-4 items-stretch"
        >
          {/* Left Page (01–12) */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between px-0.5 mb-1.5">
              <span className="font-mono-tabular text-[10px] tracking-[0.14em] text-[#7D6A54]">
                PAGE 01 · 01–12
              </span>
              <span className="font-mono-tabular text-[10px] text-[#9A866D]">3 × 4</span>
            </div>
            <div
              data-testid="directory-album-page-left"
              className="grid grid-cols-3 grid-rows-4 gap-2 flex-1"
            >
              {spread.leftItems.map(renderEraCard)}
            </div>
          </div>

          {/* Center Spine Divider */}
          <div aria-hidden="true" className="hidden lg:flex items-stretch justify-center">
            <div className="w-px h-full border-l border-dashed border-[#B7A489]/70" />
          </div>

          {/* Right Page (13–21 + subtle empty mounting slots) */}
          <div className="flex flex-col">
            <div className="flex items-center justify-between px-0.5 mb-1.5">
              <span className="font-mono-tabular text-[10px] tracking-[0.14em] text-[#7D6A54]">
                PAGE 02 · 13–{ERAS.length}
              </span>
              <span className="font-mono-tabular text-[10px] text-[#9A866D]">3 × 4</span>
            </div>
            <div
              data-testid="directory-album-page-right"
              className="grid grid-cols-3 grid-rows-4 gap-2 flex-1"
            >
              {spread.rightItems.map(renderEraCard)}
              {Array.from({ length: spread.rightEmptySlots }, (_, sIdx) => (
                <div
                  key={`modal-empty-${sIdx}`}
                  aria-hidden="true"
                  className="rounded-[5px] border border-dashed border-[#CBBBA1]/70 bg-[#EFE6D4]/45"
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
