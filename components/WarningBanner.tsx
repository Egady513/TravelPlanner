'use client';

import { useState } from 'react';
import type { ProximityAlert } from '@/hooks/useProximityAlerts';
import { PEEK_HEIGHT } from '@/components/MobileBottomSheet';

interface WarningBannerProps {
  alerts: ProximityAlert[];
  onDismiss: (id: string) => void;
}

export default function WarningBanner({ alerts, onDismiss }: WarningBannerProps) {
  const [expanded, setExpanded] = useState(false);

  if (alerts.length === 0) return null;

  const MAX_VISIBLE = 2;
  const overflow = alerts.length > MAX_VISIBLE;
  const visibleAlerts = overflow && !expanded ? alerts.slice(0, MAX_VISIBLE) : alerts;

  return (
    <div
      className="fixed left-0 right-0 z-40 flex flex-col gap-1.5 px-3"
      style={{ bottom: `${PEEK_HEIGHT + 8}px` }}
    >
      {visibleAlerts.map(alert => (
        <div
          key={alert.id}
          className={`flex items-center justify-between w-full px-4 py-2.5 rounded-full shadow-lg text-white text-sm font-medium transition-all duration-200 animate-in slide-in-from-bottom-2 ${
            alert.severity === 'danger' ? 'bg-red-600' : 'bg-amber-500'
          }`}
        >
          <span className="flex-1 mr-2 truncate">{alert.message}</span>
          <button
            onClick={() => onDismiss(alert.id)}
            className="flex-shrink-0 text-white/80 hover:text-white text-lg leading-none ml-1"
            aria-label="Dismiss"
          >
            ×
          </button>
        </div>
      ))}

      {overflow && !expanded && (
        <button
          onClick={() => setExpanded(true)}
          className="self-start bg-amber-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-md"
        >
          ⛽ {alerts.length - MAX_VISIBLE} more warning{alerts.length - MAX_VISIBLE > 1 ? 's' : ''} ahead →
        </button>
      )}

      {overflow && expanded && (
        <button
          onClick={() => setExpanded(false)}
          className="self-start bg-gray-500 text-white text-xs font-semibold px-3 py-1.5 rounded-full shadow-md"
        >
          Show less ↑
        </button>
      )}
    </div>
  );
}
