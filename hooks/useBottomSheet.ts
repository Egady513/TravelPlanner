'use client';

import { useRef, useState, useCallback, useEffect } from 'react';

export type SheetState = 'peek' | 'expanded' | 'hidden';

// Snap positions in pixels from bottom (peek) or top (expanded)
const DRAG_THRESHOLD = 60; // px to trigger a state change

interface UseBottomSheetReturn {
  dragY: number;
  sheetRef: React.RefObject<HTMLDivElement>;
  handleDragStart: (e: React.TouchEvent) => void;
  handleDragMove: (e: React.TouchEvent) => void;
  handleDragEnd: (externalState: SheetState, onStateChange: (s: SheetState) => void) => void;
}

export function useBottomSheet(): UseBottomSheetReturn {
  const [dragY, setDragY] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Touch tracking refs — no re-renders during drag
  const touchStartY = useRef<number>(0);
  const currentDragY = useRef<number>(0);
  const rafId = useRef<number | null>(null);
  const isDragging = useRef(false);

  const handleDragStart = useCallback((e: React.TouchEvent) => {
    touchStartY.current = e.touches[0].clientY;
    currentDragY.current = 0;
    isDragging.current = true;
  }, []);

  const handleDragMove = useCallback((e: React.TouchEvent) => {
    if (!isDragging.current) return;

    const delta = e.touches[0].clientY - touchStartY.current;
    currentDragY.current = delta;

    // Cancel any pending RAF and schedule a new one
    if (rafId.current !== null) {
      cancelAnimationFrame(rafId.current);
    }
    rafId.current = requestAnimationFrame(() => {
      setDragY(currentDragY.current);
    });
  }, []);

  // handleDragEnd now receives the current authoritative state from the parent
  const handleDragEnd = useCallback(
    (externalState: SheetState, onStateChange: (s: SheetState) => void) => {
      if (!isDragging.current) return;
      isDragging.current = false;

      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }

      const delta = currentDragY.current;
      let nextState: SheetState = externalState;

      if (externalState === 'peek') {
        if (delta < -DRAG_THRESHOLD) nextState = 'expanded';
        else if (delta > DRAG_THRESHOLD) nextState = 'hidden';
      } else if (externalState === 'expanded') {
        if (delta > DRAG_THRESHOLD) nextState = 'peek';
      } else if (externalState === 'hidden') {
        if (delta < -DRAG_THRESHOLD) nextState = 'peek';
      }

      setDragY(0);
      onStateChange(nextState);
    },
    []
  );

  // Cleanup RAF on unmount
  useEffect(() => {
    return () => {
      if (rafId.current !== null) cancelAnimationFrame(rafId.current);
    };
  }, []);

  return {
    dragY,
    sheetRef,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
  };
}
