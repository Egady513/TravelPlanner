'use client';

import { useState, useRef } from 'react';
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
    return { name: continuingLodging.name, isContinuing: true, activityId: continuingLodging.id, missingCoords: false };
  }
  const candidates = day.activities.filter(
    a => !a.isContinuingStay && (a.type === 'hotel' || a.type === 'camping')
  );
  if (candidates.length === 0) return null;
  const primary = candidates.find(a => a.type === 'camping' && (a as CampingSpot).isPrimary !== false);
  const chosen = primary ?? candidates[0];
  const missingCoords = chosen.type === 'camping' && chosen.coordinates.lat === 0 && chosen.coordinates.lng === 0;
  return { name: chosen.name, isContinuing: false, activityId: chosen.id, missingCoords };
}

function formatDate(date?: Date | string): string {
  if (!date) return '';
  const d = date instanceof Date ? date : new Date(date);
  if (isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-US', { weekday: 'short', month: 'short', day: 'numeric' }).format(d);
}

const LONG_PRESS_MS = 500;

export default function MobileDayDetail({ onCollapse, onAddActivity, onEditActivity }: MobileDayDetailProps) {
  const { trip, selectedDay, setSelectedDay, removeActivity, setDayLocationLabel, reorderActivities } = useTrip();
  const [isEditingLabel, setIsEditingLabel] = useState(false);
  const [labelDraft, setLabelDraft] = useState('');
  // Reorder mode: shows ↑↓ buttons next to each activity row
  const [reorderMode, setReorderMode] = useState(false);
  const longPressTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  if (!trip || selectedDay === null) {
    return <div className="px-4 py-6 text-center text-sm text-gray-400 italic">Select a day to see details</div>;
  }

  const day = trip.days.find(d => d.dayNumber === selectedDay);
  if (!day) {
    return <div className="px-4 py-6 text-center text-sm text-gray-400 italic">Day not found</div>;
  }

  const accentColor = DAY_COLORS[(day.dayNumber - 1) % DAY_COLORS.length];
  const lodging = getLodgingInfo(day);

  const listActivities = day.activities.filter(
    a => !a.isContinuingStay && a.id !== lodging?.activityId
  );

  const prevDay = trip.days.find(d => d.dayNumber === selectedDay - 1);
  const nextDay = trip.days.find(d => d.dayNumber === selectedDay + 1);

  // Move an activity up or down in the list
  const moveActivity = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= listActivities.length) return;

    // Build the full reordered activities array for the day
    const allActivities = [...day.activities];
    // Find actual indices in allActivities
    const actId = listActivities[index].id;
    const targetId = listActivities[targetIndex].id;
    const aIdx = allActivities.findIndex(a => a.id === actId);
    const bIdx = allActivities.findIndex(a => a.id === targetId);
    if (aIdx === -1 || bIdx === -1) return;
    [allActivities[aIdx], allActivities[bIdx]] = [allActivities[bIdx], allActivities[aIdx]];
    reorderActivities(day.dayNumber, allActivities);
  };

  // Long-press to enter reorder mode
  const onActivityLongPressStart = () => {
    longPressTimer.current = setTimeout(() => setReorderMode(true), LONG_PRESS_MS);
  };
  const onActivityLongPressEnd = () => {
    if (longPressTimer.current) { clearTimeout(longPressTimer.current); longPressTimer.current = null; }
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header row */}
      <div className="flex items-center px-4 pt-3 pb-2 gap-3">
        {/* Left accent bar — glass-tinted */}
        <div
          className="w-1 self-stretch rounded-full flex-shrink-0"
          style={{ background: `linear-gradient(180deg, ${accentColor}, ${accentColor}66)` }}
        />

        <div className="flex-1 min-w-0">
          <p className="text-xs font-semibold tracking-widest uppercase leading-tight"
            style={{ color: accentColor }}>
            {day.date ? formatDate(day.date) : ''}
          </p>

          {/* City name — tap to edit */}
          {(() => {
            const driving = day.activities.find(a => a.type === 'driving' && !a.isContinuingStay) as DrivingActivity | undefined;
            const derivedLabel =
              day.locationLabel ||
              driving?.endLocation?.name ||
              day.lodgingActivity?.name ||
              day.activities.find(a => a.type !== 'driving' && !a.isContinuingStay)?.name ||
              day.activities.find(a => a.isContinuingStay)?.name ||
              '';
            const handleLabelTap = () => { setLabelDraft(derivedLabel); setIsEditingLabel(true); };
            const handleLabelSave = () => { setDayLocationLabel(day.dayNumber, labelDraft.trim()); setIsEditingLabel(false); };
            return isEditingLabel ? (
              <input
                autoFocus
                value={labelDraft}
                onChange={e => setLabelDraft(e.target.value)}
                onBlur={handleLabelSave}
                onKeyDown={e => { if (e.key === 'Enter') handleLabelSave(); if (e.key === 'Escape') setIsEditingLabel(false); }}
                onClick={e => e.stopPropagation()}
                className="w-full text-xl font-bold border-b-2 outline-none bg-transparent mt-0.5"
                style={{ borderColor: accentColor, color: accentColor }}
                placeholder="e.g. Tetons"
              />
            ) : (
              <p
                className="text-xl font-bold text-gray-900 mt-0.5 truncate cursor-pointer active:opacity-70 transition-opacity"
                onClick={handleLabelTap}
              >
                {derivedLabel || <span className="text-gray-300 italic text-base font-normal">Tap to set location</span>}
                <span className="text-sm font-normal text-gray-300 ml-1">✏️</span>
              </p>
            );
          })()}
        </div>

        {/* Collapse button */}
        <button
          onClick={onCollapse}
          className="flex-shrink-0 w-11 h-11 flex items-center justify-center rounded-full transition-colors active:bg-white/60"
          style={{ color: 'rgba(0,0,0,0.35)' }}
          aria-label="Back to map"
        >
          <span className="text-lg leading-none">⌄</span>
        </button>
      </div>

      {/* Lodging pill */}
      <div className="px-4 pb-2">
        {lodging ? (
          <div className="flex items-center gap-1.5 text-xs text-indigo-700 rounded-xl px-3 py-2"
            style={{ background: 'rgba(99,102,241,0.09)', border: '1px solid rgba(99,102,241,0.16)' }}>
            <span className="flex-shrink-0">{lodging.name.toLowerCase().includes('camp') ? '⛺' : '🏨'}</span>
            <span className="font-medium truncate">Staying At: {lodging.name}</span>
            {lodging.isContinuing && <span className="ml-auto flex-shrink-0 text-indigo-400 font-normal">(cont.)</span>}
          </div>
        ) : (
          <div className="flex items-center gap-1.5 text-xs rounded-xl px-3 py-2"
            style={{ background: 'rgba(239,68,68,0.07)', border: '1px solid rgba(239,68,68,0.18)' }}>
            <span className="flex-shrink-0">🏕️</span>
            <span className="font-bold text-red-600 tracking-wide">MISSING LODGING</span>
          </div>
        )}
      </div>

      {/* Divider */}
      <div className="mx-4 border-t" style={{ borderColor: 'rgba(0,0,0,0.07)' }} />

      {/* Reorder mode toggle hint */}
      {listActivities.length > 1 && (
        <div className="px-4 pt-1.5 pb-0.5 flex items-center justify-between">
          <span className="text-xs text-gray-400">
            {reorderMode ? 'Tap ↑↓ to reorder' : 'Long-press an activity to reorder'}
          </span>
          {reorderMode && (
            <button
              onClick={() => setReorderMode(false)}
              className="text-xs text-blue-500 font-semibold active:opacity-70"
            >
              Done
            </button>
          )}
        </div>
      )}

      {/* Activity list */}
      <div className="flex-1 overflow-y-auto px-4 py-2 space-y-1.5">
        {listActivities.length === 0 ? (
          <p className="text-sm text-gray-300 italic text-center py-8">
            No activities yet — tap &ldquo;+ Add Activity&rdquo; below
          </p>
        ) : (
          listActivities.map((activity, idx) => (
            <div
              key={activity.id}
              className="flex items-center gap-3 rounded-2xl px-3 transition-colors cursor-pointer"
              style={{
                minHeight: '52px',
                background: 'rgba(255,255,255,0.7)',
                border: '1px solid rgba(255,255,255,0.5)',
                boxShadow: '0 1px 4px rgba(0,0,0,0.05)',
                backdropFilter: 'blur(8px)',
                WebkitBackdropFilter: 'blur(8px)',
              }}
              onClick={() => !reorderMode && onEditActivity(activity)}
              onTouchStart={onActivityLongPressStart}
              onTouchEnd={onActivityLongPressEnd}
              onTouchCancel={onActivityLongPressEnd}
              role="button"
              aria-label={reorderMode ? `Reorder ${activity.name}` : `Edit ${activity.name}`}
            >
              {/* Icon */}
              <span className="flex-shrink-0">
                <ActivityIcon type={activity.type as ActivityType} size={18} />
              </span>

              {/* Name + times */}
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-gray-900 text-sm truncate">{activity.name}</p>
                {activity.type === 'driving' && (
                  (activity as DrivingActivity).departureTime || (activity as DrivingActivity).arrivalTime
                ) && (
                  <p className="text-xs text-gray-400">
                    🕐 {(activity as DrivingActivity).departureTime ?? '?'}
                    {(activity as DrivingActivity).arrivalTime && ` → ${(activity as DrivingActivity).arrivalTime}`}
                  </p>
                )}
                {activity.notes && <p className="text-xs text-gray-400 truncate">{activity.notes}</p>}
              </div>

              {/* Reorder mode: ↑↓ buttons */}
              {reorderMode ? (
                <div className="flex flex-col gap-0.5 flex-shrink-0">
                  <button
                    onClick={(e) => { e.stopPropagation(); moveActivity(idx, 'up'); }}
                    disabled={idx === 0}
                    className="w-8 h-7 flex items-center justify-center rounded-lg text-sm transition-colors disabled:opacity-25"
                    style={{ background: 'rgba(59,130,246,0.10)', color: '#3b82f6' }}
                    aria-label="Move up"
                  >↑</button>
                  <button
                    onClick={(e) => { e.stopPropagation(); moveActivity(idx, 'down'); }}
                    disabled={idx === listActivities.length - 1}
                    className="w-8 h-7 flex items-center justify-center rounded-lg text-sm transition-colors disabled:opacity-25"
                    style={{ background: 'rgba(59,130,246,0.10)', color: '#3b82f6' }}
                    aria-label="Move down"
                  >↓</button>
                </div>
              ) : (
                <>
                  <span className="flex-shrink-0 text-gray-300 text-xs mr-1">✏️</span>
                  <button
                    onClick={(e) => { e.stopPropagation(); removeActivity(activity.id); }}
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-full text-gray-300 hover:text-red-500 hover:bg-red-50 active:bg-red-100 transition-colors"
                    aria-label={`Remove ${activity.name}`}
                  >✕</button>
                </>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add Activity button */}
      <div className="px-4 pb-3 pt-2">
        <button
          onClick={onAddActivity}
          className="w-full text-white font-semibold rounded-2xl transition-colors active:opacity-90"
          style={{
            height: '52px',
            background: 'linear-gradient(135deg, #f59e0b, #d97706)',
            boxShadow: '0 4px 16px rgba(217,119,6,0.35)',
          }}
        >
          + Add Activity
        </button>
      </div>

      {/* Day navigation */}
      <div className="flex items-center justify-between px-4 pb-4">
        {prevDay ? (
          <button
            onClick={() => setSelectedDay(prevDay.dayNumber)}
            className="text-sm text-gray-500 active:text-gray-900 py-2 px-3 -mx-1 rounded-xl transition-colors active:bg-white/50 truncate max-w-[45%] text-left"
          >
            ◀ {prevDay.date ? formatDate(prevDay.date) : (prevDay.locationLabel || '…')}
          </button>
        ) : <span />}
        {nextDay ? (
          <button
            onClick={() => setSelectedDay(nextDay.dayNumber)}
            className="text-sm text-gray-500 active:text-gray-900 py-2 px-3 -mx-1 rounded-xl transition-colors active:bg-white/50 truncate max-w-[45%] text-right"
          >
            {nextDay.date ? formatDate(nextDay.date) : (nextDay.locationLabel || '…')} ▶
          </button>
        ) : <span />}
      </div>
    </div>
  );
}
