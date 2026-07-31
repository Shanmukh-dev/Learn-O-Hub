/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { User as FirebaseUser, onAuthStateChanged } from 'firebase/auth';
import { NavTab, SidebarNav } from './components/SidebarNav';
import { Header } from './components/Header';
import { LessonPathView } from './components/LessonPathView';
import { LessonPlayer } from './components/LessonPlayer';
import { GuidesView } from './components/GuidesView';
import { CreateGuideModal } from './components/CreateGuideModal';
import { ProgressView } from './components/ProgressView';
import { ProfileView } from './components/ProfileView';
import { PracticeMistakesModal } from './components/PracticeMistakesModal';
import { AuthView } from './components/AuthView';
import { FriendsView } from './components/FriendsView';
import { OnboardingUserIdModal } from './components/OnboardingUserIdModal';
import { ShareModal } from './components/ShareModal';
import { NotificationsModal } from './components/NotificationsModal';
import { LinkInviteModal } from './components/LinkInviteModal';
import { CreateGroupModal } from './components/CreateGroupModal';
import { StudyGroupsView } from './components/StudyGroupsView';

import {
  StudyGuide,
  Folder,
  UserProfile,
  Achievement,
  MistakeRecord,
  Lesson,
  AppNotification,
  StudyGroup,
  GroupMember,
} from './types';
import {
  recordLessonCompletion,
  updateStreakOnActivity,
  validateAndCheckStreak,
} from './utils/storage';
import {
  auth,
  logoutUser,
  fetchOrCreateUserProfile,
  syncUserProfileToCloud,
  subscribeUserFolders,
  saveFolderToCloud,
  deleteFolderFromCloud,
  subscribeUserGuides,
  saveGuideToCloud,
  deleteGuideFromCloud,
  subscribeUserAchievements,
  saveAchievementToCloud,
  subscribeUserMistakes,
  saveMistakeToCloud,
  deleteMistakeFromCloud,
  listenToUserNotifications,
  exitGroupStudyItem,
  subscribeUserStudyGroups,
  saveStudyGroupToCloud,
  syncGroupLinkedMaterials,
  fetchAllLearners,
} from './lib/firebase';
import { Flame, Loader2 } from 'lucide-react';

