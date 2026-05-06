'use client';

import { useState } from 'react';
import { useTrip } from '@/lib/store';
import { Activity, Day, DrivingActivity, CampingSpot, ActivityType } from '@/types';
import ActivityIcon from '@/components/ActivityIcon';

const DAY_COLORS = [
  '#2563eb', '#7c3aed', '#0891b2', '#d97706',
  '#db2777', '#0f766e', '#4f46e5', '#b45309',
  '#be185d', '#0e7490',
];

interface MobileDayDetailProps {
  onCollapse: () => void;
  onAddActivity: () => void;
  onEditActivity: (activity: Activity) => void;
}

interface LodgingInfo {
  name: string;
  isContinuing: boolean;
  activityId: string;
  missingCoords: boolean;
}

function getLodgingInfo(day: Day): LodgingInfo | null {
  const continuingLodging = day.activities.find(
    a => a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (continuingLodging) {
    return {
      name: continuingLodging.name,
      isContinuing: true,
      activityId: continuingLodging.id,
      missingCoords: false,
    };
  }

  const candidates = day.activities.filter(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (candidates.length === 0) return null;

  const primary = candidates.find(
    a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false
  );
  const chosen = primary ?? candidates[0];

  const missingCoords =
    chosen.type === 'camping' &&
    chosen.coordinates.lat === 0 &&
    chosen.coordinates.lng === 0;

  return {
    name: chosen.name,
    isContinuing: false,
    activityId: chosen.id,
    missingCoords,
  };
}

function formatDate(date?: Date | string): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  }).format(d);
}

