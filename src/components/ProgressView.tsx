import React from 'react';
import { UserProfile, StudyGuide, MistakeRecord } from '../types';
import {
  Flame,
  Zap,
  Award,
  Calendar,
  BookOpen,
  RotateCcw,
  Sparkles,
  Trophy,
  CheckCircle2,
} from 'lucide-react';

interface ProgressViewProps {
  userProfile: UserProfile;
  guides: StudyGuide[];
  mistakes: MistakeRecord[];
  onOpenPracticeMistakes: () => void;
  onOpenGuidePath: (guideId: string) => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  userProfile,
  guides,
  mistakes,
  onOpenPracticeMistakes,
  onOpenGuidePath,
}) => {
  // Generate last 30 days for calendar heatmap
  const daysGrid: { dateStr: string; isActive: boolean; dayNum: number }[] = [];
  const todayMs = new Date().getTime();

  for (let i = 29; i >= 0; i--) {
    const d = new Date(todayMs - i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().split('T')[0];
    const isActive = userProfile.activeDays.includes(dateStr);
    daysGrid.push({
      dateStr,
      isActive,
      dayNum: d.getDate(),
    });
  }

  // Calculate league rank based on total XP
  let leagueName = 'Bronze Scholar';
  let leagueColor = 'border-amber-600 bg-amber-50 text-amber-800';
  let leagueIcon = '🥉';
  if (userProfile.totalXp >= 200) {
    leagueName = 'Diamond Master';
    leagueColor = 'border-sky-500 bg-sky-50 text-sky-900';
    leagueIcon = '💎';
  } else if (userProfile.totalXp >= 100) {
    leagueName = 'Gold Champion';
    leagueColor = 'border-yellow-500 bg-yellow-50 text-yellow-900';
    leagueIcon = '🥇';
  } else if (userProfile.totalXp >= 50) {
    leagueName = 'Silver Explorer';
    leagueColor = 'border-slate-400 bg-slate-100 text-slate-800';
    leagueIcon = '🥈';
  }

  return (
    <div className="max-w-4xl mx-auto pb-24 px-4 pt-6 space-y-6">
      {/* Title */}
      <div>
        <h1 className="text-3xl font-black text-slate-800 tracking-tight">
          Your Progress & Stats
        </h1>
        <p className="text-slate-500 font-medium text-sm">
          Track your daily study streaks, earned XP, and activity heatmap.
        </p>
      </div>

      {/* Top Stats Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Streak Card */}
        <div className="bg-amber-50 border-2 border-amber-300 rounded-3xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-400/30 flex items-center justify-center text-3xl">
            <Flame className="w-8 h-8 text-amber-500 fill-amber-500 animate-pulse" />
          </div>
          <div>
            <div className="text-xs font-black uppercase text-amber-600">Streak</div>
            <div className="text-2xl font-black text-amber-800">
              {userProfile.streakCount} Days
            </div>
            <div className="text-[10px] font-bold text-amber-600">
              Record: {userProfile.longestStreak} days
            </div>
          </div>
        </div>

        {/* Total XP Card */}
        <div className="bg-sky-50 border-2 border-sky-300 rounded-3xl p-5 shadow-sm flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-sky-400/30 flex items-center justify-center text-3xl">
            <Zap className="w-8 h-8 text-sky-500 fill-sky-500" />
          </div>
          <div>
            <div className="text-xs font-black uppercase text-sky-600">Total XP</div>
            <div className="text-2xl font-black text-sky-800">
              {userProfile.totalXp} XP
            </div>
            <div className="text-[10px] font-bold text-sky-600">Keep earning XP!</div>
          </div>
        </div>

        {/* League Rank */}
        <div className={`border-2 rounded-3xl p-5 shadow-sm flex items-center gap-4 ${leagueColor}`}>
          <div className="w-14 h-14 rounded-2xl bg-white/60 flex items-center justify-center text-3xl shadow-xs">
            {leagueIcon}
          </div>
          <div>
            <div className="text-xs font-black uppercase opacity-75">League Rank</div>
            <div className="text-xl font-black">{leagueName}</div>
            <div className="text-[10px] font-bold opacity-75">Top 5% of learners</div>
          </div>
        </div>
      </div>

      {/* Practice Mistakes Card Banner */}
      <div className="bg-gradient-to-r from-purple-500 to-indigo-600 rounded-3xl p-5 sm:p-6 text-white shadow-md border-b-4 border-purple-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="px-3 py-1 bg-white/20 rounded-full font-black text-xs uppercase tracking-wider flex items-center gap-1.5 w-fit">
            <RotateCcw className="w-3.5 h-3.5" />
            Adaptive Review
          </span>
          <h2 className="text-2xl font-black">Practice Mistakes</h2>
          <p className="text-purple-100 text-xs sm:text-sm font-medium">
            You have <span className="font-extrabold underline">{mistakes.length} past mistake{mistakes.length !== 1 ? 's' : ''}</span> queued for targeted retry.
          </p>
        </div>

        <button
          onClick={onOpenPracticeMistakes}
          disabled={mistakes.length === 0}
          className="px-6 py-3.5 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-300 disabled:border-slate-400 disabled:text-slate-500 text-amber-950 font-black rounded-2xl border-b-4 border-amber-600 active:border-b-0 active:translate-y-1 transition-all cursor-pointer uppercase text-sm tracking-wider shadow-md shrink-0"
        >
          {mistakes.length > 0 ? 'START PRACTICE SESSION' : 'NO MISTAKES YET!'}
        </button>
      </div>

      {/* 30-Day Activity Calendar Heatmap */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-emerald-600" />
            <h2 className="text-xl font-black text-slate-800">
              30-Day Activity Heatmap
            </h2>
          </div>
          <span className="text-xs font-bold text-slate-500">
            {userProfile.activeDays.length} active day{userProfile.activeDays.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Heatmap Grid */}
        <div className="grid grid-cols-6 sm:grid-cols-10 gap-2 pt-2">
          {daysGrid.map((day, idx) => (
            <div
              key={idx}
              className={`aspect-square rounded-2xl flex flex-col items-center justify-center p-1 border-2 transition-transform hover:scale-110 cursor-pointer ${
                day.isActive
                  ? 'bg-emerald-500 border-emerald-700 text-white font-black shadow-xs'
                  : 'bg-slate-100 border-slate-200 text-slate-400 font-bold'
              }`}
              title={day.dateStr}
            >
              <span className="text-xs">{day.dayNum}</span>
              {day.isActive && <Flame className="w-3.5 h-3.5 fill-white text-white" />}
            </div>
          ))}
        </div>
      </div>

      {/* Per Guide Completion List */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-sky-600" />
          <h2 className="text-xl font-black text-slate-800">
            Per-Guide Progress
          </h2>
        </div>

        {guides.length === 0 ? (
          <div className="py-8 text-center text-slate-400 font-semibold text-sm bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl">
            No study guides created yet. Click "Create Guide" to build your first course!
          </div>
        ) : (
          <div className="space-y-3">
            {guides.map((g) => {
              const percent =
                g.totalLessons > 0
                  ? Math.round((g.completedLessons / g.totalLessons) * 100)
                  : 0;

              return (
                <div
                  key={g.id}
                  className="p-4 rounded-2xl border-2 border-slate-200 bg-slate-50 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3"
                >
                  <div className="space-y-1 flex-1">
                    <div className="font-extrabold text-slate-800 text-base">
                      {g.title}
                    </div>
                    <div className="text-xs text-slate-500 flex items-center gap-3 font-semibold">
                      <span>{g.completedLessons}/{g.totalLessons} Lessons</span>
                      <span>+{g.xpEarned} XP Earned</span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full max-w-md h-2.5 bg-slate-200 rounded-full overflow-hidden mt-2">
                      <div
                        className="h-full bg-emerald-500 rounded-full transition-all"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                  </div>

                  <button
                    onClick={() => onOpenGuidePath(g.id)}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs uppercase tracking-wider rounded-xl border-b-2 border-emerald-700 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer shrink-0 shadow-xs"
                  >
                    RESUME PATH
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
