'use client';

import { useEffect, useRef } from 'react';
import type { Activity } from '@/types';
import AddActivityForm from '@/components/AddActivityForm';

interface MobileAddActivityProps {
  onClose: () => void;
  existingActivity?: Activity;
}

export default function MobileAddActivity({ onClose, existingActivity }: MobileAddActivityProps) {
  const sheetRef = useRef<HTMLDivElement>(null);

  // Prevent body scroll while sheet is open
  useEffect(() => {
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = '';
    };
  }, []);

  // Close on backdrop click
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      onClose();
    }
  };

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 z-[60] bg-black/40"
        onClick={handleBackdropClick}
        aria-hidden="true"
      />

      {/* Bottom action sheet */}
      <div
        ref={sheetRef}
        className="fixed bottom-0 left-0 right-0 z-[61] bg-white rounded-t-2xl shadow-2xl"
        style={{
          // dvh shrinks when mobile keyboard is open, keeping form above keyboard
          maxHeight: 'min(90dvh, 90vh)',
          overflowY: 'auto',
          overscrollBehavior: 'contain',
          paddingBottom: 'env(safe-area-inset-bottom)',
          animation: 'slideUpSheet 0.3s cubic-bezier(0.32, 0.72, 0, 1)',
        }}
        role="dialog"
        aria-modal="true"
        aria-label={existingActivity ? 'Edit Activity' : 'Add Activity'}
      >
        {/* Drag handle */}
        <div
          className="flex items-center justify-center pt-2 pb-1 cursor-grab active:cursor-grabbing select-none"
          aria-hidden="true"
        >
          <div className="h-1 w-9 rounded-full bg-gray-300" />
        </div>

        {/* Form content */}
        <div className="px-1 pb-2">
          <AddActivityForm existingActivity={existingActivity} onClose={onClose} />
        </div>
      </div>

      <style jsx global>{`
        @keyframes slideUpSheet {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0);
          }
        }
      `}</style>
    </>
  );
}