export default function App() {
  const [authUser, setAuthUser] = useState<FirebaseUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [guides, setGuides] = useState<StudyGuide[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [achievements, setAchievements] = useState<Achievement[]>([]);
  const [mistakes, setMistakes] = useState<MistakeRecord[]>([]);

  // Study Groups State
  const [studyGroups, setStudyGroups] = useState<StudyGroup[]>([]);
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false);
  const [friendsList, setFriendsList] = useState<UserProfile[]>([]);

  const [activeTab, setActiveTab] = useState<NavTab>('path');
  const [activeFolderId, setActiveFolderId] = useState<string | undefined>(undefined);

  const [activeLesson, setActiveLesson] = useState<Lesson | null>(null);
  const [showCreateGuideModal, setShowCreateGuideModal] = useState(false);
  const [showPracticeMistakesModal, setShowPracticeMistakesModal] = useState(false);
  const [showStreakInfoModal, setShowStreakInfoModal] = useState(false);

  // Group Study & Notifications State
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotificationsModal, setShowNotificationsModal] = useState(false);
  const [shareModalItem, setShareModalItem] = useState<{
    type: 'folder' | 'guide';
    item: Folder | StudyGuide;
  } | null>(null);

  const [linkInviteParams, setLinkInviteParams] = useState<{
    itemType: 'folder' | 'guide';
    itemId: string;
    ownerUid: string;
    ownerName?: string;
    title?: string;
  } | null>(null);

  // Parse Share URL query parameters on mount
  useEffect(() => {
    const urlParams = new URLSearchParams(window.location.search);
    const shareType = urlParams.get('shareType') as 'folder' | 'guide' | null;
    const shareId = urlParams.get('shareId');
    const ownerUid = urlParams.get('ownerUid');
    const ownerName = urlParams.get('ownerName') || undefined;
    const title = urlParams.get('title') || undefined;

    if (shareType && shareId && ownerUid) {
      setLinkInviteParams({
        itemType: shareType,
        itemId: shareId,
        ownerUid,
        ownerName,
        title,
      });
    }
  }, []);

  // Monitor Firebase Authentication State
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        setAuthUser(user);
        try {
          const profile = await fetchOrCreateUserProfile(user);
          const updated = validateAndCheckStreak(profile);
          setUserProfile(updated);
          await syncUserProfileToCloud(user.uid, updated);
        } catch (err) {
          console.error('Error loading user profile:', err);
        } finally {
          setAuthLoading(false);
        }
      } else {
        setAuthUser(null);
        setUserProfile(null);
        setGuides([]);
        setFolders([]);
        setAchievements([]);
        setMistakes([]);
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  // Realtime Firestore Subscriptions when logged in
  useEffect(() => {
    if (!authUser) return;

    const unSubFolders = subscribeUserFolders(authUser.uid, (cloudFolders) => {
      setFolders(cloudFolders);
    });

    const unSubGuides = subscribeUserGuides(authUser.uid, (cloudGuides) => {
      setGuides(cloudGuides);
    });

    const unSubAchs = subscribeUserAchievements(authUser.uid, (cloudAchs) => {
      setAchievements(cloudAchs);
    });

    const unSubMistakes = subscribeUserMistakes(authUser.uid, (cloudMistakes) => {
      setMistakes(cloudMistakes);
    });

    const unSubNotifs = listenToUserNotifications(authUser.uid, (cloudNotifs) => {
      setNotifications(cloudNotifs);
    });

    const unSubGroups = subscribeUserStudyGroups(authUser.uid, (cloudGroups) => {
      setStudyGroups(cloudGroups);
    });

    // Fetch all learners to populate friends list
    fetchAllLearners().then((learners) => {
      const otherLearners = learners.filter((l) => l.id !== authUser.uid);
      setFriendsList(otherLearners);
    });

    return () => {
      unSubFolders();
      unSubGuides();
      unSubAchs();
      unSubMistakes();
      unSubNotifs();
      unSubGroups();
    };
  }, [authUser]);

  // Determine current active guide
  const activeGuide =
    guides.find((g) => g.id === userProfile?.activeGuideId) || guides[0];

  // Auth Loading Spinner
  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center space-y-3">
        <Loader2 className="w-10 h-10 text-emerald-500 animate-spin" />
        <div className="text-slate-600 font-extrabold text-sm tracking-wide">
          Connecting to Cloud...
        </div>
      </div>
    );
  }

  // Not Logged In View
  if (!authUser || !userProfile) {
    return <AuthView />;
  }

  // Guide selection handler
  const handleSelectGuide = async (guideId: string) => {
    const updatedProfile = { ...userProfile, activeGuideId: guideId };
    setUserProfile(updatedProfile);
    syncUserProfileToCloud(authUser.uid, updatedProfile);

    const targetGuide = guides.find((g) => g.id === guideId);
    if (targetGuide) {
      const now = new Date().toISOString();
      const updatedGuide = { ...targetGuide, lastAccessedAt: now };
      await saveGuideToCloud(authUser.uid, updatedGuide);
    }

    setActiveTab('path');
  };

  // Create Guide handler
  const handleGuideCreated = async (newGuide: StudyGuide) => {
    await saveGuideToCloud(authUser.uid, newGuide);

    const updatedProfile = { ...userProfile, activeGuideId: newGuide.id };
    setUserProfile(updatedProfile);
    await syncUserProfileToCloud(authUser.uid, updatedProfile);

    setShowCreateGuideModal(false);
    setActiveTab('path');
  };

  // Create Study Group handler
  const handleCreateGroup = async (
    name: string,
    description: string,
    icon: string,
    members: GroupMember[],
    linkedFolderIds: string[],
    linkedGuideIds: string[]
  ) => {
    if (!authUser || !userProfile) return;

    const newGroup: StudyGroup = {
      id: 'group_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      name,
      description,
      icon,
      ownerUid: authUser.uid,
      ownerName: userProfile.name,
      ownerUserId: userProfile.userId,
      members,
      linkedFolderIds,
      linkedGuideIds,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    await saveStudyGroupToCloud(newGroup);

    const targetFolders = folders.filter((f) => linkedFolderIds.includes(f.id));
    const targetGuides = guides.filter((g) => linkedGuideIds.includes(g.id));
    await syncGroupLinkedMaterials(newGroup, targetFolders, targetGuides, guides);

    setShowCreateGroupModal(false);
    setActiveTab('groups');
  };

  // Create Folder handler
  const handleCreateFolder = async (name: string, color: string) => {
    const newFolder: Folder = {
      id: 'folder_' + Math.random().toString(36).substring(2, 9),
      name,
      color,
      createdAt: new Date().toISOString(),
    };
    await saveFolderToCloud(authUser.uid, newFolder);
  };

  // Rename Folder handler
  const handleRenameFolder = async (folderId: string, newName: string, newColor?: string) => {
    const target = folders.find((f) => f.id === folderId);
    if (!target) return;
    const updated = { ...target, name: newName, color: newColor || target.color };
    await saveFolderToCloud(authUser.uid, updated);
  };

  // Delete Folder handler
  const handleDeleteFolder = async (folderId: string) => {
    const targetFolder = folders.find((f) => f.id === folderId);
    const guidesInFolder = guides.filter((g) => g.folderId === folderId);

    const isOwner = !targetFolder || !targetFolder.ownerUid || targetFolder.ownerUid === authUser.uid;
    if (isOwner) {
      for (const g of guidesInFolder) {
        await deleteGuideFromCloud(authUser.uid, g.id, g, userProfile);
      }
    } else {
      for (const g of guidesInFolder) {
        await saveGuideToCloud(authUser.uid, { ...g, folderId: undefined });
      }
    }

    await deleteFolderFromCloud(authUser.uid, folderId, targetFolder, guidesInFolder, userProfile);
    if (activeFolderId === folderId) {
      setActiveFolderId(undefined);
    }
  };

  // Rename Guide
  const handleRenameGuide = async (guideId: string, newTitle: string) => {
    const target = guides.find((g) => g.id === guideId);
    if (!target) return;
    const updated = { ...target, title: newTitle };
    await saveGuideToCloud(authUser.uid, updated);
  };

  // Duplicate Guide
  const handleDuplicateGuide = async (guideId: string) => {
    const target = guides.find((g) => g.id === guideId);
    if (!target) return;

    const dupId = 'guide_' + Math.random().toString(36).substring(2, 9);
    const duplicated: StudyGuide = {
      ...target,
      id: dupId,
      title: `${target.title} (Copy)`,
      completedLessons: 0,
      xpEarned: 0,
      sections: target.sections.map((sec) => ({
        ...sec,
        id: 'sec_' + Math.random().toString(36).substring(2, 9),
        guideId: dupId,
        lessons: sec.lessons.map((les) => ({
          ...les,
          id: 'les_' + Math.random().toString(36).substring(2, 9),
          guideId: dupId,
          completed: false,
        })),
      })),
      createdAt: new Date().toISOString(),
    };

    await saveGuideToCloud(authUser.uid, duplicated);
  };

  // Delete Guide
  const handleDeleteGuide = async (guideId: string) => {
    const targetGuide = guides.find((g) => g.id === guideId);
    await deleteGuideFromCloud(authUser.uid, guideId, targetGuide, userProfile);

    if (userProfile.activeGuideId === guideId) {
      const remaining = guides.filter((g) => g.id !== guideId);
      const nextActive = remaining[0]?.id;
      const updatedProfile = { ...userProfile, activeGuideId: nextActive };
      setUserProfile(updatedProfile);
      await syncUserProfileToCloud(authUser.uid, updatedProfile);
    }
  };

  // Move Guide to Folder
  const handleMoveGuideFolder = async (guideId: string, folderId?: string) => {
    const target = guides.find((g) => g.id === guideId);
    if (!target) return;
    const updated = { ...target, folderId };
    await saveGuideToCloud(authUser.uid, updated);
  };

  // Exit Group Study Path or Folder handler
  const handleExitGroup = async (itemType: 'folder' | 'guide', itemId: string) => {
    if (!authUser) return;
    await exitGroupStudyItem(authUser.uid, itemType, itemId);
  };

  // Lesson Completion Handler
  const handleLessonComplete = async (
    score: number,
    xpEarned: number,
    newMistakes: MistakeRecord[]
  ) => {
    if (!activeLesson) return;

    // Save mistakes to cloud
    for (const m of newMistakes) {
      await saveMistakeToCloud(authUser.uid, m);
    }

    const { updatedGuides, updatedProfile } = recordLessonCompletion(
      activeLesson.guideId,
      activeLesson.id,
      score,
      xpEarned,
      newMistakes,
      guides,
      userProfile
    );

    // Sync updated guide and profile to state and Firestore
    setGuides(updatedGuides);
    setUserProfile(updatedProfile);

    const currentGuide = updatedGuides.find((g) => g.id === activeLesson.guideId);
    if (currentGuide) {
      await saveGuideToCloud(authUser.uid, currentGuide);
    }
    await syncUserProfileToCloud(authUser.uid, updatedProfile);

    // Sync achievements
    const achs = [
      {
        id: 'ach_first_step',
        title: 'First Step',
        description: 'Complete your first study lesson',
        icon: '🚀',
        unlocked: true,
        progress: 1,
        maxProgress: 1,
      },
      {
        id: 'ach_streak_3',
        title: 'On Fire!',
        description: 'Reach a 3-day study streak',
        icon: '🔥',
        unlocked: updatedProfile.streakCount >= 3,
        progress: updatedProfile.streakCount,
        maxProgress: 3,
      },
      {
        id: 'ach_xp_100',
        title: 'XP Master',
        description: 'Earn 100 total XP across guides',
        icon: '⚡',
        unlocked: updatedProfile.totalXp >= 100,
        progress: Math.min(100, updatedProfile.totalXp),
        maxProgress: 100,
      },
      {
        id: 'ach_guide_complete',
        title: 'Course Master',
        description: 'Complete 100% of all lessons in any Study Guide',
        icon: '🏆',
        unlocked: false,
        progress: 0,
        maxProgress: 100,
      },
    ];

    for (const a of achs) {
      await saveAchievementToCloud(authUser.uid, a);
    }

    setActiveLesson(null);
  };

  // Buy Streak Freeze with XP
  const handleBuyStreakFreeze = async () => {
    if (userProfile.totalXp >= 20) {
      const updated: UserProfile = {
        ...userProfile,
        totalXp: userProfile.totalXp - 20,
        streakFreezeCount: userProfile.streakFreezeCount + 1,
      };
      setUserProfile(updated);
      await syncUserProfileToCloud(authUser.uid, updated);
    }
  };

  // Reset Progress Data
  const handleResetData = async () => {
    // Delete all user guides from cloud
    for (const g of guides) {
      await deleteGuideFromCloud(authUser.uid, g.id);
    }
    const resetProfile: UserProfile = {
      ...userProfile,
      totalXp: 0,
      streakCount: 0,
      longestStreak: 0,
      lastStudiedDate: '',
      completedLessonIds: [],
      activeGuideId: undefined,
      activeDays: [],
    };
    setUserProfile(resetProfile);
    await syncUserProfileToCloud(authUser.uid, resetProfile);
  };

  // Handle Sign Out
  const handleSignOut = async () => {
    await logoutUser();
  };

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-800 flex flex-col md:flex-row">
      {/* Sidebar Navigation */}
      <SidebarNav
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onCreateGuideClick={() => setShowCreateGuideModal(true)}
      />

      {/* Main App Container */}
      <div className="flex-1 flex flex-col min-h-screen">
        {/* Top Header */}
        <Header
          userProfile={userProfile}
          activeGuide={activeGuide}
          guides={guides}
          onSelectGuide={handleSelectGuide}
          onOpenStreakInfo={() => setShowStreakInfoModal(true)}
          isCloudSynced={true}
          unreadNotificationsCount={notifications.filter((n) => n.status === 'pending').length}
          onOpenNotifications={() => setShowNotificationsModal(true)}
        />

        {/* Tab Route Views */}
        <main className="flex-1">
          {activeTab === 'path' && (
            <LessonPathView
              guide={activeGuide}
              currentUser={userProfile}
              onStartLesson={(lesson) => setActiveLesson(lesson)}
              onCreateGuideClick={() => setShowCreateGuideModal(true)}
            />
          )}

          {activeTab === 'guides' && (
            <GuidesView
              guides={guides}
              folders={folders}
              currentUser={userProfile}
              activeFolderId={activeFolderId}
              onSelectFolder={setActiveFolderId}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={handleRenameFolder}
              onDeleteFolder={handleDeleteFolder}
              onOpenGuidePath={(guideId) => handleSelectGuide(guideId)}
              onCreateGuideClick={() => setShowCreateGuideModal(true)}
              onRenameGuide={handleRenameGuide}
              onDuplicateGuide={handleDuplicateGuide}
              onDeleteGuide={handleDeleteGuide}
              onMoveGuideFolder={handleMoveGuideFolder}
              onShareItem={(type, item) => setShareModalItem({ type, item })}
              onExitGroup={handleExitGroup}
            />
          )}

          {activeTab === 'groups' && (
            <div className="p-4 md:p-8 max-w-7xl mx-auto">
              <StudyGroupsView
                groups={studyGroups}
                currentUser={userProfile}
                friends={friendsList}
                allFolders={folders}
                allGuides={guides}
                onCreateGroupClick={() => setShowCreateGroupModal(true)}
                onOpenGuidePath={(guideId) => handleSelectGuide(guideId)}
                onSelectFolder={(folderId) => {
                  setActiveFolderId(folderId);
                  setActiveTab('guides');
                }}
              />
            </div>
          )}

          {activeTab === 'friends' && (
            <FriendsView
              currentUserProfile={userProfile}
              onUpdateUserProfile={async (updatedProfile) => {
                setUserProfile(updatedProfile);
                await syncUserProfileToCloud(authUser.uid, updatedProfile);
              }}
            />
          )}

          {activeTab === 'progress' && (
            <ProgressView
              userProfile={userProfile}
              guides={guides}
              mistakes={mistakes}
              onOpenPracticeMistakes={() => setShowPracticeMistakesModal(true)}
              onOpenGuidePath={(guideId) => handleSelectGuide(guideId)}
            />
          )}

          {activeTab === 'profile' && (
            <ProfileView
              userProfile={userProfile}
              achievements={achievements}
              onBuyStreakFreeze={handleBuyStreakFreeze}
              onResetData={handleResetData}
              onSignOut={handleSignOut}
              onOpenFriendsTab={() => setActiveTab('friends')}
            />
          )}
        </main>
      </div>

      {/* Onboarding User ID Modal for existing or new accounts lacking a User ID */}
      {authUser && userProfile && !userProfile.userId && (
        <OnboardingUserIdModal
          currentEmail={authUser.email || ''}
          currentName={userProfile.name}
          currentUid={authUser.uid}
          onComplete={async (newUserId, newDisplayName) => {
            const updatedProfile: UserProfile = {
              ...userProfile,
              userId: newUserId,
              name: newDisplayName,
            };
            setUserProfile(updatedProfile);
            await syncUserProfileToCloud(authUser.uid, updatedProfile);
          }}
        />
      )}

      {/* Full-Screen Lesson Player Overlay */}
      {activeLesson && (
        <LessonPlayer
          lesson={activeLesson}
          onComplete={handleLessonComplete}
          onExit={() => setActiveLesson(null)}
        />
      )}

      {/* Create Study Guide Modal */}
      {showCreateGuideModal && (
        <CreateGuideModal
          folders={folders}
          onClose={() => setShowCreateGuideModal(false)}
          onGuideCreated={handleGuideCreated}
        />
      )}

      {/* Create Study Group Modal */}
      {showCreateGroupModal && userProfile && (
        <CreateGroupModal
          isOpen={showCreateGroupModal}
          onClose={() => setShowCreateGroupModal(false)}
          currentUser={userProfile}
          friends={friendsList}
          folders={folders}
          guides={guides}
          onCreateGroup={handleCreateGroup}
        />
      )}

      {/* Practice Mistakes Modal */}
      {showPracticeMistakesModal && (
        <PracticeMistakesModal
          mistakes={mistakes}
          onRemoveMistake={async (id) => {
            await deleteMistakeFromCloud(authUser.uid, id);
            if (userProfile) {
              const updated = updateStreakOnActivity(userProfile);
              setUserProfile(updated);
              await syncUserProfileToCloud(authUser.uid, updated);
            }
          }}
          onClose={() => setShowPracticeMistakesModal(false)}
        />
      )}

      {/* Streak Details Info Modal */}
      {showStreakInfoModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 border-4 border-amber-300 shadow-2xl relative text-center space-y-4 animate-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-3xl bg-amber-100 border-b-4 border-amber-300 flex items-center justify-center text-3xl mx-auto shadow-inner">
              <Flame className="w-10 h-10 text-amber-500 fill-amber-500 animate-pulse" />
            </div>

            <h3 className="text-2xl font-black text-slate-800">
              {userProfile.streakCount} Day Streak!
            </h3>

            <p className="text-xs text-slate-500 font-medium">
              Complete at least 1 lesson every calendar day to keep your streak alive.
            </p>

            <div className="p-3 bg-amber-50 rounded-2xl border-2 border-amber-200 text-left text-xs font-bold text-amber-900 space-y-1">
              <div className="flex justify-between">
                <span>Record Streak:</span>
                <span className="font-extrabold">{userProfile.longestStreak} Days</span>
              </div>
              <div className="flex justify-between">
                <span>Streak Freezes:</span>
                <span className="font-extrabold">{userProfile.streakFreezeCount} Available</span>
              </div>
            </div>

            <button
              onClick={() => setShowStreakInfoModal(false)}
              className="w-full py-3 bg-amber-500 hover:bg-amber-400 text-white font-black rounded-2xl border-b-4 border-amber-700 uppercase tracking-wider text-sm cursor-pointer"
            >
              KEEP STUDYING
            </button>
          </div>
        </div>
      )}

      {/* Share / Group Study Modal */}
      {shareModalItem && (
        <ShareModal
          itemType={shareModalItem.type}
          item={shareModalItem.item}
          containedGuides={
            shareModalItem.type === 'folder'
              ? guides.filter((g) => g.folderId === shareModalItem.item.id)
              : undefined
          }
          currentUser={userProfile}
          onClose={() => setShareModalItem(null)}
        />
      )}

      {/* Notifications / Alerts Center Modal */}
      {showNotificationsModal && (
        <NotificationsModal
          notifications={notifications}
          currentUser={userProfile}
          userGuides={guides}
          userFolders={folders}
          onClose={() => setShowNotificationsModal(false)}
          onAccessGranted={(itemType, item) => {
            if (itemType === 'guide' && item.id) {
              handleSelectGuide(item.id);
            }
          }}
        />
      )}

      {/* Share Link Invite Handler Modal */}
      {linkInviteParams && (
        <LinkInviteModal
          params={linkInviteParams}
          currentUser={userProfile}
          hasExistingAccess={
            linkInviteParams.itemType === 'folder'
              ? folders.some((f) => f.id === linkInviteParams.itemId)
              : guides.some((g) => g.id === linkInviteParams.itemId)
          }
          onOpenItem={(itemType, itemId) => {
            if (itemType === 'guide') {
              handleSelectGuide(itemId);
            } else {
              setActiveFolderId(itemId);
              setActiveTab('guides');
            }
          }}
          onClose={() => setLinkInviteParams(null)}
        />
      )}
    </div>
  );
}
