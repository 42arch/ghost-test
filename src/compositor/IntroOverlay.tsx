import { useMemo } from 'react';
import { ERAS } from '../timeline/eras';
import { getWatercolorPaperDataUrl } from '../textures/proceduralTextures';
import { clamp, smoothstep, type TimelineEvaluation } from '../timeline/timeline';

interface IntroOverlayProps {
  timeline: TimelineEvaluation;
}

/**
 * Intro: Archival Handcrafted Watercolor Journal Title Page (0:00–0:05).
 * Synchronizes its horizontal slide cleanly with cameraX so the wet Mesopotamian
 * terracotta clay border pushes in from the right right on Beat 10 (t = 5.0s).
 */
export function IntroOverlay({ timeline }: IntroOverlayProps) {
  const paperUrl = useMemo(() => getWatercolorPaperDataUrl(true), []);

  if (timeline.introVisibility <= 0.005) {
    return null;
  }

  const t = timeline.clampedTime;

  // Slide horizontally in exact lockstep with the WebGL corridor camera (-0.5 -> 0.0 over 4.0..5.0s)
  const panShiftPercent = -(timeline.cameraX + 0.5) * 100;

  // Subtitle 1 fades in smoothly on Beat 1 (0.35..0.95s)
  const sub1Opacity = smoothstep(0.25, 0.9, t);
  const sub1Y = (1 - sub1Opacity) * 10;

  // Subtitle 2 lands crisply on the strong downbeat (2.2..2.75s)
  const sub2Opacity = smoothstep(2.15, 2.75, t);
  const sub2Y = (1 - sub2Opacity) * 10;

  // Subtle lively peek wobble of the pencil-sketched ghost inside the corner illustration
  const peekOsc = Math.sin(t * Math.PI * 2) * 2.2;
  const colophonOpacity = smoothstep(0.5, 1.2, t);
  const overallOpacity = clamp(timeline.introVisibility, 0, 1);

  return (
    <div
      data-testid="intro-overlay"
      className="pointer-events-none fixed inset-0 z-10 overflow-hidden"
      style={{
        opacity: overallOpacity,
      }}
    >
      {/* Journal sheet translating left as Era 01 pushes in */}
      <div
        className="relative h-full w-full"
        style={{
          transform: `translate3d(${panShiftPercent}%, 0, 0)`,
          backgroundImage: `url(${paperUrl})`,
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        {/* Archival journal double hairline frame */}
        <div className="absolute inset-6 sm:inset-9 border border-[#8E765A]/25 pointer-events-none">
          <div className="absolute inset-1.5 border border-[#8E765A]/15" />
        </div>

        {/* Center book spine faint stitching ticks */}
        <div className="absolute top-12 bottom-12 left-1/2 -translate-x-1/2 w-px bg-gradient-to-b from-transparent via-[#7A5F42]/20 to-transparent" />

        {/* Main 2-column asymmetric editorial spread */}
        <div className="relative h-full w-full max-w-[1320px] mx-auto px-10 sm:px-16 lg:px-24 pt-12 pb-28 flex flex-col lg:flex-row items-center justify-between gap-10">
          {/* Left Zone: Pencil Hand-Sketch Illustration taped with Washi Tape + Red Postmark */}
          <figure className="relative w-[290px] sm:w-[340px] lg:w-[375px] shrink-0 -rotate-[1.6deg]">
            {/* Top-left translucent washi tape strip */}
            <div
              className="absolute -top-3.5 left-6 w-20 h-6 -rotate-[14deg] z-20"
              style={{
                backgroundColor: 'rgba(214, 198, 165, 0.62)',
                borderTop: '1px dashed rgba(138, 118, 86, 0.25)',
                borderBottom: '1px dashed rgba(138, 118, 86, 0.25)',
                boxShadow: '0 1px 3px rgba(72, 54, 34, 0.12)',
              }}
            />
            {/* Top-right translucent washi tape strip */}
            <div
              className="absolute -top-3 right-7 w-18 h-6 rotate-[16deg] z-20"
              style={{
                backgroundColor: 'rgba(181, 194, 178, 0.58)',
                borderTop: '1px dashed rgba(94, 112, 92, 0.25)',
                borderBottom: '1px dashed rgba(94, 112, 92, 0.25)',
                boxShadow: '0 1px 3px rgba(72, 54, 34, 0.12)',
              }}
            />

            {/* Sketch card body */}
            <div className="relative bg-[#FAF6EC] p-4 pb-5 border border-[#C6B69C] shadow-[0_10px_28px_rgba(74,56,36,0.14)]">
              {/* Intricate Graphite Pencil Hand-Sketch SVG */}
              <svg
                viewBox="0 0 320 236"
                className="w-full h-auto block"
                role="img"
                aria-label="铅笔手绘插图：一只探头探脑的小幽灵正从边框探出半个脑袋"
              >
                <defs>
                  <linearGradient id="pencilPaper" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#FCF9F2" />
                    <stop offset="100%" stopColor="#F2E9D8" />
                  </linearGradient>
                  <pattern id="crossHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(32)">
                    <line x1="0" y1="0" x2="0" y2="8" stroke="#6E6254" strokeWidth="0.65" strokeOpacity="0.28" />
                  </pattern>
                  <pattern id="fineHatch" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
                    <line x1="0" y1="0" x2="0" y2="6" stroke="#7B6E5F" strokeWidth="0.5" strokeOpacity="0.22" />
                  </pattern>
                </defs>

                {/* Warm sketchbook background */}
                <rect x="0" y="0" width="320" height="236" fill="url(#pencilPaper)" />

                {/* Hand-drawn pencil margin guidelines with light over-strokes */}
                <path
                  d="M 14 22 L 306 20 M 16 218 L 304 216 M 24 12 L 22 224 M 296 14 L 298 222"
                  stroke="#9C8D7B"
                  strokeWidth="0.8"
                  strokeOpacity="0.45"
                  fill="none"
                />

                {/* Soft graphite shading behind the drawn frame */}
                <path
                  d="M 152 38 L 284 38 L 284 202 L 152 202 Z"
                  fill="url(#fineHatch)"
                  opacity="0.55"
                />

                {/* Sketched vertical wooden picture-frame edge that the ghost peeks behind */}
                <path
                  d="M 146 34 C 145 92 147 148 145 204 L 166 204 C 167 148 165 92 166 34 Z"
                  fill="#E8DEC9"
                  stroke="#4B433B"
                  strokeWidth="1.6"
                />
                <path
                  d="M 150 38 L 150 200 M 156 38 L 155 200 M 161 38 L 162 200"
                  stroke="#5B5248"
                  strokeWidth="0.7"
                  strokeOpacity="0.55"
                />
                <path
                  d="M 146 34 L 282 34 L 282 50 L 166 50"
                  fill="#EDE4D2"
                  stroke="#4B433B"
                  strokeWidth="1.5"
                />
                <path
                  d="M 146 204 L 282 204 L 282 190 L 166 190"
                  fill="#E4D9C4"
                  stroke="#4B433B"
                  strokeWidth="1.5"
                />

                {/* Graphite shadow cast onto the paper left of the frame */}
                <path
                  d="M 134 44 L 146 36 L 145 204 L 132 198 Z"
                  fill="url(#crossHatch)"
                  opacity="0.65"
                />

                {/* Hand-sketched curious Little Ghost peeking half its head & mini hand out */}
                <g transform={`translate(${peekOsc}, ${Math.sin(t * 2.6) * 1.4})`}>
                  {/* Soft graphite shadow under peeking body */}
                  <ellipse cx="116" cy="170" rx="28" ry="8" fill="url(#crossHatch)" opacity="0.5" />

                  {/* Smooth cubic-Bezier ghost peeking out from left edge of frame */}
                  <path
                    d="M 146 82
                       C 134 74, 114 75, 100 88
                       C 86 101, 82 122, 85 142
                       C 87 154, 93 162, 102 164
                       C 110 166, 115 159, 122 163
                       C 130 167, 138 163, 146 158 Z"
                    fill="#FDFBF6"
                    stroke="#3C352E"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                  {/* Delicate pencil shading along lower-left belly curve */}
                  <path
                    d="M 88 122 C 88 144, 96 159, 112 161 C 122 162, 136 159, 144 154 C 132 152, 112 151, 102 138 C 96 130, 92 122, 88 122 Z"
                    fill="url(#crossHatch)"
                    opacity="0.7"
                  />
                  {/* Secondary sketch contour over-stroke for authentic hand-drawn feel */}
                  <path
                    d="M 145 84 C 130 77, 111 79, 98 92 C 87 104, 84 123, 87 141"
                    fill="none"
                    stroke="#5C5248"
                    strokeWidth="0.7"
                    strokeDasharray="16 4 9 3"
                  />

                  {/* Expressive curious bean eyes looking slightly right/outward */}
                  <ellipse cx="111" cy="112" rx="4.2" ry="6.2" fill="#2F2924" />
                  <ellipse cx="129" cy="111" rx="4.2" ry="6.2" fill="#2F2924" />
                  <circle cx="109.6" cy="109.4" r="1.4" fill="#FCF9F2" />
                  <circle cx="127.6" cy="108.4" r="1.4" fill="#FCF9F2" />

                  {/* Rosy pencil-tint cheek hatch */}
                  <path
                    d="M 99 122 L 105 119 M 101 124 L 107 121 M 134 121 L 140 118"
                    stroke="#C26B5C"
                    strokeWidth="0.9"
                    strokeOpacity="0.65"
                  />

                  {/* Mini little hand gripping the wooden frame edge playfully */}
                  <path
                    d="M 139 126 C 145 121, 155 122, 156 129 C 157 136, 149 140, 141 138 C 137 137, 135 130, 139 126 Z"
                    fill="#FDFBF6"
                    stroke="#3C352E"
                    strokeWidth="1.6"
                  />
                </g>

                {/* Whimsical graphite motion / curiosity arcs near head */}
                <path
                  d="M 74 96 C 68 92, 66 86, 68 80 M 82 78 C 78 73, 78 68, 82 64"
                  stroke="#6D6153"
                  strokeWidth="1.1"
                  strokeLinecap="round"
                  fill="none"
                  opacity="0.7"
                />

                {/* Small Vermilion Red Archival Postmark Stamp in upper-right corner */}
                <g transform="translate(262, 184) rotate(-14)" opacity="0.82">
                  <circle cx="0" cy="0" r="24" fill="none" stroke="#B63D32" strokeWidth="1.5" />
                  <circle cx="0" cy="0" r="19" fill="none" stroke="#B63D32" strokeWidth="0.9" strokeDasharray="3 2" />
                  <path
                    d="M -36 -5 Q -27 -9 -18 -5 M -36 1 Q -27 -3 -18 1 M -36 7 Q -27 3 -18 7"
                    stroke="#B63D32"
                    strokeWidth="1.1"
                    fill="none"
                  />
                  <text
                    x="0"
                    y="-2"
                    textAnchor="middle"
                    fill="#B63D32"
                    fontSize="7.5"
                    fontWeight="600"
                    fontFamily="Noto Serif SC, serif"
                  >
                    现场抓拍
                  </text>
                  <text
                    x="0"
                    y="9"
                    textAnchor="middle"
                    fill="#B63D32"
                    fontSize="6.5"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    FIG. 01
                  </text>
                </g>
              </svg>

              {/* Figure Caption */}
              <figcaption className="mt-3 text-center font-editorial text-[13px] tracking-wide text-[#57493B]">
                图一　一只闲不住的小幽灵（现场抓拍）
              </figcaption>
            </div>
          </figure>

          {/* Right Zone: Editorial Title & Beat-Synchronized Opening Subtitles */}
          <div className="flex-1 max-w-[600px] text-left">
            <p
              className="font-mono-tabular text-xs tracking-[0.22em] text-[#836C52] mb-4"
              style={{ opacity: colophonOpacity }}
            >
              CROSS-MEDIA VISUAL JOURNAL · {ERAS.length} ERAS · 120 BPM
            </p>

            <h1 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-semibold leading-[1.3] tracking-[0.04em] text-[#2A221B] [text-wrap:balance]">
              小幽灵的跨时代串门记
            </h1>

            <div className="w-20 h-px bg-[#9B8263]/55 my-7" />

            <div className="space-y-5">
              <p
                className="font-editorial text-lg sm:text-xl lg:text-[23px] leading-[1.75] text-[#352B22]"
                style={{
                  opacity: sub1Opacity,
                  transform: `translate3d(0, ${sub1Y}px, 0)`,
                }}
              >
                「有一只闲不住的小幽灵，最爱顺着边框到处串门。」
              </p>

              <p
                className="font-editorial text-lg sm:text-xl lg:text-[23px] leading-[1.75] text-[#5C3F28]"
                style={{
                  opacity: sub2Opacity,
                  transform: `translate3d(0, ${sub2Y}px, 0)`,
                }}
              >
                「——而且每到一站，都忍不住伸手碰两下。」
              </p>
            </div>
          </div>
        </div>

        {/* Bottom-Right Archival Colophon (positioned clearly above the bottom control bar) */}
        <div
          className="absolute right-10 sm:right-14 bottom-[126px] font-editorial text-sm tracking-wider text-[#6D5B47]"
          style={{ opacity: colophonOpacity }}
        >
          ——《小幽灵漫游手账》，第 1 页
        </div>
      </div>
    </div>
  );
}
