/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { ERAS, SEGMENTS, TOTAL_DURATION } from './timeline/eras';
import { clamp, evaluateTimeline, type TimelineEvaluation } from './timeline/timeline';
import { WebGLCompositor } from './compositor/WebGLCompositor';
import { IntroOverlay } from './compositor/IntroOverlay';
import { OutroOverlay } from './compositor/OutroOverlay';
import { DevToolsOverlay } from './compositor/DevToolsOverlay';
import { ControlBar } from './components/ControlBar';
import { StampDirectoryModal } from './components/StampDirectoryModal';
import { isTimelineStageInteractive } from './scenes/interactionBus';
import {
  createInitialDevtoolsState,
  type DevtoolsInteractionState,
  type DevtoolsPanelAction,
} from './scenes/devtoolsInteraction';
import { ProceduralAudioEngine } from './audio/proceduralAudioEngine';

function getInitialPlaybackParams(): { initialTime: number; initialPlaying: boolean } {
  try {
    const params = new URLSearchParams(window.location.search);
    const tRaw = params.get('t');
    const pausedRaw = params.get('paused');
    const autostartRaw = params.get('autostart');

    const initialTime = tRaw !== null && !Number.isNaN(Number(tRaw)) ? clamp(Number(tRaw), 0, TOTAL_DURATION) : 0;
    const initialPlaying = pausedRaw === '1' ? false : autostartRaw === '1' ? true : true;
    return { initialTime, initialPlaying };
  } catch {
    return { initialTime: 0, initialPlaying: true };
  }
}