export default function MobileDayDetail({ onCollapse, onAddActivity, onEditActivity }: MobileDayDetailProps) {
  const { trip, selectedDay, setSelectedDay, removeActivity, setDayLocationLabel } = useTrip();
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');

  if (!trip || selectedDay === null) {
    return (
      <div className="px-4 py-6 text-center text-sm text-gray-400 italic">
        Select a day to see details
      </div>
    );
  }

  const day = trip.days.find(d => d.dayNumber === selectedDay);
  if (!day) {
    return (
      <div className="px-4 py-6 text-center text-sm text-gray-400 italic">
        Day not found
      </div>
    );
  }

  const accentColor = DAY_COLORS[(day.dayNumber - 1) % DAY_COLORS.length];
  const lodging = getLodgingInfo(day);

  // Exclude continuing-stay activities and the lodging already shown in the pill
  const listActivities = day.activities.filter(
    a => !a.isContinuingStay && a.id !== lodging?.activityId
  );

  const prevDay = trip.days.find(d => d.dayNumber === selectedDay - 1);
  const nextDay = trip.days.find(d => d.dayNumber === selectedDay + 1);

  return (
    <div className="flex flex-col h-full">
      {/* Header row */}
      <div className="flex items-center px-4 pt-3 pb-2 gap-3">
        {/* Left accent bar */}
        <div
          className="w-1 self-stretch rounded-full flex-shrink-0"
          style={{ backgroundColor: accentColor }}
        />

        <div className="flex-1 min-w-0">
          {/* DAY N · date */}
          <p className="text-xs font-semibold tracking-widest uppercase text-gray-400 leading-tight">
            Day {day.dayNumber}
            {day.date ? ` · ${formatDate(day.date)}` : ''}
          </p>

          {/* City name — tap to edit */}
          {(() => {
            const driving = day.activities.find(
              a => a.type === 'driving' && !a.isContinuingStay
            ) as DrivingActivity | undefined;
            const derivedLabel =
              day.locationLabel ||
              driving?.endLocation?.name ||
              day.lodgingActivity?.name ||
              day.activities.find(a => a.type !== 'driving' && !a.isContinuingStay)?.name ||
              day.activities.find(a => a.isContinuingStay)?.name ||
              '';
            const handleLabelTap = () => {
              setLabelDraft(derivedLabel);
              setIsEditingLabel(true);
            };
            const handleLabelSave = () => {
              setDayLocationLabel(day.dayNumber, labelDraft.trim());
              setIsEditingLabel(false);
            };
            return isEditingLabel ? (
              <input
                autoFocus
                value={labelDraft}
                onChange={e => setLabelDraft(e.target.value)}
                onBlur={handleLabelSave}
                onKeyDown={e => {
                  if (e.key === 'Enter') handleLabelSave();
                  if (e.key === 'Escape') setIsEditingLabel(false);
                }}
                onClick={e => e.stopPropagation()}
                className="w-full text-xl font-bold text-gray-900 border-b-2 border-blue-400 outline-none bg-transparent mt-0.5"
                placeholder="e.g. Tetons"
                style={{ color: accentColor }}
              />
            ) : (
              <p
                className="text-xl font-bold text-gray-900 mt-0.5 truncate cursor-pointer active:text-blue-600 transition-colors"
                onClick={handleLabelTap}
                title="Tap to rename"
              >
                {derivedLabel || <span className="text-gray-300 italic text-base font-normal">Tap to set location</span>}
                <span className="text-sm font-normal text-gray-300 ml-1.5">✏️</span>
              </p>
            );
          })()}
        </div>

        {/* Collapse back to map — clear 44px touch target */}
        <button
          onClick={onCollapse}
          className="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full text-gray-400 hover:text-gray-700 hover:bg-gray-100 active:bg-gray-200 transition-colors"
          aria-label="Back to map"
        >
          <span className="text-lg leading-none">⌄</span>
        </button>
      </div>

      {/* Lodging pill */}
      <div className="px-4 pb-2">
        {lodging ? (
          <div className="flex items-center gap-1.5 text-xs text-indigo-600 bg-indigo-50 rounded-lg px-3 py-2">
            <span className="flex-shrink-0">
              {lodging.name.toLowerCase().includes('camp') ? '⛺' : '🏨'}
            </span>
            <span className="font-medium truncate">
              Staying At: {lodging.name}
            </span>
            {lodging.isContinuing && (
              <span className="ml-auto flex-shrink-0 text-indigo-400 font-normal">(cont.)</span>
            )}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs bg-red-50 rounded-lg px-3 py-2 border border-red-200">
            <span className="flex-shrink-0">🏕️</span>
            <span className="font-bold text-red-600 tracking-wide">MISSING LODGING</span>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-4 border-t border-gray-100" />

      {/* Activity list — scrollable */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1">
        {listActivities.length === 0 ? (
          <p className="text-sm text-gray-300 italic text-center py-8">
            No activities yet — tap &ldquo;+ Add Activity&rdquo; below
          </p>
        ) : (
          listActivities.map(activity => (
            <div
              key={activity.id}
              className="flex items-center gap-3 rounded-xl px-3 bg-gray-50 active:bg-gray-100 transition-colors cursor-pointer"
              style={{ minHeight: '52px' }}
              onClick={() => onEditActivity(activity)}
              role="button"
              aria-label={`Edit ${activity.name}`}
            >
              {/* Icon */}
              <span className="flex-shrink-0">
                <ActivityIcon type={activity.type as ActivityType} size={18} />
              </span>

              {/* Name + times */}
              <div className="flex-1 min-w-0">
                <p className="font-medium text-gray-900 text-sm truncate">
                  {activity.name}
                </p>
                {activity.type === 'driving' && (
                  (activity as DrivingActivity).departureTime || (activity as DrivingActivity).arrivalTime
                ) && (
                  <p className="text-xs text-gray-400">
                    🕐 {(activity as DrivingActivity).departureTime ?? '?'}
                    {(activity as DrivingActivity).arrivalTime &&
                      ` → ${(activity as DrivingActivity).arrivalTime}`}
                  </p>
                )}
                {activity.notes && (
                  <p className="text-xs text-gray-400 truncate">{activity.notes}</p>
                )}
              </div>

              {/* Edit hint */}
              <span className="flex-shrink-0 text-gray-300 text-xs mr-1">✏️</span>

              {/* Remove button — stop propagation so it doesn't trigger edit */}
              <button
                onClick={(e) => { e.stopPropagation(); removeActivity(activity.id); }}
                className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-gray-300 hover:text-red-500 hover:bg-red-50 active:bg-red-100 transition-colors"
                aria-label={`Remove ${activity.name}`}
              >
                ✕
              </button>
            </div>
          ))
        )}
      </div>

      {/* Add Activity button */}
      <div className="px-4 pb-3 pt-2">
        <button
          onClick={onAddActivity}
          className="w-full bg-amber-500 hover:bg-amber-600 active:bg-amber-700 text-white font-semibold rounded-xl transition-colors"
          style={{ height: '52px' }}
        >
          + Add Activity
        </button>
      </div>

      {/* Day navigation */}
      <div className="flex items-center justify-between px-4 pb-4">
        {prevDay ? (
          <button
            onClick={() => setSelectedDay(prevDay.dayNumber)}
            className="text-sm text-gray-500 hover:text-gray-700 active:text-gray-900 py-2 px-3 -mx-1 rounded-lg transition-colors"
          >
            ◀ Day {prevDay.dayNumber}
          </button>
        ) : (
          <span />
        )}

        {nextDay ? (
          <button
            onClick={() => setSelectedDay(nextDay.dayNumber)}
            className="text-sm text-gray-500 hover:text-gray-700 active:text-gray-900 py-2 px-3 -mx-1 rounded-lg transition-colors"
          >
            Day {nextDay.dayNumber} ▶
          </button>
        ) : (
          <span />
        )}
      </div>
    </div>
  );
}
