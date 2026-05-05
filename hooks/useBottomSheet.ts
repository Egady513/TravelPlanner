'use client';

import { useRef, useState, useCallback } from 'react';

export type SheetState = 'peek' | 'expanded' | 'hidden';

// Snap positions in pixels from bottom (peek) or top (expanded)
const DRAG_THRESHOLD = 60; // px to trigger a state change

interface UseBottomSheetReturn {
  state: SheetState;
  dragY: number;
  sheetRef: React.RefObject<HTMLDivElement>;
  handleDragStart: (e: React.TouchEvent) => void;
  handleDragMove: (e: React.TouchEvent) => void;
  handleDragEnd: (e: React.TouchEvent) => void;
  goTo: (state: SheetState) => void;
}

export function useBottomSheet(initialState: SheetState = 'peek'): UseBottomSheetReturn {
  const [state, setState] = useState<SheetState>(initialState);
  const [dragY, setDragY] = useState(0);
  const sheetRef = useRef<HTMLDivElement>(null);

  // Touch tracking refs — no re-renders during drag
  const touchStartY = useRef<number>(0);
  const currentDragY = useRef<number>(0);
  const rafId = useRef<number | null>(null);
  const isDragging = useRef(false);

  const goTo = useCallback((newState: SheetState) => {
    setState(newState);
    setDragY(0);
  }, []);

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

  const handleDragEnd = useCallback(
    (_e: React.TouchEvent) => {
      if (!isDragging.current) return;
      isDragging.current = false;

      if (rafId.current !== null) {
        cancelAnimationFrame(rafId.current);
        rafId.current = null;
      }

      const delta = currentDragY.current;

      // Determine next state based on current state + drag direction/magnitude
      let nextState: SheetState = state;

      if (state === 'peek') {
        if (delta < -DRAG_THRESHOLD) {
          // Dragged up from peek → expand
          nextState = 'expanded';
        } else if (delta > DRAG_THRESHOLD) {
          // Dragged down from peek → hide
          nextState = 'hidden';
        }
      } else if (state === 'expanded') {
        if (delta > DRAG_THRESHOLD) {
          // Dragged down from expanded → back to peek
          nextState = 'peek';
        }
      } else if (state === 'hidden') {
        if (delta < -DRAG_THRESHOLD) {
          // Dragged up from hidden → peek
          nextState = 'peek';
        }
      }

      // Snap to the target state (resets dragY)
      goTo(nextState);
    },
    [state, goTo]
  );

  return {
    state,
    dragY,
    sheetRef,
    handleDragStart,
    handleDragMove,
    handleDragEnd,
    goTo,
  };
}
