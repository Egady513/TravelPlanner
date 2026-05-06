'use client';

import { ChevronDown, ChevronUp } from 'lucide-react';
import type { SheetState } from '@/hooks/useBottomSheet';
import { useBottomSheet } from '@/hooks/useBottomSheet';

interface MobileBottomSheetProps {
  children: React.ReactNode;
  expandedContent: React.ReactNode;
  state: SheetState;
  onStateChange: (state: SheetState) => void;
}

// CSS transform strings for each snap state
// PEEK_HEIGHT must match the value in the sheet's height & content-area calculations
export const PEEK_HEIGHT = 190; // px visible above fold in peek state

function getTransform(state: SheetState, dragY: number): string {
  let base: string;
  switch (state) {
    case 'peek':
      // Push sheet down so only PEEK_HEIGHT px are visible
      base = `translateY(calc(100% - ${PEEK_HEIGHT}px))`;
      break;
    case 'expanded':
      // Natural position: sheet fills from bottom upward (65vh + PEEK_HEIGHT visible)
      base = 'translateY(0)';
      break;
    case 'hidden':
      // Fully off-screen below viewport
      base = 'translateY(100%)';
      break;
  }

  if (dragY === 0) return base;

  // Compose: apply base transform then the live drag offset
  const clampedDrag = Math.max(-window.innerHeight * 0.65, Math.min(window.innerHeight, dragY));
  return `${base} translateY(${clampedDrag}px)`;
}

export default function MobileBottomSheet({
  children,
  expandedContent,
  state,
  onStateChange,
}: MobileBottomSheetProps) {
  const {
    dragY,
    sheetRef,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
  } = useBottomSheet();

  const isDragging = dragY !== 0;
  const transform = getTransform(state, isDragging ? dragY : 0);
  const transition = isDragging
    ? 'none'
    : 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)';

  // Tap the handle to toggle between states
  const handleHandleTap = () => {
    if (state === 'peek') onStateChange('hidden');
    else if (state === 'expanded') onStateChange('peek');
    else if (state === 'hidden') onStateChange('peek');
  };

  return (
    <>
      {/* Invisible overlay above the sheet — passes pointer events to map */}
      <div
        className="fixed inset-0 z-30"
        style={{ pointerEvents: 'none' }}
        aria-hidden="true"
      />

      {/* FAB — only visible when sheet is hidden */}
      {state === 'hidden' && (
        <button
          className="fixed bottom-6 right-4 z-50 flex items-center gap-1 rounded-full bg-amber-500 px-4 py-2 text-sm font-semibold text-white shadow-lg active:scale-95 transition-transform"
          onClick={() => onStateChange('peek')}
          aria-label="Show days"
        >
          <ChevronUp size={16} />
          Days
        </button>
      )}

      {/* Bottom sheet — frosted glass panel */}
      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 z-40 flex flex-col rounded-t-2xl"
        style={{
          height: `calc(65vh + ${PEEK_HEIGHT}px)`,
          transform,
          transition,
          pointerEvents: 'auto',
          willChange: 'transform',
          background: 'rgba(248,250,252,0.94)',
          backdropFilter: 'blur(32px) saturate(180%)',
          WebkitBackdropFilter: 'blur(32px) saturate(180%)',
          borderTop: '1px solid rgba(255,255,255,0.7)',
          boxShadow: '0 -4px 40px rgba(0,0,0,0.14), 0 -1px 0 rgba(255,255,255,0.9) inset',
        }}
        onTouchStart={handleDragStart}
        onTouchMove={handleDragMove}
        onTouchEnd={() => handleDragEnd(state, onStateChange)}
        role="dialog"
        aria-label="Day list panel"
      >
        {/* Drag handle — tappable to collapse/expand */}
        <button
          className="flex flex-col items-center pt-2 pb-1 w-full cursor-pointer select-none transition-colors rounded-t-2xl active:bg-white/40"
          onClick={handleHandleTap}
          aria-label={state === 'expanded' ? 'Collapse panel' : state === 'peek' ? 'Dismiss panel' : 'Show panel'}
        >
          <div className="h-1 w-10 rounded-full" style={{ background: 'rgba(0,0,0,0.18)' }} />
          {state === 'peek' && (
            <ChevronDown size={15} className="mt-0.5" style={{ color: 'rgba(0,0,0,0.28)' }} />
          )}
          {state === 'expanded' && (
            <ChevronUp size={15} className="mt-0.5" style={{ color: 'rgba(0,0,0,0.28)' }} />
          )}
        </button>

        {/* Peek content — always rendered, hidden via opacity when expanded */}
        <div
          className="overflow-hidden"
          style={{
            height: PEEK_HEIGHT - 28, // peek snap height minus handle area (~28px)
            opacity: state === 'expanded' ? 0 : 1,
            transition: 'opacity 0.2s',
            pointerEvents: state === 'expanded' ? 'none' : 'auto',
          }}
        >
          {children}
        </div>

        {/* Expanded content — slides in when expanded */}
        <div
          className="flex-1 overflow-y-auto"
          style={{
            opacity: state === 'expanded' ? 1 : 0,
            transition: 'opacity 0.2s 0.1s',
            pointerEvents: state === 'expanded' ? 'auto' : 'none',
          }}
        >
          {expandedContent}
        </div>
      </div>
    </>
  );
}
