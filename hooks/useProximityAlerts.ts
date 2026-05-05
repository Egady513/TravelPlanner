'use client';

import { useCallback, useEffect, useState } from 'react';
import type { ResolvedGasStop } from '@/lib/useGasStations';

export interface ProximityAlert {
  id: string;
  message: string;
  severity: 'warning' | 'danger';
}

const ALERT_RADIUS_MILES = 20;
const SESSION_KEY = 'dismissed-gas-alerts';

function haversineDistanceMiles(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 3958.8;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const x =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x));
  return R * c;
}

function getDismissedIds(): Set<string> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return new Set();
    return new Set(JSON.parse(raw) as string[]);
  } catch {
    return new Set();
  }
}

function saveDismissedIds(ids: Set<string>): void {
  try {
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(Array.from(ids)));
  } catch {
    // sessionStorage not available — silently ignore
  }
}

export function useProximityAlerts(
  gpsPosition: { lat: number; lng: number } | null,
  gasStops: ResolvedGasStop[]
): {
  alerts: ProximityAlert[];
  dismissAlert: (id: string) => void;
} {
  const [dismissedIds, setDismissedIds] = useState<Set<string>>(() => getDismissedIds());

  // Derive active alerts from current position + gas stops
  const alerts: ProximityAlert[] = [];

  if (gpsPosition && gasStops.length > 0) {
    for (const stop of gasStops) {
      const coords = stop.resolvedStation?.coordinates ?? stop.coordinates;
      const distance = haversineDistanceMiles(gpsPosition, coords);

      if (distance <= ALERT_RADIUS_MILES) {
        const id = `${coords.lat.toFixed(4)},${coords.lng.toFixed(4)}`;

        if (!dismissedIds.has(id)) {
          const distRounded = Math.round(distance);
          const message = stop.isLimitedGasArea
            ? `⛽ Limited gas in ${distRounded} mi — ${stop.legLabel}`
            : `⛽ Gas in ${distRounded} mi — ${stop.legLabel}`;

          alerts.push({
            id,
            message,
            severity: stop.isLimitedGasArea ? 'danger' : 'warning',
          });
        }
      }
    }
  }

  const dismissAlert = useCallback((id: string) => {
    setDismissedIds(prev => {
      const next = new Set(prev);
      next.add(id);
      saveDismissedIds(next);
      return next;
    });
  }, []);

  // Persist dismissed IDs to sessionStorage whenever they change
  useEffect(() => {
    saveDismissedIds(dismissedIds);
  }, [dismissedIds]);

  return { alerts, dismissAlert };
}
