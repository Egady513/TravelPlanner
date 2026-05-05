'use client';

import { useEffect, useState } from 'react';

export interface GeoLocationState {
  position: { lat: number; lng: number } | null;
  error: string | null;
  isSupported: boolean;
}

export function useGeoLocation(): GeoLocationState {
  const isSupported = typeof navigator !== 'undefined' && 'geolocation' in navigator;

  const [position, setPosition] = useState<{ lat: number; lng: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isSupported) return;

    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        setPosition({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setError(null);
      },
      (err) => {
        setError(err.message);
      },
      { enableHighAccuracy: false, maximumAge: 30000, timeout: 10000 }
    );

    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [isSupported]);

  return { position, error, isSupported };
}
