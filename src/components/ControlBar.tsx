import { useCallback, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Grid2x2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { SEGMENTS, TOTAL_DURATION, type SegmentMetadata } from '../timeline/eras';
import { clamp, formatTimecode, getSegmentAtTime, type TimelineEvaluation } from '../timeline/timeline';

interface ControlBarProps {
  timeline: TimelineEvaluation;
  isPlaying: boolean;
  speed: number;
  isMuted: boolean;
  isFullscreen: boolean;
  isCollapsed: boolean;
  onTogglePlay: () => void;
  onSeek: (time: number) => void;
  onPrevSegment: () => void;
  onNextSegment: () => void;
  onChangeSpeed: (speed: number) => void;
  onToggleMute: () => void;
  onOpenDirectory: () => void;
  onToggleFullscreen: () => void;
  onToggleCollapsed: () => void;
}

const SPEEDS = [0.5, 1, 1.5] as const;

/**
 * Minimal Floating Bottom Control Dock.
 * Solid translucent dark archival ink backing (zero backdrop-filter over WebGL,
 * zero static pills, zero pulsing dots) with 17-segment color-coded draggable scrubber.
 */
export function ControlBar({
  timeline,
  isPlaying,
  speed,
  isMuted,
  isFullscreen,
  isCollapsed,
  onTogglePlay,
  onSeek,
  onPrevSegment,
  onNextSegment,
  onChangeSpeed,
  onToggleMute,
  onOpenDirectory,
  onToggleFullscreen,
  onToggleCollapsed,
}: ControlBarProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [dragging, setDragging] = useState(false);
  const [hoverInfo, setHoverInfo] = useState<{
    xPercent: number;
    time: number;
    segment: SegmentMetadata;
  } | null>(null);

  const timeFromClientX = useCallback((clientX: number): { time: number; xPercent: number } => {
    const el = trackRef.current;
    if (!el) return { time: 0, xPercent: 0 };
    const rect = el.getBoundingClientRect();
    const ratio = clamp((clientX - rect.left) / Math.max(1, rect.width), 0, 1);
    return { time: ratio * TOTAL_DURATION, xPercent: ratio * 100 };
  }, []);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    setDragging(true);
    const { time, xPercent } = timeFromClientX(e.clientX);
    setHoverInfo({ xPercent, time, segment: getSegmentAtTime(time) });
    onSeek(time);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const { time, xPercent } = timeFromClientX(e.clientX);
    setHoverInfo({ xPercent, time, segment: getSegmentAtTime(time) });
    if (dragging) {
      onSeek(time);
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (dragging) {
      e.currentTarget.releasePointerCapture(e.pointerId);
      setDragging(false);
    }
  };

  const handleTrackKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      onSeek(clamp(timeline.clampedTime + 1.0, 0, TOTAL_DURATION));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      onSeek(clamp(timeline.clampedTime - 1.0, 0, TOTAL_DURATION));
    } else if (e.key === 'Home') {
      e.preventDefault();
      onSeek(0);
    } else if (e.key === 'End') {
      e.preventDefault();
      onSeek(TOTAL_DURATION);
    }
  };

  const currentSeg = timeline.segment;
  const progressPct = clamp(timeline.normalizedProgress * 100, 0, 100);

  return (
    <div
      data-testid="control-dock"
      className="fixed left-1/2 bottom-3 z-30 -translate-x-1/2 w-[min(980px,95vw)] flex flex-col items-center pointer-events-none"
    >
      {/* Collapse / Expand tab handle */}
      <button
        type="button"
        onClick={onToggleCollapsed}
        aria-label={isCollapsed ? '展开播放控制条' : '收起播放控制条'}
        aria-expanded={!isCollapsed}
        className="pointer-events-auto mb-1 px-3 py-0.5 rounded-t-md bg-[#191613]/90 border border-b-0 border-[#D8C7AE]/20 text-[11px] text-[#C8B8A2] hover:text-[#FAF3E8] flex items-center gap-1 transition-colors whitespace-nowrap shrink-0"
      >
        {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        <span>{isCollapsed ? '显示控制条' : '隐藏控制条'}</span>
      </button>

      {!isCollapsed && (
        <div className="pointer-events-auto w-full rounded-xl bg-[#181512]/92 border border-[#D8C7AE]/22 shadow-[0_12px_36px_rgba(0,0,0,0.45)] px-3.5 py-2.5 flex flex-col gap-2">
          {/* 17-Segment Color-Coded Scrubber Track */}
          <div className="relative pt-1 pb-0.5">
            {hoverInfo && (
              <div
                className="pointer-events-none absolute -top-8 -translate-x-1/2 px-2.5 py-1 rounded bg-[#14110E] border border-[#D8C7AE]/25 text-[11px] text-[#F5EDE0] whitespace-nowrap shadow-md"
                style={{ left: `${clamp(hoverInfo.xPercent, 8, 92)}%` }}
              >
                <span className="font-editorial">{hoverInfo.segment.zhName}</span>
                <span className="mx-1.5 text-[#8D7C68]">·</span>
                <span className="font-mono-tabular text-[#D9BA82]">
                  {formatTimecode(hoverInfo.time)}
                </span>
              </div>
            )}

            <div
              ref={trackRef}
              role="slider"
              tabIndex={0}
              aria-label="时间轴进度条"
              aria-valuemin={0}
              aria-valuemax={TOTAL_DURATION}
              aria-valuenow={Number(timeline.clampedTime.toFixed(1))}
              aria-valuetext={`${currentSeg.zhName} ${formatTimecode(timeline.clampedTime)}`}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={handlePointerUp}
              onPointerLeave={() => {
                if (!dragging) setHoverInfo(null);
              }}
              onKeyDown={handleTrackKeyDown}
              className="relative h-4 flex items-center cursor-pointer touch-none group"
            >
              {/* 17 Era Color Swatch Segments */}
              <div className="w-full h-2 rounded-full overflow-hidden flex gap-[1.5px] bg-[#2C251E]">
                {SEGMENTS.map((seg) => {
                  const widthPct = (seg.duration / TOTAL_DURATION) * 100;
                  const isActive = seg.segmentIndex === currentSeg.segmentIndex;
                  const isPassed = timeline.clampedTime >= seg.endTime;
                  return (
                    <div
                      key={seg.id}
                      style={{
                        width: `${widthPct}%`,
                        backgroundColor: seg.swatch,
                        opacity: isActive ? 1 : isPassed ? 0.85 : 0.44,
                      }}
                      className="h-full transition-opacity duration-150"
                    />
                  );
                })}
              </div>

              {/* Scrubber Playhead Knob */}
              <div
                className="pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#FAF4E8] border-2 border-[#181512] shadow-[0_0_0_2px_rgba(229,184,105,0.85)]"
                style={{ left: `${progressPct}%` }}
              />
            </div>
          </div>

          {/* Primary Controls Row */}
          <div className="flex items-center justify-between gap-3">
            {/* Left Transport Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onPrevSegment}
                aria-label="上一版块"
                title="上一版块 (←)"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D8CBB8] hover:text-white hover:bg-white/10 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={onTogglePlay}
                aria-label={isPlaying ? '暂停播放' : '开始播放'}
                title={isPlaying ? '暂停 (Space)' : '播放 (Space)'}
                className="w-9 h-9 rounded-lg flex items-center justify-center bg-[#E3C07D] text-[#1A1510] hover:bg-[#EED096] transition-colors"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 translate-x-0.5" />}
              </button>

              <button
                type="button"
                onClick={onNextSegment}
                aria-label="下一版块"
                title="下一版块 (→)"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D8CBB8] hover:text-white hover:bg-white/10 transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Center Current Era Title & Timecode (clean unboxed metadata) */}
            <div className="min-w-0 flex-1 flex items-center justify-center gap-2.5 px-2 overflow-hidden">
              <span
                className="w-2.5 h-2.5 rounded-sm shrink-0 border border-white/25"
                style={{ backgroundColor: currentSeg.swatch }}
                aria-hidden="true"
              />
              <span
                data-testid="current-era-title"
                className="font-editorial text-sm sm:text-[15px] text-[#F7F0E4] truncate"
              >
                {currentSeg.kind === 'era' && currentSeg.era
                  ? `${currentSeg.era.index.toString().padStart(2, '0')} · ${currentSeg.zhName}`
                  : currentSeg.zhName}
              </span>
              <span className="hidden md:inline text-[#7E7060]" aria-hidden="true">
                ·
              </span>
              <span className="hidden md:inline text-xs text-[#B6A792] whitespace-nowrap shrink-0">
                {currentSeg.yearLabel}
              </span>
              <span className="text-[#7E7060]" aria-hidden="true">
                /
              </span>
              <span
                data-testid="timecode-display"
                className="font-mono-tabular text-xs text-[#D6C6B0] whitespace-nowrap shrink-0"
              >
                {formatTimecode(timeline.clampedTime)} / {formatTimecode(TOTAL_DURATION)}
              </span>
            </div>

            {/* Right Speed, Directory & Fullscreen Controls */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Speed segmented control */}
              <div
                className="hidden sm:flex items-center rounded-lg bg-[#26211B] p-0.5 border border-[#D8C7AE]/12"
                role="group"
                aria-label="播放倍速"
              >
                {SPEEDS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => onChangeSpeed(s)}
                    aria-pressed={speed === s}
                    className={`px-2 py-1 rounded-md font-mono-tabular text-[11px] transition-colors whitespace-nowrap shrink-0 ${
                      speed === s
                        ? 'bg-[#E3C07D] text-[#1A1510] font-semibold'
                        : 'text-[#C1B29D] hover:text-white'
                    }`}
                  >
                    {s}x
                  </button>
                ))}
              </div>

              <button
                type="button"
                data-testid="audio-toggle-btn"
                onClick={onToggleMute}
                aria-label={isMuted ? '开启程序化音效' : '静音'}
                aria-pressed={!isMuted}
                title={isMuted ? '开启音效 (M)' : '静音 (M)'}
                className={`w-8 h-8 rounded-lg flex items-center justify-center transition-colors shrink-0 ${
                  isMuted
                    ? 'text-[#8D7E6D] hover:text-[#E7DBC9] hover:bg-white/10'
                    : 'text-[#E3C07D] hover:text-[#F4D99F] hover:bg-white/10'
                }`}
              >
                {isMuted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={onOpenDirectory}
                aria-label="打开跨时代明信片画册"
                className="h-8 px-2.5 rounded-lg flex items-center gap-1.5 text-xs text-[#E7DBC9] bg-[#28221C] hover:bg-[#352E26] border border-[#D8C7AE]/18 transition-colors whitespace-nowrap shrink-0"
              >
                <Grid2x2 className="w-3.5 h-3.5 text-[#E3C07D]" />
                <span>明信片画册</span>
              </button>

              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={isFullscreen ? '退出全屏' : '全屏观看'}
                title="全屏观看 (F)"
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#D8CBB8] hover:text-white hover:bg-white/10 transition-colors shrink-0"
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
