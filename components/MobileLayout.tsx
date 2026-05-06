'use client';

import { useState, useEffect } from 'react';
import type { SheetState } from '@/hooks/useBottomSheet';
import type { ResolvedGasStop } from '@/lib/useGasStations';
import type { Activity } from '@/types';
import MobileBottomSheet from '@/components/MobileBottomSheet';
import MobileDayCard from '@/components/MobileDayCard';
import MobileDayDetail from '@/components/MobileDayDetail';
import MobileAddActivity from '@/components/MobileAddActivity';
import WarningBanner from '@/components/WarningBanner';
import TripMap from '@/components/Map';
import { useTrip } from '@/lib/store';
import { useProximityAlerts } from '@/hooks/useProximityAlerts';

export default function MobileLayout() {
  const [sheetState, setSheetState] = useState<SheetState>('peek');
  const [tripMode, setTripMode] = useState<'all' | 'remaining'>('all');
  const [gpsPosition, setGpsPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [showAddActivity, setShowAddActivity] = useState(false);
  const [editingActivity, setEditingActivity] = useState<Activity | null>(null);
  const [gasStops, setGasStops] = useState<ResolvedGasStop[]>([]);
  const { trip, setSelectedDay } = useTrip();
  const { alerts, dismissAlert } = useProximityAlerts(gpsPosition, gasStops);

  // Auto-advance to today's day on mount (date match first, then GPS proximity)
  useEffect(() => {
    if (!trip?.days.length) return;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayDay = trip.days.find(d => {
      if (!d.date) return false;
      const dd = new Date(d.date);
      dd.setHours(0, 0, 0, 0);
      return dd.getTime() === today.getTime();
    });
    if (todayDay) {
      setSelectedDay(todayDay.dayNumber);
    }
  // Only run once when the trip first loads
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trip?.id]);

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

  // Listen for gas stops resolved from Map.tsx
  useEffect(() => {
    const handler = (e: Event) => {
      const stops = (e as CustomEvent<{ stops: ResolvedGasStop[] }>).detail.stops;
      setGasStops(stops);
    };
    window.addEventListener('gas-stops-resolved', handler);
    return () => window.removeEventListener('gas-stops-resolved', handler);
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
    <div className="fixed inset-0 md:hidden">
      {/* Map fills entire viewport — sheet + controls overlay it from the bottom */}
      <div className="absolute inset-0">
        <TripMap />
      </div>

      {/* Gas proximity warning banners — floats above bottom sheet */}
      <WarningBanner alerts={alerts} onDismiss={dismissAlert} />

      {/* Bottom sheet — mode toggle lives inside the peek card */}
      <MobileBottomSheet
        state={sheetState}
        onStateChange={setSheetState}
        expandedContent={
          <MobileDayDetail
            onCollapse={() => setSheetState('peek')}
            onAddActivity={() => setShowAddActivity(true)}
            onEditActivity={(activity) => setEditingActivity(activity)}
          />
        }
      >
        <MobileDayCard
          onExpand={() => setSheetState('expanded')}
          mode={tripMode}
          onModeChange={handleModeChange}
          onCenterGPS={handleCenterGPS}
          hasGPS={gpsPosition !== null}
        />
      </MobileBottomSheet>

      {(showAddActivity || editingActivity !== null) && (
        <MobileAddActivity
          onClose={() => { setShowAddActivity(false); setEditingActivity(null); }}
          existingActivity={editingActivity ?? undefined}
        />
      )}
    </div>
  );
}
