'use client';

import { useState, useEffect } from 'react';
import type { SheetState } from '@/hooks/useBottomSheet';
import MobileBottomSheet from '@/components/MobileBottomSheet';
import MobileDayCard from '@/components/MobileDayCard';
import MobileDayDetail from '@/components/MobileDayDetail';
import MobileTopBar from '@/components/MobileTopBar';
import MobileAddActivity from '@/components/MobileAddActivity';
import { useTrip } from '@/lib/store';

export default function MobileLayout() {
  const [sheetState, setSheetState] = useState<SheetState>('peek');
  const [tripMode, setTripMode] = useState<'all' | 'remaining'>('all');
  const [gpsPosition, setGpsPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const { trip } = useTrip();

  // Watch GPS position
  useEffect(() => {
    if (!navigator.geolocation) return;
    const watchId = navigator.geolocation.watchPosition(
      (pos) => setGpsPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      () => {}, // silent fail
      { enableHighAccuracy: false, maximumAge: 30000 }
    );
    return () => navigator.geolocation.clearWatch(watchId);
  }, []);

  // Dispatch center-GPS event to Map.tsx
  const handleCenterGPS = () => {
    if (!gpsPosition) return;
    window.dispatchEvent(new CustomEvent('mobile-center-gps', { detail: gpsPosition }));
  };

  // Dispatch trip-mode-change event to Map.tsx
  const handleModeChange = (mode: 'all' | 'remaining') => {
    setTripMode(mode);

    let pastDayNumbers: number[] = [];

    if (mode === 'remaining' && gpsPosition && trip) {
      // Find the day whose center coordinates are closest to GPS position
      let closestDayNumber = -1;
      let closestDist = Infinity;

      trip.days.forEach(day => {
        const acts = (day.activities ?? []).filter(
          a => a.coordinates && (a.coordinates.lat !== 0 || a.coordinates.lng !== 0)
        );
        if (acts.length === 0) return;

        // Use centroid of day's activities
        const avgLat = acts.reduce((sum, a) => sum + a.coordinates.lat, 0) / acts.length;
        const avgLng = acts.reduce((sum, a) => sum + a.coordinates.lng, 0) / acts.length;

        // Haversine distance in km
        const R = 6371;
        const dLat = ((avgLat - gpsPosition.lat) * Math.PI) / 180;
        const dLng = ((avgLng - gpsPosition.lng) * Math.PI) / 180;
        const a =
          Math.sin(dLat / 2) * Math.sin(dLat / 2) +
          Math.cos((gpsPosition.lat * Math.PI) / 180) *
            Math.cos((avgLat * Math.PI) / 180) *
            Math.sin(dLng / 2) *
            Math.sin(dLng / 2);
        const dist = R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

        if (dist < closestDist) {
          closestDist = dist;
          closestDayNumber = day.dayNumber;
        }
      });

      if (closestDayNumber > 0) {
        // All days before the closest (current) day are "past"
        pastDayNumbers = trip.days
          .filter(d => d.dayNumber < closestDayNumber)
          .map(d => d.dayNumber);
      }
    }

    window.dispatchEvent(
      new CustomEvent('mobile-trip-mode-change', {
        detail: { mode, pastDayNumbers },
      })
    );
  };

  return (
    <div className="fixed inset-0 md:hidden" style={{ touchAction: 'none' }}>
      {/* Top floating bar */}
      <MobileTopBar
        mode={tripMode}
        onModeChange={handleModeChange}
        onCenterGPS={handleCenterGPS}
        hasGPS={gpsPosition !== null}
      />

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
            onAddActivity={() => setShowAddActivity(true)}
          />
        }
      >
        <MobileDayCard onExpand={() => setSheetState('expanded')} />
      </MobileBottomSheet>

      {showAddActivity && (
        <MobileAddActivity onClose={() => setShowAddActivity(false)} />
      )}
    </div>
  );
}
