'use client';

import { useState } from 'react';
import type { SheetState } from '@/hooks/useBottomSheet';
import MobileBottomSheet from '@/components/MobileBottomSheet';

export default function MobileLayout() {
  const [sheetState, setSheetState] = useState<SheetState>('peek');

  return (
    <div className="fixed inset-0 md:hidden" style={{ touchAction: 'none' }}>
      {/* Map area — fills entire viewport; sheet overlays it */}
      <div className="absolute inset-0 bg-slate-100 flex items-center justify-center">
        <p className="text-gray-400 text-sm select-none">Map loads here</p>
      </div>

      {/* Bottom sheet — V10-4 will fill children, V10-5 will fill expandedContent */}
      <MobileBottomSheet
        state={sheetState}
        onStateChange={setSheetState}
        expandedContent={
          <div className="px-4 py-4">
            <p className="text-xs text-gray-400 italic">Full day list loads here (V10-5)</p>
          </div>
        }
      >
        <div className="px-4 py-2">
          <p className="text-xs text-gray-400 italic">Day cards load here (V10-4)</p>
        </div>
      </MobileBottomSheet>
    </div>
  );
}
