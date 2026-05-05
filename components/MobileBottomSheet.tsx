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
const PEEK_HEIGHT = 170; // px visible above fold in peek state (extra 30px vs 140 accommodates toggle strip)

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
  // We clamp drag to avoid over-pulling past the snap limits
  const clampedDrag = Math.max(-window.innerHeight * 0.65, Math.min(window.innerHeight, dragY));
  return `${base} translateY(${clampedDrag}px)`;
}

export default function MobileBottomSheet({
  children,
  expandedContent,
  state,
  onStateChange,
}: MobileBottomSheetProps) {
  // We use the hook internally to manage drag; parent owns state via props.
  const {
    dragY,
    sheetRef,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    goTo,
  } = useBottomSheet(state);

  // Sync goTo calls out to the parent
  const handleGoTo = (newState: SheetState) => {
    goTo(newState);
    onStateChange(newState);
  };

  const isDragging = dragY !== 0;
  const transform = getTransform(state, isDragging ? dragY : 0);
  const transition = isDragging
    ? 'none'
    : 'transform 0.3s cubic-bezier(0.32, 0.72, 0, 1)';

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
          onClick={() => handleGoTo('peek')}
          aria-label="Show days"
        >
          <ChevronUp size={16} />
          Days
        </button>
      )}

      {/* Bottom sheet */}
      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 z-40 flex flex-col rounded-t-2xl bg-white shadow-2xl"
        style={{
          // Sheet height: tall enough to contain all content when expanded
          height: `calc(65vh + ${PEEK_HEIGHT}px)`,
          transform,
          transition,
          // Only the sheet itself captures pointer events, not the space above it
          pointerEvents: 'auto',
          willChange: 'transform',
        }}
        onTouchStart={(e) => {
          // Store start position for drag delta calculation
          if (sheetRef.current) {
            sheetRef.current.dataset.touchStartY = String(e.touches[0].clientY);
          }
          handleDragStart(e);
        }}
        onTouchMove={handleDragMove}
        onTouchEnd={(e) => {
          if (sheetRef.current) {
            sheetRef.current.dataset.touchEndY = String(e.changedTouches[0].clientY);
          }
          // Run hook's drag end (snaps internal state)
          handleDragEnd(e);
          // Derive final state and notify parent
          const startY = parseFloat(sheetRef.current?.dataset.touchStartY ?? '0');
          const endY = parseFloat(sheetRef.current?.dataset.touchEndY ?? '0');
          const delta = endY - startY;
          let next: SheetState = state;
          if (state === 'peek') {
            if (delta < -60) next = 'expanded';
            else if (delta > 60) next = 'hidden';
          } else if (state === 'expanded') {
            if (delta > 60) next = 'peek';
          } else if (state === 'hidden') {
            if (delta < -60) next = 'peek';
          }
          onStateChange(next);
        }}
        role="dialog"
        aria-label="Day list panel"
      >
        {/* Drag handle */}
        <div
          className="flex flex-col items-center pt-2 pb-1 cursor-grab active:cursor-grabbing select-none"
          aria-hidden="true"
        >
          <div className="h-1 w-9 rounded-full bg-gray-300" />
          {state === 'peek' && (
            <ChevronDown size={16} className="mt-0.5 text-gray-400" />
          )}
          {state === 'expanded' && (
            <ChevronUp size={16} className="mt-0.5 text-gray-400" />
          )}
        </div>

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
