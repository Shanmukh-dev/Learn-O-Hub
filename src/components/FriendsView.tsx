import React, { useState, useEffect } from 'react';
import { UserProfile } from '../types';
import { fetchAllLearners, toggleFollowUser } from '../lib/firebase';
import {
  UserPlus,
  UserCheck,
  Search,
  Users,
  Flame,
  Zap,
  Copy,
  Check,
  Sparkles,
  Trophy,
  Loader2,
  ShieldAlert,
} from 'lucide-react';

interface FriendsViewProps {
  currentUserProfile: UserProfile;
  onUpdateUserProfile: (updatedProfile: UserProfile) => void;
}

export const FriendsView: React.FC<FriendsViewProps> = ({
  currentUserProfile,
  onUpdateUserProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'find' | 'following' | 'leaderboard'>('find');
  const [searchTerm, setSearchTerm] = useState('');
  const [allLearners, setAllLearners] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);
  const [copiedId, setCopiedId] = useState(false);
  const [followLoadingId, setFollowLoadingId] = useState<string | null>(null);

  // Load all learners on mount
  useEffect(() => {
    let isMounted = true;
    const loadLearners = async () => {
      setLoading(true);
      const learners = await fetchAllLearners();
      if (isMounted) {
        setAllLearners(learners);
        setLoading(false);
      }
    };
    loadLearners();
    return () => {
      isMounted = false;
    };
  }, []);

  const handleCopyUserId = () => {
    if (currentUserProfile.userId) {
      navigator.clipboard.writeText(`@${currentUserProfile.userId}`);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 2000);
    }
  };

  const handleToggleFollow = async (targetUser: UserProfile) => {
    if (!currentUserProfile.id || !targetUser.id) return;

    setFollowLoadingId(targetUser.id);
    try {
      const updatedFollowing = await toggleFollowUser(currentUserProfile.id, targetUser.id);
      const updatedProfile = {
        ...currentUserProfile,
        followingIds: updatedFollowing,
      };
      onUpdateUserProfile(updatedProfile);
    } catch (err) {
      console.error('Failed to toggle follow:', err);
    } finally {
      setFollowLoadingId(null);
    }
  };

  const followingSet = new Set(currentUserProfile.followingIds || []);

  // Filter learners excluding current user
  const otherLearners = allLearners.filter((l) => l.id !== currentUserProfile.id);

  const filteredFindLearners = otherLearners.filter((l) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    const matchUserId = l.userId?.toLowerCase().includes(term);
    const matchName = l.name.toLowerCase().includes(term);
    const matchEmail = l.email.toLowerCase().includes(term);
    return matchUserId || matchName || matchEmail;
  });

  const followingLearners = otherLearners.filter((l) => followingSet.has(l.id));

  const filteredFollowingLearners = followingLearners.filter((l) => {
    const term = searchTerm.toLowerCase().trim();
    if (!term) return true;
    return (
      l.userId?.toLowerCase().includes(term) ||
      l.name.toLowerCase().includes(term)
    );
  });

  // Leaderboard ranking: current user + followed friends sorted by Total XP
  const leaderboardUsers = [currentUserProfile, ...followingLearners].sort(
    (a, b) => b.totalXp - a.totalXp
  );

  return (
    <div className="max-w-4xl mx-auto pb-24 px-4 pt-6 space-y-6">
      {/* Top Banner Card with Personal Handle & Copy Feature */}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl p-6 text-white shadow-lg border-b-4 border-emerald-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <span className="px-3 py-1 bg-white/20 rounded-full font-black text-xs uppercase tracking-wider flex items-center gap-1.5 w-fit">
            <Users className="w-3.5 h-3.5" /> Study Community
          </span>
          <h1 className="text-2xl sm:text-3xl font-black tracking-tight">
            Find & Follow Study Friends
          </h1>
          <p className="text-emerald-100 text-xs sm:text-sm font-medium">
            Search learners by User ID or Name. Track each other's streaks and XP!
          </p>
        </div>

        {/* User Handle Badge */}
        <div className="bg-emerald-900/40 backdrop-blur-xs border-2 border-emerald-300/40 rounded-2xl p-3.5 flex flex-col sm:items-end gap-1 shrink-0 w-full sm:w-auto">
          <span className="text-[10px] uppercase font-black tracking-wider text-emerald-200">
            Your Unique User ID
          </span>
          <div className="flex items-center gap-2">
            <span className="font-mono text-base font-black text-amber-300">
              @{currentUserProfile.userId || 'no_id_set'}
            </span>
            <button
              onClick={handleCopyUserId}
              className="px-2.5 py-1.5 bg-white text-emerald-800 hover:bg-emerald-50 rounded-xl font-bold text-xs uppercase tracking-wider transition-all flex items-center gap-1 cursor-pointer shadow-xs active:scale-95"
            >
              {copiedId ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy ID</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Tabs & Search Header */}
      <div className="bg-white border-2 border-slate-200 rounded-3xl p-4 shadow-sm space-y-4">
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3">
          {/* View Mode Tabs */}
          <div className="flex bg-slate-100 p-1.5 rounded-2xl border border-slate-200 w-full sm:w-auto">
            <button
              onClick={() => setActiveTab('find')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'find'
                  ? 'bg-white text-emerald-600 shadow-xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Find People</span>
              <span className="ml-1 px-1.5 py-0.5 bg-slate-200 text-slate-700 text-[10px] rounded-full font-mono">
                {otherLearners.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('following')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'following'
                  ? 'bg-white text-emerald-600 shadow-xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <UserCheck className="w-4 h-4" />
              <span>Following</span>
              <span className="ml-1 px-1.5 py-0.5 bg-slate-200 text-slate-700 text-[10px] rounded-full font-mono">
                {followingLearners.length}
              </span>
            </button>

            <button
              onClick={() => setActiveTab('leaderboard')}
              className={`flex-1 sm:flex-none px-4 py-2 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                activeTab === 'leaderboard'
                  ? 'bg-white text-amber-600 shadow-xs border border-slate-200'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Trophy className="w-4 h-4 text-amber-500" />
              <span>Friends Leaderboard</span>
            </button>
          </div>

          {/* Search Input Bar (Shown for Find and Following) */}
          {activeTab !== 'leaderboard' && (
            <div className="relative w-full sm:w-72">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by User ID or Name..."
                className="w-full pl-10 pr-4 py-2 bg-slate-50 border-2 border-slate-200 focus:border-emerald-500 focus:bg-white rounded-2xl text-xs font-bold text-slate-800 focus:outline-none transition-all"
              />
            </div>
          )}
        </div>
      </div>

      {/* Loading State */}
      {loading ? (
        <div className="bg-white border-2 border-slate-200 rounded-3xl p-12 text-center space-y-3">
          <Loader2 className="w-8 h-8 text-emerald-500 animate-spin mx-auto" />
          <p className="text-xs font-black uppercase tracking-wider text-slate-500">
            Fetching study community learners...
          </p>
        </div>
      ) : (
        <>
          {/* TAB 1: FIND PEOPLE */}
          {activeTab === 'find' && (
            <div className="space-y-3">
              {filteredFindLearners.length === 0 ? (
                <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto text-2xl">
                    🔍
                  </div>
                  <h3 className="text-base font-black text-slate-800">
                    No learners found
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    {searchTerm
                      ? `No learners matched "${searchTerm}". Check the spelling or try searching by User ID.`
                      : 'There are currently no other learners registered in the database.'}
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredFindLearners.map((learner) => {
                    const isFollowing = followingSet.has(learner.id);
                    const isFollowLoading = followLoadingId === learner.id;

                    return (
                      <div
                        key={learner.id}
                        className="bg-white border-2 border-slate-200 hover:border-emerald-300 rounded-3xl p-5 shadow-xs transition-all flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={learner.avatarUrl}
                            alt={learner.name}
                            className="w-14 h-14 rounded-2xl border-2 border-emerald-400 object-cover shrink-0"
                          />

                          <div className="min-w-0 space-y-0.5">
                            <h3 className="font-black text-slate-800 text-sm truncate">
                              {learner.name}
                            </h3>
                            <div className="font-mono text-xs font-bold text-emerald-600 truncate">
                              @{learner.userId || 'learner'}
                            </div>

                            {/* Stats */}
                            <div className="flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-500">
                              <span className="flex items-center gap-1 text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                <Flame className="w-3 h-3 fill-amber-500 text-amber-500" />
                                {learner.streakCount}d
                              </span>
                              <span className="flex items-center gap-1 text-sky-600 bg-sky-50 px-2 py-0.5 rounded-lg border border-sky-200">
                                <Zap className="w-3 h-3 fill-sky-500 text-sky-500" />
                                {learner.totalXp} XP
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Follow / Unfollow Action Button */}
                        <button
                          onClick={() => handleToggleFollow(learner)}
                          disabled={isFollowLoading}
                          className={`px-4 py-2.5 rounded-2xl font-black text-xs uppercase tracking-wider border-b-4 transition-all cursor-pointer shrink-0 flex items-center gap-1.5 ${
                            isFollowing
                              ? 'bg-slate-100 hover:bg-slate-200 text-slate-700 border-slate-300 active:border-b-0'
                              : 'bg-emerald-500 hover:bg-emerald-400 text-white border-emerald-700 active:border-b-0 active:translate-y-1'
                          }`}
                        >
                          {isFollowLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : isFollowing ? (
                            <>
                              <UserCheck className="w-4 h-4 text-emerald-600" />
                              <span>Following</span>
                            </>
                          ) : (
                            <>
                              <UserPlus className="w-4 h-4" />
                              <span>+ Follow</span>
                            </>
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: FOLLOWING */}
          {activeTab === 'following' && (
            <div className="space-y-3">
              {filteredFollowingLearners.length === 0 ? (
                <div className="bg-white border-2 border-slate-200 rounded-3xl p-8 text-center space-y-3">
                  <div className="w-12 h-12 bg-sky-50 text-sky-600 rounded-2xl flex items-center justify-center mx-auto text-2xl">
                    👥
                  </div>
                  <h3 className="text-base font-black text-slate-800">
                    Not following anyone yet
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto">
                    Use the "Find People" tab to search for classmates or friends by User ID and follow them!
                  </p>
                  <button
                    onClick={() => setActiveTab('find')}
                    className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs uppercase tracking-wider rounded-xl border-b-4 border-emerald-700 cursor-pointer"
                  >
                    Explore Learners
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {filteredFollowingLearners.map((learner) => {
                    const isFollowLoading = followLoadingId === learner.id;

                    return (
                      <div
                        key={learner.id}
                        className="bg-white border-2 border-emerald-200 rounded-3xl p-5 shadow-xs transition-all flex items-center justify-between gap-4"
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <img
                            src={learner.avatarUrl}
                            alt={learner.name}
                            className="w-14 h-14 rounded-2xl border-2 border-emerald-400 object-cover shrink-0"
                          />

                          <div className="min-w-0 space-y-0.5">
                            <h3 className="font-black text-slate-800 text-sm truncate">
                              {learner.name}
                            </h3>
                            <div className="font-mono text-xs font-bold text-emerald-600 truncate">
                              @{learner.userId || 'learner'}
                            </div>

                            <div className="flex items-center gap-2 pt-1 text-[11px] font-bold text-slate-500">
                              <span className="flex items-center gap-1 text-amber-600 bg-amber-50 px-2 py-0.5 rounded-lg border border-amber-200">
                                <Flame className="w-3 h-3 fill-amber-500 text-amber-500" />
                                {learner.streakCount}d
                              </span>
                              <span className="flex items-center gap-1 text-sky-600 bg-sky-50 px-2 py-0.5 rounded-lg border border-sky-200">
                                <Zap className="w-3 h-3 fill-sky-500 text-sky-500" />
                                {learner.totalXp} XP
                              </span>
                            </div>
                          </div>
                        </div>

                        <button
                          onClick={() => handleToggleFollow(learner)}
                          disabled={isFollowLoading}
                          className="px-3.5 py-2 bg-slate-100 hover:bg-rose-50 text-slate-600 hover:text-rose-600 border border-slate-300 hover:border-rose-300 rounded-2xl font-extrabold text-xs uppercase tracking-wider transition-all cursor-pointer shrink-0"
                        >
                          {isFollowLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            'Unfollow'
                          )}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: FRIENDS LEADERBOARD */}
          {activeTab === 'leaderboard' && (
            <div className="bg-white border-2 border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              <div className="flex items-center justify-between border-b-2 border-slate-100 pb-3">
                <div className="flex items-center gap-2">
                  <Trophy className="w-6 h-6 text-amber-500" />
                  <h2 className="text-xl font-black text-slate-800">
                    Friends XP Leaderboard
                  </h2>
                </div>
                <span className="text-xs font-bold text-slate-400">
                  Updated Live
                </span>
              </div>

              <div className="space-y-2.5">
                {leaderboardUsers.map((user, index) => {
                  const isSelf = user.id === currentUserProfile.id;
                  const rank = index + 1;

                  return (
                    <div
                      key={user.id}
                      className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-4 transition-all ${
                        isSelf
                          ? 'bg-amber-50/80 border-amber-300 shadow-xs'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        {/* Rank Badge */}
                        <div
                          className={`w-9 h-9 rounded-xl font-black text-sm flex items-center justify-center shrink-0 border-2 ${
                            rank === 1
                              ? 'bg-amber-400 text-amber-950 border-amber-600 shadow-xs'
                              : rank === 2
                              ? 'bg-slate-200 text-slate-800 border-slate-400'
                              : rank === 3
                              ? 'bg-amber-700 text-amber-100 border-amber-900'
                              : 'bg-white text-slate-600 border-slate-300'
                          }`}
                        >
                          #{rank}
                        </div>

                        <img
                          src={user.avatarUrl}
                          alt={user.name}
                          className="w-10 h-10 rounded-xl border-2 border-slate-300 object-cover shrink-0"
                        />

                        <div className="min-w-0">
                          <div className="font-black text-slate-800 text-sm flex items-center gap-2 truncate">
                            <span>{user.name}</span>
                            {isSelf && (
                              <span className="px-2 py-0.5 bg-amber-500 text-white font-black text-[10px] uppercase rounded-full tracking-wider">
                                YOU
                              </span>
                            )}
                          </div>
                          <div className="font-mono text-xs font-bold text-slate-500 truncate">
                            @{user.userId || 'learner'}
                          </div>
                        </div>
                      </div>

                      {/* XP & Streak */}
                      <div className="flex items-center gap-3 shrink-0 text-xs font-black">
                        <span className="flex items-center gap-1 text-amber-600 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
                          <Flame className="w-3.5 h-3.5 fill-amber-500 text-amber-500" />
                          {user.streakCount}d
                        </span>
                        <span className="flex items-center gap-1 text-sky-600 bg-white px-2.5 py-1 rounded-xl border border-slate-200">
                          <Zap className="w-3.5 h-3.5 fill-sky-500 text-sky-500" />
                          {user.totalXp} XP
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
