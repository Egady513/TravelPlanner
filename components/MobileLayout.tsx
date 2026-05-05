'use client';

import { useState } from 'react';
import type { SheetState } from '@/hooks/useBottomSheet';
import MobileBottomSheet from '@/components/MobileBottomSheet';
import MobileDayCard from '@/components/MobileDayCard';
import MobileDayDetail from '@/components/MobileDayDetail';

export default function MobileLayout() {
  const [sheetState, setSheetState] = useState<SheetState>('peek');

  return (
    <div className="fixed inset-0 md:hidden" style={{ touchAction: 'none' }}>
      {/* Map area — fills entire viewport; sheet overlays it */}
      <div className="absolute inset-0 bg-slate-100 flex items-center justify-center">
        <p className="text-gray-400 text-sm select-none">Map loads here</p>
      </div>

      {/* Bottom sheet — peek slot: MobileDayCard, expanded slot: V10-5 */}
      <MobileBottomSheet
        state={sheetState}
        onStateChange={setSheetState}
        expandedContent={
          <MobileDayDetail
            onCollapse={() => setSheetState('peek')}
            onAddActivity={() => setSheetState('peek')}
          />
        }
      >
        <MobileDayCard onExpand={() => setSheetState('expanded')} />
      </MobileBottomSheet>
    </div>
  );
}
