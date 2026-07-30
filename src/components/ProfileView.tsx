import React, { useState } from 'react';
import { UserProfile, Achievement } from '../types';
import {
  User,
  Shield,
  Zap,
  Flame,
  Award,
  Sparkles,
  CheckCircle2,
  Lock,
  LogOut,
  Users,
  Copy,
  Check,
  UserPlus,
} from 'lucide-react';

interface ProfileViewProps {
  userProfile: UserProfile;
  achievements: Achievement[];
  onBuyStreakFreeze: () => void;
  onResetData: () => void;
  onSignOut?: () => void;
  onOpenFriendsTab?: () => void;
}

export const ProfileView: React.FC<ProfileViewProps> = ({
  userProfile,
  achievements,
  onBuyStreakFreeze,
  onResetData,
  onSignOut,
  onOpenFriendsTab,
}) => {
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [copiedId, setCopiedId] = useState(false);

  const handleCopyId = () => {
    if (userProfile.userId) {
      navigator.clipboard.writeText(`@${userProfile.userId}`);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  return (
    <div className="max-w-4xl mx-auto pb-24 px-4 pt-6 space-y-6">
      {/* User Header Profile Card */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row items-center sm:items-start gap-6">
        <img
          src={userProfile.avatarUrl}
          alt={userProfile.name}
          className="w-24 h-24 rounded-full border-4 border-emerald-500 shadow-md object-cover"
        />

        <div className="text-center sm:text-left space-y-1 flex-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <h1 className="text-3xl font-black text-slate-800 tracking-tight">
              {userProfile.name}
            </h1>
            {onSignOut && (
              <button
                onClick={onSignOut}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs uppercase tracking-wider rounded-xl border border-slate-300 transition-colors flex items-center justify-center gap-2 cursor-pointer w-fit self-center sm:self-auto"
              >
                <LogOut className="w-4 h-4 text-slate-500" />
                Sign Out
              </button>
            )}
          </div>
          <p className="text-slate-500 font-semibold text-sm">
            {userProfile.email}
          </p>

          {/* User ID Badge & Copy */}
          <div className="flex items-center justify-center sm:justify-start gap-2 py-1">
            <span className="font-mono font-extrabold text-xs text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-xl border border-emerald-300">
              @{userProfile.userId || 'learner'}
            </span>
            <button
              onClick={handleCopyId}
              className="p-1 hover:bg-slate-100 text-slate-500 rounded-lg transition-colors cursor-pointer text-xs font-bold flex items-center gap-1"
              title="Copy User ID"
            >
              {copiedId ? (
                <Check className="w-4 h-4 text-emerald-600" />
              ) : (
                <Copy className="w-4 h-4" />
              )}
            </button>
          </div>

          <div className="text-xs font-bold text-slate-400">
            Member since {userProfile.joinedDate}
          </div>

          <div className="flex flex-wrap items-center justify-center sm:justify-start gap-3 pt-3">
            <span className="px-3 py-1 bg-amber-50 text-amber-700 font-black text-xs uppercase tracking-wider rounded-xl border border-amber-300 flex items-center gap-1">
              <Flame className="w-4 h-4 fill-amber-500 text-amber-500" />
              {userProfile.streakCount}-Day Streak
            </span>

            <span className="px-3 py-1 bg-sky-50 text-sky-700 font-black text-xs uppercase tracking-wider rounded-xl border border-sky-300 flex items-center gap-1">
              <Zap className="w-4 h-4 fill-sky-500 text-sky-500" />
              {userProfile.totalXp} Total XP
            </span>

            {onOpenFriendsTab && (
              <button
                onClick={onOpenFriendsTab}
                className="px-3 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 font-black text-xs uppercase tracking-wider rounded-xl border border-emerald-300 flex items-center gap-1 cursor-pointer transition-colors"
              >
                <UserPlus className="w-4 h-4 text-emerald-600" />
                {(userProfile.followingIds || []).length} Following
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Streak Freeze Power-Up Shop */}
      <div className="bg-gradient-to-r from-sky-400 to-blue-600 rounded-3xl p-6 text-white shadow-md border-b-4 border-blue-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="px-3 py-1 bg-white/20 rounded-full font-black text-xs uppercase tracking-wider flex items-center gap-1.5 w-fit">
            🧊 Power-Up
          </span>
          <h2 className="text-2xl font-black">Streak Freeze Shield</h2>
          <p className="text-sky-100 text-xs sm:text-sm font-medium">
            Protects your streak if you miss a calendar day of studying. Inventory:{' '}
            <span className="font-extrabold text-white underline">{userProfile.streakFreezeCount} Freeze{userProfile.streakFreezeCount !== 1 ? 's' : ''}</span>.
          </p>
        </div>

        <button
          onClick={onBuyStreakFreeze}
          disabled={userProfile.totalXp < 20}
          className="px-6 py-3.5 bg-amber-400 hover:bg-amber-300 disabled:bg-slate-300 disabled:text-slate-500 text-amber-950 font-black rounded-2xl border-b-4 border-amber-600 active:border-b-0 active:translate-y-1 transition-all cursor-pointer uppercase text-xs tracking-wider shadow-md shrink-0 flex items-center gap-2"
        >
          <Sparkles className="w-4 h-4 fill-amber-950" />
          GET FREEZE (20 XP)
        </button>
      </div>

      {/* Achievements Badges */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
        <div className="flex items-center gap-2">
          <Award className="w-6 h-6 text-emerald-600" />
          <h2 className="text-xl font-black text-slate-800">
            Achievements ({achievements.filter((a) => a.unlocked).length}/{achievements.length})
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {achievements.map((ach) => (
            <div
              key={ach.id}
              className={`p-4 rounded-2xl border-2 flex items-center gap-4 transition-all ${
                ach.unlocked
                  ? 'bg-emerald-50 border-emerald-300'
                  : 'bg-slate-50 border-slate-200 opacity-60'
              }`}
            >
              <div className="w-12 h-12 rounded-2xl bg-white border-2 border-slate-200 flex items-center justify-center text-2xl shrink-0 shadow-xs">
                {ach.unlocked ? ach.icon : <Lock className="w-5 h-5 text-slate-400" />}
              </div>

              <div className="flex-1 space-y-1">
                <div className="font-black text-slate-800 text-sm flex items-center justify-between">
                  <span>{ach.title}</span>
                  {ach.unlocked && <CheckCircle2 className="w-4 h-4 text-emerald-600" />}
                </div>
                <div className="text-xs text-slate-500 font-medium">
                  {ach.description}
                </div>

                {/* Progress bar */}
                <div className="w-full h-2 bg-slate-200 rounded-full overflow-hidden mt-1">
                  <div
                    className="h-full bg-emerald-500 rounded-full"
                    style={{
                      width: `${Math.min(100, Math.round((ach.progress / ach.maxProgress) * 100))}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Account Settings / Data Reset */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm flex items-center justify-between">
        <div>
          <h3 className="text-base font-black text-slate-800">Reset Local Progress Data</h3>
          <p className="text-xs text-slate-500 font-medium">
            Reset all study guides, streak counters, and earned XP back to default state.
          </p>
        </div>

        <button
          onClick={() => setShowResetConfirm(true)}
          className="px-4 py-2 bg-rose-100 hover:bg-rose-200 text-rose-700 font-black text-xs uppercase rounded-xl border border-rose-300 cursor-pointer"
        >
          Reset Data
        </button>
      </div>

      {showResetConfirm && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 text-center space-y-4">
            <h3 className="text-xl font-black text-slate-800">Confirm Reset?</h3>
            <p className="text-xs text-slate-500">
              This will restore the initial sample study guides and reset your progress.
            </p>
            <div className="flex gap-2">
              <button
                onClick={() => setShowResetConfirm(false)}
                className="flex-1 py-2 bg-slate-100 font-bold rounded-xl"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  setShowResetConfirm(false);
                  onResetData();
                }}
                className="flex-1 py-2 bg-rose-500 text-white font-black rounded-xl"
              >
                Reset
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
