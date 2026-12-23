import { useCallback, useEffect, useRef, useState } from 'react';

interface StudioIntroProps {
  onComplete: () => void;
}

const STUDIO_TEXT = 'B&B STUDIO';
const LETTER_STAGGER_MS = 78;
const EXIT_FADE_START_MS = 3420;
const COMPLETE_MS = 4050;
const SKIP_FADE_MS = 220;

export function StudioIntro({ onComplete }: StudioIntroProps) {
  const [exiting, setExiting] = useState<'none' | 'auto' | 'skip'>('none');
  const finishedRef = useRef(false);
  const timersRef = useRef<number[]>([]);

  const finishImmediately = useCallback(() => {
    if (finishedRef.current) return;
    finishedRef.current = true;
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [];
    onComplete();
  }, [onComplete]);

  const handleSkip = useCallback(() => {
    if (finishedRef.current || exiting === 'skip') return;
    setExiting('skip');
    for (const id of timersRef.current) window.clearTimeout(id);
    timersRef.current = [window.setTimeout(finishImmediately, SKIP_FADE_MS)];
  }, [exiting, finishImmediately]);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReduced) {
      timersRef.current.push(window.setTimeout(finishImmediately, 350));
      return () => {
        for (const id of timersRef.current) window.clearTimeout(id);
      };
    }

    timersRef.current.push(
      window.setTimeout(() => setExiting('auto'), EXIT_FADE_START_MS),
      window.setTimeout(finishImmediately, COMPLETE_MS)
    );

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        handleSkip();
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.removeEventListener('keydown', onKeyDown, true);
      for (const id of timersRef.current) window.clearTimeout(id);
    };
  }, [finishImmediately, handleSkip]);

  let visibleIdx = 0;

  return (
    <div
      role="presentation"
      onClick={handleSkip}
      className={`fixed inset-0 z-50 flex cursor-pointer flex-col items-center justify-center overflow-hidden ${
        exiting === 'auto'
          ? 'bb-backdrop-exit'
          : exiting === 'skip'
          ? 'bb-backdrop-skip'
          : ''
      }`}
      style={{
        background:
          'radial-gradient(ellipse at center, #33395a 0%, #262b44 52%, #191522 100%)',
      }}
    >
      {/* Subtle warm ambient center vignette */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 50%, rgba(254, 174, 52, 0.14) 0%, rgba(254, 174, 52, 0) 46%)',
        }}
      />

      <div className="relative flex flex-col items-center justify-center gap-4 px-6">
        {/* Letter-by-letter animated studio title */}
        <h1
          dir="ltr"
          aria-label="B&B STUDIO"
          className="font-display flex items-center justify-center text-5xl leading-none tracking-[0.14em] text-[#fee761] sm:text-7xl md:text-8xl"
          style={{
            textShadow: '0 6px 0 #3f2631, 0 14px 32px rgba(15, 10, 20, 0.65)',
          }}
        >
          {STUDIO_TEXT.split('').map((char, idx) => {
            if (char === ' ') {
              return (
                <span key={`space-${idx}`} aria-hidden="true" className="inline-block w-5 sm:w-8 md:w-10" />
              );
            }
            const delayMs = visibleIdx * LETTER_STAGGER_MS;
            const isAmp = char === '&';
            visibleIdx += 1;
            return (
              <span
                key={`char-${idx}`}
                className={`bb-letter ${isAmp ? 'text-[#e84537]' : 'text-[#fee761]'}`}
                style={{
                  animationDelay: `${delayMs}ms`,
                }}
              >
                {char}
              </span>
            );
          })}
        </h1>

        {/* Hairline gold accent rule */}
        <div
          aria-hidden="true"
          className="bb-rule h-[3px] w-48 rounded-full sm:w-64"
          style={{
            background:
              'linear-gradient(90deg, rgba(254,231,97,0) 0%, #feae34 25%, #fee761 50%, #feae34 75%, rgba(254,231,97,0) 100%)',
          }}
        />

        {/* Quiet Persian subtitle fading in while wordmark rests in the center */}
        <p className="bb-caption text-sm font-semibold tracking-wide text-[#c0cbdc] sm:text-base">
          طراحی و توسعه B&amp;B STUDIO
        </p>
      </div>
    </div>
  );
}