export default function App() {
  const { initialTime, initialPlaying } = getInitialPlaybackParams();

  const stageRef = useRef<HTMLDivElement | null>(null);
  const canvasMountRef = useRef<HTMLDivElement | null>(null);
  const compositorRef = useRef<WebGLCompositor | null>(null);
  const audioEngineRef = useRef<ProceduralAudioEngine | null>(null);

  // Mutable animation loop refs (never trigger WebGL teardown)
  const timeRef = useRef<number>(initialTime);
  const audioPrevTimeRef = useRef<number>(initialTime);
  const isPlayingRef = useRef<boolean>(initialPlaying);
  const speedRef = useRef<number>(1);
  const lastUiSyncRef = useRef<number>(0);
  const lastSegIdxRef = useRef<number>(-1);
  const cancelNextTickRef = useRef<(() => void) | null>(null);
  const renderOnceRef = useRef<((forceUiSync?: boolean) => void) | null>(null);
  const lastHoverRedrawRef = useRef<number>(0);
  const transientTimerRef = useRef<number>(0);
  const cancelTransientDrawRef = useRef<(() => void) | null>(null);

  const [timeline, setTimeline] = useState<TimelineEvaluation>(() => evaluateTimeline(initialTime));
  const [isPlaying, setIsPlaying] = useState<boolean>(initialPlaying);
  const [speed, setSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [directoryOpen, setDirectoryOpen] = useState<boolean>(false);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [isDockCollapsed, setIsDockCollapsed] = useState<boolean>(false);
  const [stageCursor, setStageCursor] = useState<string>('default');
  const [devtoolsState, setDevtoolsState] = useState<DevtoolsInteractionState>(() =>
    createInitialDevtoolsState(),
  );
  const [thumbnails, setThumbnails] = useState<(string | null)[]>(() =>
    Array<string | null>(ERAS.length).fill(null),
  );

  // Mount procedural Web Audio engine once and unlock cleanly on first user gesture
  useEffect(() => {
    const engine = new ProceduralAudioEngine();
    audioEngineRef.current = engine;

    const unlockOnce = () => {
      engine.unlock();
      if (engine.isUnlocked()) {
        window.removeEventListener('pointerdown', unlockOnce);
        window.removeEventListener('keydown', unlockOnce);
      }
    };

    window.addEventListener('pointerdown', unlockOnce, { passive: true });
    window.addEventListener('keydown', unlockOnce, { passive: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnce);
      window.removeEventListener('keydown', unlockOnce);
      engine.dispose();
      audioEngineRef.current = null;
    };
  }, []);

  // Sync ref mirrors & audio mute/pause state
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    audioEngineRef.current?.setPaused(!isPlaying);
  }, [isPlaying]);

  useEffect(() => {
    speedRef.current = speed;
  }, [speed]);

  useEffect(() => {
    audioEngineRef.current?.setMuted(isMuted);
  }, [isMuted]);

  // Mount SINGLE WebGL2 master context once
  useEffect(() => {
    const mountEl = canvasMountRef.current;
    if (!mountEl) return;

    const compositor = new WebGLCompositor(mountEl);
    compositorRef.current = compositor;

    let mounted = true;
    let lastPerf = performance.now();

    const syncFrame = (forceUiSync = false) => {
      if (!mounted) return;
      const prevAudioTime = audioPrevTimeRef.current;
      const curTime = timeRef.current;
      const { timeline: evaluated } = compositor.renderAt(curTime);
      audioPrevTimeRef.current = curTime;
      audioEngineRef.current?.syncPlayback(
        prevAudioTime,
        curTime,
        evaluated.segment.id,
        isPlayingRef.current,
        speedRef.current,
      );
      const now = performance.now();

      // Update React overlays frame-for-frame during Intro, DevTools Inspector, and Outro
      const devtoolsPanelIdx = ERAS.findIndex((e) => e.slug === 'devtools');
      const inOverlayZone =
        evaluated.introVisibility > 0.005 ||
        evaluated.outroVisibility > 0.005 ||
        evaluated.leftPanelIndex === devtoolsPanelIdx ||
        evaluated.rightPanelIndex === devtoolsPanelIdx;
      const uiInterval = inOverlayZone ? 0 : 100;
      const segmentChanged = evaluated.segmentIndex !== lastSegIdxRef.current;

      if (forceUiSync || segmentChanged || now - lastUiSyncRef.current >= uiInterval) {
        lastUiSyncRef.current = now;
        lastSegIdxRef.current = evaluated.segmentIndex;
        setTimeline(evaluated);
      }
    };

    renderOnceRef.current = syncFrame;

    const scheduleNext = () => {
      if (!mounted) return;
      cancelNextTickRef.current = compositor.afterDraw(tick);
    };

    const tick = () => {
      if (!mounted) return;
      const now = performance.now();
      const rawDt = (now - lastPerf) / 1000;
      lastPerf = now;
      // Clamp dt to avoid giant jumps after tab backgrounding
      const dt = Math.min(0.12, Math.max(0, rawDt));

      if (isPlayingRef.current) {
        const nextT = timeRef.current + dt * speedRef.current;
        if (nextT >= TOTAL_DURATION) {
          timeRef.current = TOTAL_DURATION;
          isPlayingRef.current = false;
          setIsPlaying(false);
          syncFrame(true);
        } else {
          timeRef.current = nextT;
          syncFrame(false);
        }
      }

      if (isPlayingRef.current) {
        scheduleNext();
      } else {
        cancelNextTickRef.current = null;
      }
    };

    // Initial render
    syncFrame(true);
    if (isPlayingRef.current) {
      lastPerf = performance.now();
      scheduleNext();
    }

    const onResize = () => {
      compositor.resize(window.innerWidth, window.innerHeight);
      syncFrame(true);
    };
    window.addEventListener('resize', onResize);

    // Expose a tiny restart-loop hook on the compositor instance for play/resume
    (compositor as unknown as { __resumeLoop?: () => void }).__resumeLoop = () => {
      if (!mounted || cancelNextTickRef.current) return;
      lastPerf = performance.now();
      scheduleNext();
    };

    return () => {
      mounted = false;
      window.removeEventListener('resize', onResize);
      if (cancelNextTickRef.current) {
        cancelNextTickRef.current();
        cancelNextTickRef.current = null;
      }
      if (transientTimerRef.current) {
        window.clearTimeout(transientTimerRef.current);
        transientTimerRef.current = 0;
      }
      if (cancelTransientDrawRef.current) {
        cancelTransientDrawRef.current();
        cancelTransientDrawRef.current = null;
      }
      renderOnceRef.current = null;
      compositor.dispose();
      compositorRef.current = null;
    };
  }, []);

  const resumeLoopIfPlaying = useCallback(() => {
    const comp = compositorRef.current as unknown as { __resumeLoop?: () => void } | null;
    if (comp?.__resumeLoop) {
      comp.__resumeLoop();
    }
  }, []);

  const seekTo = useCallback((nextTime: number) => {
    const clamped = clamp(nextTime, 0, TOTAL_DURATION);
    timeRef.current = clamped;
    audioPrevTimeRef.current = clamped;
    renderOnceRef.current?.(true);
  }, []);

  const handleToggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (!next) {
        audioEngineRef.current?.unlock();
      }
      return next;
    });
  }, []);

  const togglePlay = useCallback(() => {
    audioEngineRef.current?.unlock();
    if (isPlayingRef.current) {
      isPlayingRef.current = false;
      setIsPlaying(false);
      if (cancelNextTickRef.current) {
        cancelNextTickRef.current();
        cancelNextTickRef.current = null;
      }
      renderOnceRef.current?.(true);
    } else {
      if (timeRef.current >= TOTAL_DURATION - 0.05) {
        timeRef.current = 0;
        audioPrevTimeRef.current = 0;
      }
      isPlayingRef.current = true;
      setIsPlaying(true);
      if (transientTimerRef.current) {
        window.clearTimeout(transientTimerRef.current);
        transientTimerRef.current = 0;
      }
      if (cancelTransientDrawRef.current) {
        cancelTransientDrawRef.current();
        cancelTransientDrawRef.current = null;
      }
      renderOnceRef.current?.(true);
      resumeLoopIfPlaying();
    }
  }, [resumeLoopIfPlaying]);

  const jumpToSegment = useCallback(
    (targetIdx: number) => {
      const clampedIdx = clamp(targetIdx, 0, SEGMENTS.length - 1);
      const seg = SEGMENTS[clampedIdx];
      // Land cleanly inside a full-frame era view (past the 1.0s border sweep) so jumping never flashes a split border
      const targetTime = seg.kind === 'era' ? seg.startTime + 1.02 : seg.startTime;
      seekTo(targetTime);
      audioEngineRef.current?.playInteractionSfx(seg.id, undefined, 0.58);
    },
    [seekTo],
  );

  const handlePrevSegment = useCallback(() => {
    const current = evaluateTimeline(timeRef.current);
    // If more than 1.8s into current segment, jump to start of current segment; otherwise go to previous
    if (current.localTime > 1.8) {
      jumpToSegment(current.segmentIndex);
    } else {
      jumpToSegment(current.segmentIndex - 1);
    }
  }, [jumpToSegment]);

  const handleNextSegment = useCallback(() => {
    const current = evaluateTimeline(timeRef.current);
    jumpToSegment(current.segmentIndex + 1);
  }, [jumpToSegment]);

  const handleToggleFullscreen = useCallback(() => {
    const el = stageRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Progressive offscreen highlight-frame thumbnail capture using the single WebGL2 compositor:
  // - Fast micro-batches (3 eras per tick) when Outro or Stamp Directory needs them immediately
  // - Gentle 1-at-a-time idle pre-warming during playback so Outro opens with all 15 frames ready
  const needsAllThumbnailsNow = timeline.outroVisibility > 0.005 || directoryOpen;
  useEffect(() => {
    let cancelled = false;
    let timerId = 0;

    const pump = () => {
      if (cancelled) return;
      const comp = compositorRef.current;
      if (!comp) return;

      const currentCached = comp.getCachedThumbnails();
      const missingIndices: number[] = [];
      if (needsAllThumbnailsNow) {
        // Prioritize bottom-row stamps (15, 14, ...) visible during Stamp #16 zoom-in first
        for (let i = ERAS.length - 1; i >= 0; i--) {
          if (!currentCached[i]) missingIndices.push(i);
        }
      } else {
        for (let i = 0; i < ERAS.length; i++) {
          if (!currentCached[i]) missingIndices.push(i);
        }
      }

      if (missingIndices.length === 0) {
        setThumbnails((prev) => (prev.every(Boolean) ? prev : currentCached));
        return;
      }

      const batchSize = comp.isSoftwareGl ? 1 : needsAllThumbnailsNow ? 5 : 1;
      for (let b = 0; b < Math.min(batchSize, missingIndices.length); b++) {
        comp.captureEraThumbnail(missingIndices[b]);
      }

      const updated = comp.getCachedThumbnails();
      setThumbnails(updated);

      if (missingIndices.length > batchSize) {
        timerId = window.setTimeout(
          pump,
          needsAllThumbnailsNow ? (comp.isSoftwareGl ? 35 : 4) : 900,
        );
      }
    };

    timerId = window.setTimeout(pump, needsAllThumbnailsNow ? 0 : 700);
    return () => {
      cancelled = true;
      window.clearTimeout(timerId);
    };
  }, [needsAllThumbnailsNow]);

  // Global keyboard shortcuts (Space, ArrowLeft, ArrowRight, F, H, M)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (directoryOpen) return;

      if (e.code === 'Space') {
        e.preventDefault();
        togglePlay();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        handlePrevSegment();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        handleNextSegment();
      } else if (e.key === 'f' || e.key === 'F') {
        e.preventDefault();
        handleToggleFullscreen();
      } else if (e.key === 'h' || e.key === 'H') {
        e.preventDefault();
        setIsDockCollapsed((c) => !c);
      } else if (e.key === 'm' || e.key === 'M') {
        e.preventDefault();
        handleToggleMute();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [directoryOpen, togglePlay, handlePrevSegment, handleNextSegment, handleToggleFullscreen, handleToggleMute]);

  const isStageInteractive = isTimelineStageInteractive(timeline);

  const pumpPausedTransient = useCallback(() => {
    if (transientTimerRef.current) {
      window.clearTimeout(transientTimerRef.current);
      transientTimerRef.current = 0;
    }
    if (cancelTransientDrawRef.current) {
      cancelTransientDrawRef.current();
      cancelTransientDrawRef.current = null;
    }
    const step = () => {
      const comp = compositorRef.current;
      if (!comp || isPlayingRef.current) return;
      renderOnceRef.current?.(false);
      if (comp.hasActiveTransient()) {
        if (comp.isSoftwareGl) {
          cancelTransientDrawRef.current = comp.afterDraw(() => {
            cancelTransientDrawRef.current = null;
            step();
          });
        } else {
          transientTimerRef.current = window.setTimeout(step, 28);
        }
      } else {
        transientTimerRef.current = 0;
      }
    };
    step();
  }, []);

  const handleStagePointerMove = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const comp = compositorRef.current;
      if (!comp || !isStageInteractive) {
        if (stageCursor !== 'default') setStageCursor('default');
        return;
      }
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const outcome = comp.handlePointerMove(nx, ny, timeRef.current);
      if (outcome.cursor !== stageCursor) {
        setStageCursor(outcome.cursor);
      }
      if (outcome.devtoolsChanged) {
        setDevtoolsState(comp.getDevtoolsState());
      }

      if (!isPlayingRef.current) {
        const now = performance.now();
        const minGap = comp.isSoftwareGl ? 130 : 24;
        if (now - lastHoverRedrawRef.current >= minGap) {
          lastHoverRedrawRef.current = now;
          renderOnceRef.current?.(false);
        }
      }
    },
    [isStageInteractive, stageCursor],
  );

  const handleStagePointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const comp = compositorRef.current;
      if (!comp || !isStageInteractive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const outcome = comp.handlePointerDown(nx, ny, timeRef.current);
      if (outcome.dragging) {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore synthetic events without active pointerId
        }
      }
      if (outcome.devtoolsChanged) {
        setDevtoolsState(comp.getDevtoolsState());
      }
      if (outcome.changed && !isPlayingRef.current) {
        pumpPausedTransient();
      }
    },
    [isStageInteractive, pumpPausedTransient],
  );

  const handleStagePointerUp = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      const comp = compositorRef.current;
      if (!comp) return;
      if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
        try {
          e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
          // Ignore
        }
      }
      const outcome = comp.handlePointerUp();
      if (outcome.playSfx) {
        const activeSeg = evaluateTimeline(timeRef.current).segment.id;
        audioEngineRef.current?.playInteractionSfx(activeSeg, undefined, 0.95);
      }
      if (outcome.devtoolsChanged) {
        setDevtoolsState(comp.getDevtoolsState());
      }
      if (outcome.changed && !isPlayingRef.current) {
        pumpPausedTransient();
      }
    },
    [pumpPausedTransient],
  );

  const handleStagePointerLeave = useCallback(() => {
    const comp = compositorRef.current;
    if (!comp) return;
    comp.handlePointerLeave(timeRef.current);
    if (stageCursor !== 'default') {
      setStageCursor('default');
    }
    if (!isPlayingRef.current && isStageInteractive) {
      renderOnceRef.current?.(false);
    }
  }, [isStageInteractive, stageCursor]);

  const handleStageClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const comp = compositorRef.current;
      if (!comp || !isStageInteractive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const ny = (e.clientY - rect.top) / rect.height;
      const changed = comp.handleClick(nx, ny, timeRef.current);
      if (changed) {
        const activeSeg = evaluateTimeline(timeRef.current).segment.id;
        audioEngineRef.current?.playInteractionSfx(activeSeg, undefined, 0.8);
      }
      if (changed && !isPlayingRef.current) {
        pumpPausedTransient();
      }
    },
    [isStageInteractive, pumpPausedTransient],
  );

  const handleStageWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      const comp = compositorRef.current;
      if (!comp || !isStageInteractive) return;
      const rect = e.currentTarget.getBoundingClientRect();
      if (rect.width <= 0) return;
      const nx = (e.clientX - rect.left) / rect.width;
      const changed = comp.handleWheel(e.deltaY, nx, timeRef.current);
      if (changed) {
        const activeSeg = evaluateTimeline(timeRef.current).segment.id;
        audioEngineRef.current?.playInteractionSfx(activeSeg, undefined, 0.82);
        if (!isPlayingRef.current) {
          pumpPausedTransient();
        }
      }
    },
    [isStageInteractive, pumpPausedTransient],
  );

  const handleDevtoolsPanelAction = useCallback(
    (action: DevtoolsPanelAction) => {
      const comp = compositorRef.current;
      if (!comp) return;
      const next = comp.applyDevtoolsAction(action);
      setDevtoolsState(next);
      audioEngineRef.current?.playInteractionSfx('17-devtools', 'devtools-stretch', 0.65);
      if (!isPlayingRef.current) {
        pumpPausedTransient();
      }
    },
    [pumpPausedTransient],
  );

  return (
    <main
      ref={stageRef}
      data-testid="animation-stage"
      data-state={isPlaying ? 'playing' : 'paused'}
      data-segment={timeline.segment.id}
      data-time={timeline.clampedTime.toFixed(2)}
      className="relative w-screen h-screen overflow-hidden bg-[#181512]"
    >
      {/* Dedicated isolated mount container for the single WebGL2 master canvas */}
      <div
        ref={canvasMountRef}
        onPointerMove={handleStagePointerMove}
        onPointerDown={handleStagePointerDown}
        onPointerUp={handleStagePointerUp}
        onPointerCancel={handleStagePointerUp}
        onPointerLeave={handleStagePointerLeave}
        onClick={handleStageClick}
        onWheel={handleStageWheel}
        style={{ cursor: isStageInteractive ? stageCursor : 'default' }}
        className="fixed inset-0 z-0"
      />

      {/* Intro: Handcrafted Archival Watercolor Journal Title Page (0:00–0:05) */}
      <IntroOverlay timeline={timeline} />

      {/* Era 17: Live Browser Inspector Side Panel (synchronized to 16->17 border seam) */}
      <DevToolsOverlay
        timeline={timeline}
        devtoolsState={devtoolsState}
        onPanelAction={handleDevtoolsPanelAction}
      />

      {/* Outro: 6×3 Cross-Era Stamp Album (1:41–1:51) */}
      <OutroOverlay
        timeline={timeline}
        thumbnails={thumbnails}
        onJumpToEra={(eraIdx) => {
          jumpToSegment(eraIdx);
        }}
      />

      {/* Minimal Floating Collapsible Bottom Control Dock */}
      <ControlBar
        timeline={timeline}
        isPlaying={isPlaying}
        speed={speed}
        isMuted={isMuted}
        isFullscreen={isFullscreen}
        isCollapsed={isDockCollapsed}
        onTogglePlay={togglePlay}
        onSeek={seekTo}
        onPrevSegment={handlePrevSegment}
        onNextSegment={handleNextSegment}
        onChangeSpeed={setSpeed}
        onToggleMute={handleToggleMute}
        onOpenDirectory={() => setDirectoryOpen(true)}
        onToggleFullscreen={handleToggleFullscreen}
        onToggleCollapsed={() => setIsDockCollapsed((c) => !c)}
      />

      {/* 16-Stamp Quick-Jump Directory Modal */}
      <StampDirectoryModal
        open={directoryOpen}
        activeSegmentIndex={timeline.segmentIndex}
        thumbnails={thumbnails}
        onClose={() => setDirectoryOpen(false)}
        onSelectTime={(t) => seekTo(t)}
      />
    </main>
  );
}
