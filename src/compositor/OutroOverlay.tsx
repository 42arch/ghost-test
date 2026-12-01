import { useMemo } from 'react';
import { ERAS, type EraMetadata } from '../timeline/eras';
import { getWatercolorPaperDataUrl } from '../textures/proceduralTextures';
import { clamp, lerp, type TimelineEvaluation } from '../timeline/timeline';
import {
  ALBUM_CARDS_PER_PAGE,
  computeOutroZoomTarget,
  splitAlbumSpread,
} from './albumLayout';

interface OutroOverlayProps {
  timeline: TimelineEvaluation;
  thumbnails: readonly (string | null)[];
  onJumpToEra?: (eraIndex: number) => void;
}

type OutroCardSlot =
  | { kind: 'era'; era: EraMetadata; globalIdx: number }
  | { kind: 'blank'; globalIdx: number };

/**
 * Fallback miniature stylized SVG illustration used briefly only if a real
 * highlight-frame render thumbnail is still warming up.
 */
function MiniatureEraArtwork({ era }: { era: EraMetadata }) {
  const { palette } = era;
  return (
    <svg viewBox="0 0 180 116" className="w-full h-full block" aria-hidden="true">
      <defs>
        <linearGradient id={`stamp-bg-${era.index}`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={palette.bg} />
          <stop offset="100%" stopColor={palette.bgDeep} />
        </linearGradient>
      </defs>
      <rect width="180" height="116" fill={`url(#stamp-bg-${era.index})`} />
      <g transform="translate(88, 58) scale(0.42)">
        <path
          d="M 0 -32 C 18 -32, 26 -18, 25 2 C 25 14, 24 24, 22 28 C 16 34, 10 26, 6 28 C 0 33, -6 26, -12 28 C -18 33, -24 26, -24 22 C -25 10, -26 -18, -18 -26 C -12 -31, -6 -32, 0 -32 Z"
          fill="#FFFDF8"
          fillOpacity="0.92"
          stroke={era.slug === 'neon' ? '#52EFF8' : '#26211C'}
          strokeWidth="2.4"
        />
        <circle cx="-6" cy="-8" r="3" fill="#231E1A" />
        <circle cx="7" cy="-8" r="3" fill="#231E1A" />
      </g>
    </svg>
  );
}

/**
 * Outro: Open Two-Page Cross-Era Postcard Album Spread (2 pages × 3 columns × 4 rows).
 * Left page holds Eras 01–12 (3×4); Right page holds Eras 13–21 + Postcard #22 blank souvenir postcard
 * (with curled "外出串门中" sticky note, shutter flashes, ghost peek & pale-blue postmark ~♪).
 */
export function OutroOverlay({ timeline, thumbnails, onJumpToEra }: OutroOverlayProps) {
  const paperUrl = useMemo(() => getWatercolorPaperDataUrl(true), []);

  if (timeline.outroVisibility <= 0.005) {
    return null;
  }

  const { outro } = timeline;
  const vis = clamp(timeline.outroVisibility, 0, 1);

  const allSlots: OutroCardSlot[] = [
    ...ERAS.map((era, idx) => ({ kind: 'era' as const, era, globalIdx: idx })),
    { kind: 'blank' as const, globalIdx: ERAS.length },
  ];
  const spread = splitAlbumSpread(allSlots);

  const blankSlotIndex = ERAS.length;
  const blankSide: 'left' | 'right' = blankSlotIndex < ALBUM_CARDS_PER_PAGE ? 'left' : 'right';
  const blankSlotOnPage =
    blankSide === 'left' ? blankSlotIndex : blankSlotIndex - ALBUM_CARDS_PER_PAGE;

  // Camera zoom choreography:
  // 1) Pull-out smoothly from final era into full two-page album panorama (scale 1.1 -> 1.0)
  // 2) Zoom smoothly into the blank souvenir postcard cell (#22) on the right page
  const zoomTarget = computeOutroZoomTarget(blankSide, blankSlotOnPage);
  const pullScale = lerp(1.1, 1.0, outro.pullOut);
  const finalScale = lerp(pullScale, zoomTarget.targetScale, outro.zoomToSouvenir);
  const translateX = lerp(0, zoomTarget.translateX, outro.zoomToSouvenir);
  const translateY = lerp(0, zoomTarget.translateY, outro.zoomToSouvenir);

  // Final-beat ghost peek & dash motion inside blank postcard
  const gp = outro.ghostPeekProgress;
  let peekX = 72;
  let peekY = 2;
  let peekOpacity = 0;
  let handWaveRot = 0;

  if (gp > 0 && gp < 0.99) {
    if (gp < 0.52) {
      const u = gp / 0.52;
      const easeOut = 1 - Math.pow(1 - u, 3);
      peekX = lerp(68, 34, easeOut);
      peekY = Math.sin(u * Math.PI * 3) * 2.5;
      peekOpacity = clamp(u * 4, 0, 1);
      handWaveRot = Math.sin(u * Math.PI * 6) * 26;
    } else {
      const u = (gp - 0.52) / 0.48;
      const easeIn = u * u;
      peekX = lerp(34, -84, easeIn);
      peekY = -Math.sin(u * Math.PI) * 10;
      peekOpacity = 1 - clamp((u - 0.72) / 0.28, 0, 1);
      handWaveRot = -18;
    }
  }

  const activeSubtitle =
    outro.subtitle1Opacity > outro.subtitle2Opacity
      ? { text: `「到此为止，它已经悄悄逛完了 ${ERAS.length} 个时代。」`, opacity: outro.subtitle1Opacity }
      : { text: '「至于下一站去哪，小幽灵本人拒绝剧透。」', opacity: outro.subtitle2Opacity };

  const renderSlot = (slot: OutroCardSlot) => {
    if (slot.kind === 'era') {
      const { era, globalIdx } = slot;
      const thumbUrl = thumbnails[globalIdx] ?? null;
      return (
        <button
          key={era.id}
          type="button"
          onClick={() => onJumpToEra?.(era.index)}
          aria-label={`跳转到第 ${era.index} 张明信片：${era.zhName}`}
          className="group relative cursor-pointer text-left bg-[#2E2720]/10 p-0.5 sm:p-1 rounded-[2px] border border-[#9E8A6E]/32 transition-transform duration-150 hover:-translate-y-0.5 hover:border-[#8D6938] focus-visible:ring-2 focus-visible:ring-[#C99B4E]"
        >
          {/* Archival photo-mounting corner triangles */}
          <span className="pointer-events-none absolute top-0 left-0 w-1.5 h-1.5 border-t-2 border-l-2 border-[#7E6A50]/55" />
          <span className="pointer-events-none absolute top-0 right-0 w-1.5 h-1.5 border-t-2 border-r-2 border-[#7E6A50]/55" />
          <span className="pointer-events-none absolute bottom-0 left-0 w-1.5 h-1.5 border-b-2 border-l-2 border-[#7E6A50]/55" />
          <span className="pointer-events-none absolute bottom-0 right-0 w-1.5 h-1.5 border-b-2 border-r-2 border-[#7E6A50]/55" />

          {/* Crisp archival souvenir postcard frame */}
          <div className="postcard-card relative p-1 rounded-[2px] border border-[#C9B89D] group-hover:border-[#A48453] transition-colors">
            <div className="relative aspect-[16/9] w-full overflow-hidden border border-[#2C241D]/25 bg-[#1B1714]">
              {thumbUrl ? (
                <img
                  src={thumbUrl}
                  alt={`第 ${era.index} 站明信片定格：${era.zhName}`}
                  data-testid={`outro-thumb-${era.index}`}
                  className="w-full h-full object-cover block select-none"
                  draggable={false}
                />
              ) : (
                <MiniatureEraArtwork era={era} />
              )}
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  boxShadow: 'inset 0 0 10px rgba(24, 18, 12, 0.24)',
                }}
              />
            </div>

            {/* Classic postcard caption footer */}
            <div className="mt-1 pt-0.5 border-t border-[#D9CCB5]/75 flex items-center justify-between gap-1 px-0.5">
              <span className="font-editorial text-[8.5px] sm:text-[9.5px] font-semibold text-[#33281E] truncate">
                {era.index.toString().padStart(2, '0')} {era.zhName}
              </span>
              <span className="font-mono-tabular text-[7px] sm:text-[7.5px] text-[#7B6852] shrink-0">
                {era.yearLabel}
              </span>
            </div>
          </div>
        </button>
      );
    }

    return (
      <div
        key="outro-blank-card"
        data-testid="outro-stamp-16"
        className="relative bg-[#2E2720]/10 p-0.5 sm:p-1 rounded-[2px] border border-[#9E8A6E]/35"
      >
        <div className="postcard-card relative p-1 rounded-[2px] border border-[#BDA98C]">
          {/* Unwritten blank postcard surface */}
          <div className="relative aspect-[16/9] w-full overflow-hidden bg-[#F5EEDF] border border-[#B5A184]/75 flex items-center justify-center">
            <span className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 border-t border-l border-[#8D785E]/50" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 border-b border-l border-[#8D785E]/50" />
            <span
              className="pointer-events-none absolute top-1.5 right-1.5 w-3.5 h-4 border border-dashed border-[#8D785E]/55 rounded-[1px]"
              aria-hidden="true"
            />
            <div
              className="pointer-events-none absolute inset-y-2 left-[52%] right-2 flex flex-col justify-end gap-1.5 pl-2 border-l border-[#B7A489]/45"
              style={{ opacity: Math.max(0.18, 0.72 - outro.postmarkOpacity * 0.55) }}
              aria-hidden="true"
            >
              <div className="h-px bg-[#A79378]/50 w-full" />
              <div className="h-px bg-[#A79378]/50 w-4/5" />
              <div className="h-px bg-[#A79378]/50 w-3/5" />
            </div>

            <span
              className="pointer-events-none absolute top-1.5 left-2 font-mono-tabular text-[5.5px] tracking-[0.16em] text-[#8E7A61]"
              style={{ opacity: Math.max(0.25, 0.75 - outro.postmarkOpacity * 0.4) }}
            >
              POST CARD
            </span>

            <span
              className="font-editorial text-[9px] tracking-widest text-[#9C8870]"
              style={{ opacity: Math.max(0, 0.78 - outro.postmarkOpacity) }}
            >
              （ 虚位以待 ）
            </span>

            {/* Final Beat: Pale-Blue Glowing Ghost Silhouette Postmark + ~♪ */}
            {outro.postmarkOpacity > 0.01 && (
              <div
                data-testid="outro-ghost-postmark"
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
                style={{
                  opacity: outro.postmarkOpacity,
                  transform: `scale(${lerp(1.22, 1.0, outro.postmarkOpacity)})`,
                }}
              >
                <svg viewBox="0 0 120 74" className="w-[82%] h-[82%] overflow-visible">
                  <defs>
                    <radialGradient id="postmarkGlow" cx="50%" cy="50%" r="50%">
                      <stop offset="0%" stopColor="#8FD8FF" stopOpacity="0.52" />
                      <stop offset="100%" stopColor="#8FD8FF" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <circle cx="56" cy="37" r="32" fill="url(#postmarkGlow)" />
                  <circle
                    cx="56"
                    cy="37"
                    r="22"
                    fill="none"
                    stroke="#5CA8DC"
                    strokeWidth="1.6"
                    strokeDasharray="3 2"
                    opacity="0.9"
                  />
                  <path
                    d="M 56 21 C 64 21, 68 27, 68 36 C 68 42, 67 47, 66 49 C 63 51, 60 47, 58 49 C 55 51, 53 47, 50 49 C 48 51, 45 48, 45 46 C 44 40, 44 27, 48 23 C 50 21.5, 53 21, 56 21 Z"
                    fill="#79C4F2"
                    fillOpacity="0.48"
                    stroke="#4B9AD0"
                    strokeWidth="1.5"
                  />
                  <circle cx="53" cy="33" r="1.7" fill="#3B82B6" />
                  <circle cx="59" cy="33" r="1.7" fill="#3B82B6" />
                  <text
                    x="83"
                    y="28"
                    fill="#4A99CF"
                    fontSize="12"
                    fontWeight="600"
                    fontFamily="Noto Serif SC, serif"
                  >
                    ~♪
                  </text>
                </svg>
              </div>
            )}

            {/* Final Beat: Little Ghost peeking from behind card border, waving, then zipping past */}
            {peekOpacity > 0.01 && (
              <div
                className="absolute inset-0 flex items-center justify-center pointer-events-none"
                style={{
                  opacity: peekOpacity,
                  transform: `translate3d(${peekX}%, ${peekY}%, 0)`,
                }}
              >
                <svg viewBox="0 0 90 90" className="w-12 h-12 overflow-visible">
                  <g transform={`translate(26, 44) rotate(${handWaveRot})`}>
                    <path
                      d="M 2 2 C -4 -4, -12 -3, -12 3 C -12 8, -5 10, 2 7 Z"
                      fill="#FFFDF9"
                      stroke="#3A3129"
                      strokeWidth="2"
                    />
                  </g>
                  <path
                    d="M 45 14 C 60 14, 68 26, 67 44 C 67 56, 66 66, 63 70 C 57 74, 52 67, 48 70 C 44 74, 39 67, 35 70 C 31 74, 25 68, 24 63 C 23 52, 22 26, 30 18 C 34 14.5, 39 14, 45 14 Z"
                    fill="#FFFDF9"
                    stroke="#3A3129"
                    strokeWidth="2.2"
                  />
                  <ellipse cx="38" cy="36" rx="2.8" ry="4" fill="#2A231D" />
                  <ellipse cx="51" cy="36" rx="2.8" ry="4" fill="#2A231D" />
                  <circle cx="37" cy="34.5" r="1" fill="#FFFFFF" />
                  <circle cx="50" cy="34.5" r="1" fill="#FFFFFF" />
                  <path
                    d="M 41 44 Q 44.5 48 48 44"
                    stroke="#2A231D"
                    strokeWidth="1.6"
                    fill="none"
                    strokeLinecap="round"
                  />
                </svg>
              </div>
            )}

            {/* Warm camera shutter flash glow */}
            {outro.flashIntensity > 0.01 && (
              <div
                className="pointer-events-none absolute inset-0"
                style={{
                  opacity: Math.min(1, outro.flashIntensity * 1.15),
                  background:
                    'radial-gradient(circle at 50% 50%, rgba(255,255,255,1) 0%, rgba(255,248,225,0.92) 60%, rgba(255,236,188,0.45) 100%)',
                  boxShadow: `0 0 28px rgba(255, 250, 232, ${outro.flashIntensity * 0.95})`,
                }}
              />
            )}
          </div>

          <div className="mt-1 pt-0.5 border-t border-[#D9CCB5]/75 px-0.5 flex items-center justify-between gap-1">
            <span className="font-editorial text-[8.5px] sm:text-[9.5px] font-semibold text-[#5A4837] truncate">
              {(ERAS.length + 1).toString().padStart(2, '0')} 下一站明信片
            </span>
            <span className="font-mono-tabular text-[7px] text-[#7B6852] shrink-0">
              空白
            </span>
          </div>
        </div>

        {/* Curled Handwritten Sticky Note ("外出串门中") in corner */}
        <div
          className="pointer-events-none absolute -top-2 -right-2 z-20 rotate-[7deg] px-1.5 py-0.5 text-[9px] font-editorial font-semibold text-[#5A4322]"
          style={{
            background: 'linear-gradient(155deg, #FBF0B7 0%, #F4E08C 85%, #E7CE6D 100%)',
            boxShadow: '2px 4px 8px rgba(48, 34, 14, 0.25)',
            borderBottomRightRadius: '8px 4px',
          }}
        >
          外出串门中
        </div>
      </div>
    );
  };

  return (
    <div
      data-testid="outro-overlay"
      className="fixed inset-0 z-10 overflow-hidden bg-[#26201A] flex flex-col items-center justify-start pt-4 pb-36 px-4"
      style={{ opacity: vis }}
    >
      {/* Subtle desk surface lighting */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 42%, rgba(86, 68, 50, 0.45) 0%, rgba(28, 22, 17, 0.92) 78%)',
        }}
      />

      {/* Album Camera Stage (two-page open spread fits 100% unclipped above subtitle + control dock) */}
      <div className="relative flex-1 w-full flex items-center justify-center min-h-0">
        <div
          className="relative w-[min(95vw,1060px,calc((100vh-190px)*1.9))] will-change-transform"
          style={{
            transform: `scale(${finalScale}) translate3d(${translateX}%, ${translateY}%, 0)`,
            transformOrigin: 'center center',
          }}
        >
          {/* Outer Linen Album Cover Edge */}
          <div
            className="relative rounded-[8px] p-1.5 sm:p-2 shadow-[0_24px_64px_rgba(0,0,0,0.58)]"
            style={{
              backgroundColor: '#5B493A',
              border: '1px solid rgba(224, 204, 174, 0.25)',
            }}
          >
            {/* Open Two-Page Heavy Cream Cardstock Album Spread */}
            <div
              className="relative rounded-[4px] px-3 py-2 sm:px-5 sm:py-3 overflow-hidden border border-[#C8B89E]"
              style={{
                backgroundImage: `url(${paperUrl})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }}
            >
              {/* Spread Header */}
              <div className="flex items-center justify-between gap-2 mb-2 px-1 border-b border-[#9F8B70]/30 pb-1">
                <span className="font-mono-tabular text-[9.5px] text-[#7D6A54]">
                  PAGE 01 · 01–12
                </span>
                <h2 className="font-editorial text-xs sm:text-sm font-semibold tracking-[0.08em] text-[#352A20] truncate">
                  小幽灵漫游手账 · 跨时代明信片画册
                </h2>
                <span className="font-mono-tabular text-[9.5px] text-[#7D6A54]">
                  PAGE 02 · 13–{ERAS.length + 1}
                </span>
              </div>

              {/* Two Pages Side-by-Side (Each Page: 3 Columns × 4 Rows) */}
              <div
                data-testid="outro-album-spread"
                className="grid grid-cols-[1fr_14px_1fr] sm:grid-cols-[1fr_22px_1fr] items-stretch relative z-0"
              >
                {/* Left Page: 3×4 Grid (01–12) */}
                <div
                  data-testid="outro-album-page-left"
                  className="grid grid-cols-3 grid-rows-4 gap-1.5 sm:gap-2"
                >
                  {spread.leftItems.map(renderSlot)}
                  {Array.from({ length: spread.leftEmptySlots }, (_, sIdx) => (
                    <div
                      key={`left-empty-${sIdx}`}
                      aria-hidden="true"
                      className="relative rounded-[2px] border border-dashed border-[#A89476]/35 bg-[#EAE0CD]/25"
                    />
                  ))}
                </div>

                {/* Center Open-Book Spine Fold */}
                <div
                  aria-hidden="true"
                  className="relative flex items-stretch justify-center pointer-events-none"
                >
                  <div
                    className="w-full h-full"
                    style={{
                      background:
                        'linear-gradient(90deg, rgba(66,48,30,0) 0%, rgba(66,48,30,0.12) 44%, rgba(45,32,19,0.22) 50%, rgba(66,48,30,0.12) 56%, rgba(66,48,30,0) 100%)',
                    }}
                  />
                  <div className="absolute inset-y-1 left-1/2 -translate-x-1/2 w-px border-l border-dashed border-[#8B765B]/45" />
                </div>

                {/* Right Page: 3×4 Grid (13–22 + 2 subtle mounting placeholders) */}
                <div
                  data-testid="outro-album-page-right"
                  className="grid grid-cols-3 grid-rows-4 gap-1.5 sm:gap-2"
                >
                  {spread.rightItems.map(renderSlot)}
                  {Array.from({ length: spread.rightEmptySlots }, (_, sIdx) => (
                    <div
                      key={`right-empty-${sIdx}`}
                      aria-hidden="true"
                      className="relative rounded-[2px] border border-dashed border-[#A89476]/35 bg-[#EAE0CD]/25"
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Full-viewport soft warm camera shutter halo during shutter clicks */}
      {outro.flashIntensity > 0.01 && (
        <div
          className="pointer-events-none fixed inset-0 z-20"
          style={{
            opacity: outro.flashIntensity * 0.42,
            background:
              'radial-gradient(circle at 50% 46%, rgba(255, 250, 236, 0.95) 0%, rgba(255, 244, 215, 0.35) 52%, rgba(255, 240, 205, 0) 85%)',
          }}
        />
      )}

      {/* Centered Editorial Outro Subtitles cleanly above dock & collapse handle */}
      <div
        className="pointer-events-none fixed left-0 right-0 bottom-[124px] z-20 flex justify-center px-6"
        style={{ opacity: activeSubtitle.opacity }}
      >
        <p className="font-editorial text-sm sm:text-base lg:text-lg tracking-[0.06em] text-[#F6EFE2] bg-[#1D1712]/88 px-5 py-1.5 rounded-md border border-[#D8C5A5]/25 shadow-lg text-center">
          {activeSubtitle.text}
        </p>
      </div>
    </div>
  );
}
