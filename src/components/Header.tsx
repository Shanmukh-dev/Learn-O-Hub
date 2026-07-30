import React, { useState, useRef, useEffect } from 'react';
import { Flame, Zap, Heart, BookOpen, ChevronDown, CloudCheck, Clock, Bell } from 'lucide-react';
import { StudyGuide, UserProfile } from '../types';

interface HeaderProps {
  userProfile: UserProfile;
  activeGuide?: StudyGuide;
  guides: StudyGuide[];
  onSelectGuide: (guideId: string) => void;
  onOpenStreakInfo: () => void;
  isCloudSynced?: boolean;
  unreadNotificationsCount?: number;
  onOpenNotifications?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  userProfile,
  activeGuide,
  guides,
  onSelectGuide,
  onOpenStreakInfo,
  isCloudSynced = true,
  unreadNotificationsCount = 0,
  onOpenNotifications,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isPinned, setIsPinned] = useState(false);
  const closeTimerRef = useRef<NodeJS.Timeout | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Sort guides by last accessed / studied / created date and limit to 8
  const recentGuides = [...guides]
    .sort((a, b) => {
      const timeA = new Date(a.lastAccessedAt || a.lastStudiedAt || a.createdAt).getTime();
      const timeB = new Date(b.lastAccessedAt || b.lastStudiedAt || b.createdAt).getTime();
      return timeB - timeA;
    })
    .slice(0, 8);

  // Clean up timer on unmount
  useEffect(() => {
    return () => {
      if (closeTimerRef.current) clearTimeout(closeTimerRef.current);
    };
  }, []);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsPinned(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  const handleMouseEnter = () => {
    if (closeTimerRef.current) {
      clearTimeout(closeTimerRef.current);
      closeTimerRef.current = null;
    }
    setIsOpen(true);
  };

  const handleMouseLeave = () => {
    if (isPinned) return; // Remain open if user clicked button to lock open
    closeTimerRef.current = setTimeout(() => {
      setIsOpen(false);
    }, 350); // 350ms slight delay for smooth hover activation
  };

  const handleButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isOpen && isPinned) {
      setIsOpen(false);
      setIsPinned(false);
    } else {
      if (closeTimerRef.current) {
        clearTimeout(closeTimerRef.current);
        closeTimerRef.current = null;
      }
      setIsOpen(true);
      setIsPinned(true);
    }
  };

  const handleSelect = (guideId: string) => {
    onSelectGuide(guideId);
    setIsOpen(false);
    setIsPinned(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-white border-b-2 border-slate-200 px-4 py-3 sm:px-6 flex items-center justify-between shadow-xs">
      {/* Active Guide Selector Dropdown */}
      <div className="flex items-center gap-2">
        <div
          ref={dropdownRef}
          className="relative"
          onMouseEnter={handleMouseEnter}
          onMouseLeave={handleMouseLeave}
        >
          <button
            type="button"
            onClick={handleButtonClick}
            className={`flex items-center gap-2 px-3.5 py-1.5 border-2 rounded-2xl transition-all cursor-pointer select-none ${
              isOpen
                ? 'bg-emerald-50 border-emerald-500 ring-2 ring-emerald-200'
                : 'bg-slate-100 hover:bg-slate-200 border-slate-300'
            }`}
          >
            <BookOpen className="w-5 h-5 text-emerald-600 shrink-0" />
            <span className="font-extrabold text-slate-800 text-sm max-w-[140px] sm:max-w-[220px] truncate">
              {activeGuide ? activeGuide.title : 'Select Guide'}
            </span>
            <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${isOpen ? 'rotate-180 text-emerald-600' : ''}`} />
          </button>

          {/* Guide Selector Dropdown Menu */}
          {isOpen && (
            <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 bg-white rounded-2xl border-2 border-slate-200 shadow-2xl p-2 z-50 animate-in fade-in zoom-in-95 duration-100">
              <div className="px-3 py-2 text-[11px] font-black text-slate-400 uppercase tracking-wider flex items-center justify-between border-b border-slate-100 pb-2 mb-1">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-slate-400" />
                  Recently Accessed ({recentGuides.length}/8)
                </span>
                {isPinned && (
                  <span className="px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[9px] rounded-md font-bold">
                    Pinned
                  </span>
                )}
              </div>

              <div className="max-h-72 overflow-y-auto space-y-1 pr-0.5">
                {recentGuides.length === 0 ? (
                  <div className="p-4 text-xs text-slate-400 font-bold text-center">
                    No study guides created yet
                  </div>
                ) : (
                  recentGuides.map((g) => {
                    const isSelected = activeGuide?.id === g.id;
                    const percent =
                      g.totalLessons > 0
                        ? Math.round((g.completedLessons / g.totalLessons) * 100)
                        : 0;

                    return (
                      <button
                        key={g.id}
                        type="button"
                        onClick={() => handleSelect(g.id)}
                        className={`w-full text-left p-2.5 rounded-xl flex items-center justify-between transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-emerald-50 border-2 border-emerald-400 font-bold shadow-2xs'
                            : 'hover:bg-slate-50 border-2 border-transparent'
                        }`}
                      >
                        <div className="truncate mr-2">
                          <div className="text-xs font-black text-slate-800 truncate">
                            {g.title}
                          </div>
                          <div className="text-[11px] text-slate-500 flex items-center gap-2 mt-0.5 font-medium">
                            <span>{g.completedLessons}/{g.totalLessons} lessons</span>
                            <span className="text-emerald-600 font-extrabold">{percent}%</span>
                          </div>
                        </div>
                        {isSelected && (
                          <span className="text-[10px] px-2 py-0.5 bg-emerald-500 text-white rounded-full font-black shrink-0">
                            Active
                          </span>
                        )}
                      </button>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Gamification Counters: Notifications, Streak, XP, Hearts */}
      <div className="flex items-center gap-2 sm:gap-4">
        {/* Notifications Bell */}
        {onOpenNotifications && (
          <button
            onClick={onOpenNotifications}
            className="relative p-2 bg-slate-100 hover:bg-slate-200 border-2 border-slate-300 rounded-xl font-bold text-slate-700 transition-transform active:scale-95 cursor-pointer shadow-xs"
            title="Alerts & Group Study Notifications"
          >
            <Bell className="w-5 h-5 text-slate-700" />
            {unreadNotificationsCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 bg-rose-500 text-white font-black text-[10px] w-5 h-5 rounded-full flex items-center justify-center border-2 border-white shadow-xs animate-bounce">
                {unreadNotificationsCount}
              </span>
            )}
          </button>
        )}

        {/* Streak Button */}
        <button
          onClick={onOpenStreakInfo}
          className="flex items-center gap-1.5 px-3 py-1 bg-amber-50 hover:bg-amber-100 border-2 border-amber-300 rounded-xl font-black text-amber-600 transition-transform active:scale-95 cursor-pointer shadow-xs"
          title="Daily Streak"
        >
          <Flame className="w-5 h-5 text-amber-500 fill-amber-500 animate-pulse" />
          <span className="text-base font-extrabold">{userProfile.streakCount}</span>
        </button>

        {/* XP Counter */}
        <div
          className="flex items-center gap-1.5 px-3 py-1 bg-sky-50 border-2 border-sky-300 rounded-xl font-black text-sky-600 shadow-xs"
          title="Total XP Earned"
        >
          <Zap className="w-5 h-5 text-sky-500 fill-sky-500" />
          <span className="text-base font-extrabold">{userProfile.totalXp}</span>
        </div>

        {/* Hearts / Lives Counter */}
        <div
          className="flex items-center gap-1.5 px-3 py-1 bg-rose-50 border-2 border-rose-300 rounded-xl font-black text-rose-600 shadow-xs"
          title="Study Hearts"
        >
          <Heart className="w-5 h-5 text-rose-500 fill-rose-500" />
          <span className="text-base font-extrabold">
            {userProfile.hearts}/{userProfile.maxHearts}
          </span>
        </div>

        {/* Cloud Synced Indicator */}
        {isCloudSynced && (
          <div
            className="hidden sm:flex items-center gap-1 px-2.5 py-1 bg-emerald-50 border border-emerald-300 rounded-xl font-extrabold text-emerald-700 text-xs uppercase tracking-wider"
            title="Cloud Storage Active"
          >
            <CloudCheck className="w-4 h-4 text-emerald-600" />
            <span>Synced</span>
          </div>
        )}
      </div>
    </header>
  );
};
