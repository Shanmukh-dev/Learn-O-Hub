import { initializeApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  setDoc,
  collection,
  onSnapshot,
  deleteDoc,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { StudyGuide, Folder, UserProfile, Achievement, MistakeRecord, AppNotification } from '../types';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId || undefined);
export const googleProvider = new GoogleAuthProvider();

// Auth helper functions
export const loginWithGoogle = async () => {
  return await signInWithPopup(auth, googleProvider);
};

export const registerWithEmail = async (email: string, pass: string) => {
  return await createUserWithEmailAndPassword(auth, email, pass);
};

export const loginWithEmail = async (email: string, pass: string) => {
  return await signInWithEmailAndPassword(auth, email, pass);
};

export const logoutUser = async () => {
  return await signOut(auth);
};

// Firestore Sync functions

// Helper to strip undefined values which Firestore setDoc rejects
const sanitizeForFirestore = <T>(data: T): T => {
  return JSON.parse(JSON.stringify(data));
};

// User Profile
export const fetchOrCreateUserProfile = async (
  user: User,
  initialUserId?: string,
  initialName?: string
): Promise<UserProfile> => {
  const userRef = doc(db, 'users', user.uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = snap.data() as UserProfile;
    let updated = false;

    if (initialUserId && (!existing.userId || existing.userId !== initialUserId)) {
      existing.userId = initialUserId;
      updated = true;
    }
    if (initialName && existing.name !== initialName) {
      existing.name = initialName;
      updated = true;
    }
    if (!existing.followingIds) {
      existing.followingIds = [];
      updated = true;
    }

    if (updated) {
      await setDoc(userRef, sanitizeForFirestore(existing), { merge: true });
    }

    return existing;
  } else {
    const defaultProfile: UserProfile = {
      id: user.uid,
      userId: initialUserId || '',
      name: initialName || user.displayName || user.email?.split('@')[0] || 'Learner',
      email: user.email || 'learner@example.com',
      avatarUrl:
        user.photoURL ||
        'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
      totalXp: 0,
      streakCount: 0,
      longestStreak: 0,
      lastStudiedDate: '',
      streakFreezeCount: 0,
      hearts: 5,
      maxHearts: 5,
      joinedDate: new Date().toISOString().split('T')[0],
      completedLessonIds: [],
      activeDays: [],
      followingIds: [],
    };

    await setDoc(userRef, sanitizeForFirestore(defaultProfile));
    return defaultProfile;
  }
};

export const syncUserProfileToCloud = async (userId: string, profile: UserProfile) => {
  if (!userId) return;
  const userRef = doc(db, 'users', userId);
  await setDoc(userRef, sanitizeForFirestore(profile), { merge: true });
};

// Folders Realtime Sync
export const subscribeUserFolders = (
  userId: string,
  onUpdate: (folders: Folder[]) => void
) => {
  const foldersCol = collection(db, 'users', userId, 'folders');
  return onSnapshot(foldersCol, (snap) => {
    const foldersList: Folder[] = [];
    snap.forEach((d) => {
      foldersList.push(d.data() as Folder);
    });
    onUpdate(foldersList);
  });
};

export const saveFolderToCloud = async (userId: string, folder: Folder) => {
  if (!userId) return;
  const folderRef = doc(db, 'users', userId, 'folders', folder.id);
  await setDoc(folderRef, sanitizeForFirestore(folder));
};

export const deleteFolderFromCloud = async (userId: string, folderId: string) => {
  if (!userId) return;
  const folderRef = doc(db, 'users', userId, 'folders', folderId);
  await deleteDoc(folderRef);
};

// Study Guides Realtime Sync
export const subscribeUserGuides = (
  userId: string,
  onUpdate: (guides: StudyGuide[]) => void
) => {
  const guidesCol = collection(db, 'users', userId, 'guides');
  return onSnapshot(guidesCol, (snap) => {
    const guidesList: StudyGuide[] = [];
    snap.forEach((d) => {
      guidesList.push(d.data() as StudyGuide);
    });
    // Sort by createdAt desc
    guidesList.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
    onUpdate(guidesList);
  });
};

export const saveGuideToCloud = async (userId: string, guide: StudyGuide) => {
  if (!userId) return;
  const guideRef = doc(db, 'users', userId, 'guides', guide.id);
  await setDoc(guideRef, sanitizeForFirestore(guide));
};

export const deleteGuideFromCloud = async (userId: string, guideId: string) => {
  if (!userId) return;
  const guideRef = doc(db, 'users', userId, 'guides', guideId);
  await deleteDoc(guideRef);
};

// Achievements Realtime Sync
export const subscribeUserAchievements = (
  userId: string,
  onUpdate: (achievements: Achievement[]) => void
) => {
  const achCol = collection(db, 'users', userId, 'achievements');
  return onSnapshot(achCol, (snap) => {
    const achList: Achievement[] = [];
    snap.forEach((d) => {
      achList.push(d.data() as Achievement);
    });
    onUpdate(achList);
  });
};

export const saveAchievementToCloud = async (userId: string, ach: Achievement) => {
  if (!userId) return;
  const achRef = doc(db, 'users', userId, 'achievements', ach.id);
  await setDoc(achRef, sanitizeForFirestore(ach));
};

// Mistakes Realtime Sync
export const subscribeUserMistakes = (
  userId: string,
  onUpdate: (mistakes: MistakeRecord[]) => void
) => {
  const mistakesCol = collection(db, 'users', userId, 'mistakes');
  return onSnapshot(mistakesCol, (snap) => {
    const mistakeList: MistakeRecord[] = [];
    snap.forEach((d) => {
      mistakeList.push(d.data() as MistakeRecord);
    });
    onUpdate(mistakeList);
  });
};

export const saveMistakeToCloud = async (userId: string, mistake: MistakeRecord) => {
  if (!userId) return;
  const mistakeRef = doc(db, 'users', userId, 'mistakes', mistake.id);
  await setDoc(mistakeRef, sanitizeForFirestore(mistake));
};

export const deleteMistakeFromCloud = async (userId: string, mistakeId: string) => {
  if (!userId) return;
  const mistakeRef = doc(db, 'users', userId, 'mistakes', mistakeId);
  await deleteDoc(mistakeRef);
};

// User ID Availability & Validation Helper
export const checkUserIdAvailability = async (
  candidateUserId: string,
  excludeUid?: string
): Promise<boolean> => {
  if (!candidateUserId || candidateUserId.trim().length === 0) return false;
  const clean = candidateUserId.trim().toLowerCase();
  
  try {
    const usersCol = collection(db, 'users');
    const q = query(usersCol, where('userId', '==', clean));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return true;

    // If the only matching doc is current user's own profile, it's available for them
    if (excludeUid) {
      const isOwnProfile = snapshot.docs.every((d) => d.id === excludeUid);
      if (isOwnProfile) return true;
    }

    return false;
  } catch (err) {
    console.error('Error checking userId availability:', err);
    return false;
  }
};

// Generate available Unique User ID suggestions
export const generateSuggestedUserIds = async (
  baseInput: string,
  excludeUid?: string
): Promise<string[]> => {
  let base = baseInput.toLowerCase().replace(/[^a-z0-9_$]/g, '');
  if (!base || base.length < 2) {
    base = 'learner';
  }

  const rawCandidates = [
    `${base}_1`,
    `${base}$99`,
    `study_${base}`,
    `${base}_xp`,
    `${base}$7`,
    `learner_${base}`,
    `${base}_88`,
  ];

  const uniqueCandidates = Array.from(new Set(rawCandidates)).filter(
    (c) => c.length >= 3 && c.length <= 25
  );

  const availableSuggestions: string[] = [];

  for (const cand of uniqueCandidates) {
    if (availableSuggestions.length >= 3) break;
    const isAvail = await checkUserIdAvailability(cand, excludeUid);
    if (isAvail) {
      availableSuggestions.push(cand);
    }
  }

  // Fallback random generation if needed
  let attempts = 0;
  while (availableSuggestions.length < 3 && attempts < 20) {
    attempts++;
    const randCand = `${base}_${Math.floor(10 + Math.random() * 89)}`;
    if (!availableSuggestions.includes(randCand)) {
      const isAvail = await checkUserIdAvailability(randCand, excludeUid);
      if (isAvail) {
        availableSuggestions.push(randCand);
      }
    }
  }

  return availableSuggestions;
};

// Fetch all learners for friends discovery & follow system
export const fetchAllLearners = async (): Promise<UserProfile[]> => {
  try {
    const usersCol = collection(db, 'users');
    const snap = await getDocs(usersCol);
    const list: UserProfile[] = [];
    snap.forEach((d) => {
      const data = d.data() as UserProfile;
      list.push(data);
    });
    return list;
  } catch (err) {
    console.error('Error fetching learners:', err);
    return [];
  }
};

// Follow / Unfollow user toggle
export const toggleFollowUser = async (
  currentUserId: string,
  targetUserIdOrUid: string
): Promise<string[]> => {
  if (!currentUserId || !targetUserIdOrUid) return [];
  const userRef = doc(db, 'users', currentUserId);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return [];

  const profile = snap.data() as UserProfile;
  const currentFollowing = profile.followingIds || [];

  let updatedFollowing: string[];
  if (currentFollowing.includes(targetUserIdOrUid)) {
    updatedFollowing = currentFollowing.filter((id) => id !== targetUserIdOrUid);
  } else {
    updatedFollowing = [...currentFollowing, targetUserIdOrUid];
  }

  await setDoc(userRef, { followingIds: updatedFollowing }, { merge: true });
  return updatedFollowing;
};

// ==========================================
// GROUP STUDY INVITATIONS & NOTIFICATIONS
// ==========================================

// Send a group study invitation to a friend/learner
export const sendGroupStudyInvitation = async (
  sender: UserProfile,
  recipient: UserProfile,
  itemType: 'folder' | 'guide',
  item: Folder | StudyGuide,
  containedGuides: StudyGuide[] = []
): Promise<void> => {
  const notifRef = doc(collection(db, 'notifications'));
  const newNotif: AppNotification = {
    id: notifRef.id,
    type: 'invitation',
    senderUid: sender.id,
    senderName: sender.name,
    senderUserId: sender.userId,
    senderEmail: sender.email,
    recipientUid: recipient.id,
    recipientUserId: recipient.userId,
    recipientEmail: recipient.email,
    itemType,
    itemId: item.id,
    itemTitle: itemType === 'folder' ? (item as Folder).name : (item as StudyGuide).title,
    folderColor: itemType === 'folder' ? (item as Folder).color : undefined,
    itemOwnerUid: sender.id,
    itemOwnerName: sender.name,
    itemOwnerUserId: sender.userId,
    status: 'pending',
    createdAt: new Date().toISOString(),
    itemSnapshot: sanitizeForFirestore(item),
    containedGuides: containedGuides.map((g) => sanitizeForFirestore(g)),
  };

  await setDoc(notifRef, sanitizeForFirestore(newNotif));
};

// Send an access request via share link
export const sendAccessRequest = async (
  requestor: UserProfile,
  itemOwnerUid: string,
  itemOwnerName: string,
  itemOwnerUserId: string,
  itemType: 'folder' | 'guide',
  itemId: string,
  itemTitle: string,
  folderColor?: string
): Promise<void> => {
  const notifRef = doc(collection(db, 'notifications'));
  const newNotif: AppNotification = {
    id: notifRef.id,
    type: 'access_request',
    senderUid: requestor.id,
    senderName: requestor.name,
    senderUserId: requestor.userId,
    senderEmail: requestor.email,
    recipientUid: itemOwnerUid,
    recipientUserId: itemOwnerUserId,
    itemType,
    itemId,
    itemTitle,
    folderColor,
    itemOwnerUid,
    itemOwnerName,
    itemOwnerUserId,
    status: 'pending',
    createdAt: new Date().toISOString(),
  };

  await setDoc(notifRef, sanitizeForFirestore(newNotif));
};

// Listen to notifications for the current logged-in user
export const listenToUserNotifications = (
  userUid: string,
  callback: (notifications: AppNotification[]) => void
): (() => void) => {
  if (!userUid) return () => {};

  const notifCol = collection(db, 'notifications');
  const q = query(notifCol, where('recipientUid', '==', userUid));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: AppNotification[] = [];
      snapshot.forEach((docSnap) => {
        list.push(docSnap.data() as AppNotification);
      });
      // Sort newest first
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      callback(list);
    },
    (err) => {
      console.error('Error listening to notifications:', err);
    }
  );
};

// Respond to Invitation (Accept or Decline)
export const respondToInvitation = async (
  notif: AppNotification,
  accept: boolean,
  recipientProfile: UserProfile,
  onAccessGranted?: (itemType: 'folder' | 'guide', item: any, containedGuides?: StudyGuide[]) => void
): Promise<void> => {
  const notifRef = doc(db, 'notifications', notif.id);

  if (!accept) {
    await setDoc(notifRef, { status: 'declined' }, { merge: true });
    return;
  }

  // 1. Mark notification accepted
  await setDoc(notifRef, { status: 'accepted' }, { merge: true });

  // 2. Add item to recipient's library
  if (notif.itemSnapshot) {
    if (notif.itemType === 'folder') {
      const folderData: Folder = {
        ...notif.itemSnapshot,
        isGroupStudy: true,
        ownerUid: notif.itemOwnerUid,
        ownerName: notif.itemOwnerName,
        ownerUserId: notif.itemOwnerUserId,
      };
      await setDoc(
        doc(db, 'users', recipientProfile.id, 'folders', folderData.id),
        sanitizeForFirestore(folderData)
      );

      // Copy contained guides if present
      if (notif.containedGuides && notif.containedGuides.length > 0) {
        for (const guide of notif.containedGuides) {
          const guideData: StudyGuide = {
            ...guide,
            folderId: folderData.id,
            isGroupStudy: true,
            ownerUid: notif.itemOwnerUid,
            ownerName: notif.itemOwnerName,
            ownerUserId: notif.itemOwnerUserId,
          };
          await setDoc(
            doc(db, 'users', recipientProfile.id, 'guides', guideData.id),
            sanitizeForFirestore(guideData)
          );
        }
      }

      if (onAccessGranted) {
        onAccessGranted('folder', folderData, notif.containedGuides);
      }
    } else {
      const guideData: StudyGuide = {
        ...notif.itemSnapshot,
        isGroupStudy: true,
        ownerUid: notif.itemOwnerUid,
        ownerName: notif.itemOwnerName,
        ownerUserId: notif.itemOwnerUserId,
      };
      await setDoc(
        doc(db, 'users', recipientProfile.id, 'guides', guideData.id),
        sanitizeForFirestore(guideData)
      );

      if (onAccessGranted) {
        onAccessGranted('guide', guideData);
      }
    }
  }

  // 3. Send confirmation notification back to sender/owner
  const responseNotifRef = doc(collection(db, 'notifications'));
  const responseNotif: AppNotification = {
    id: responseNotifRef.id,
    type: 'invitation_accepted',
    senderUid: recipientProfile.id,
    senderName: recipientProfile.name,
    senderUserId: recipientProfile.userId,
    recipientUid: notif.senderUid,
    recipientUserId: notif.senderUserId,
    itemType: notif.itemType,
    itemId: notif.itemId,
    itemTitle: notif.itemTitle,
    itemOwnerUid: notif.itemOwnerUid,
    status: 'accepted',
    createdAt: new Date().toISOString(),
  };

  await setDoc(responseNotifRef, sanitizeForFirestore(responseNotif));
};

// Owner responds to Access Request
export const respondToAccessRequest = async (
  notif: AppNotification,
  allow: boolean,
  ownerProfile: UserProfile,
  itemSnapshot?: any,
  containedGuides?: StudyGuide[]
): Promise<void> => {
  const notifRef = doc(db, 'notifications', notif.id);

  if (!allow) {
    await setDoc(notifRef, { status: 'declined' }, { merge: true });

    // Send decline notification back to requestor
    const responseNotifRef = doc(collection(db, 'notifications'));
    const responseNotif: AppNotification = {
      id: responseNotifRef.id,
      type: 'access_declined',
      senderUid: ownerProfile.id,
      senderName: ownerProfile.name,
      senderUserId: ownerProfile.userId,
      recipientUid: notif.senderUid,
      recipientUserId: notif.senderUserId,
      itemType: notif.itemType,
      itemId: notif.itemId,
      itemTitle: notif.itemTitle,
      itemOwnerUid: ownerProfile.id,
      status: 'declined',
      createdAt: new Date().toISOString(),
    };
    await setDoc(responseNotifRef, sanitizeForFirestore(responseNotif));
    return;
  }

  // Allow access
  await setDoc(notifRef, { status: 'accepted' }, { merge: true });

  // Grant item to requester's library
  if (itemSnapshot) {
    if (notif.itemType === 'folder') {
      const folderData: Folder = {
        ...itemSnapshot,
        isGroupStudy: true,
        ownerUid: ownerProfile.id,
        ownerName: ownerProfile.name,
        ownerUserId: ownerProfile.userId,
      };
      await setDoc(
        doc(db, 'users', notif.senderUid, 'folders', folderData.id),
        sanitizeForFirestore(folderData)
      );

      if (containedGuides && containedGuides.length > 0) {
        for (const guide of containedGuides) {
          const guideData: StudyGuide = {
            ...guide,
            folderId: folderData.id,
            isGroupStudy: true,
            ownerUid: ownerProfile.id,
            ownerName: ownerProfile.name,
            ownerUserId: ownerProfile.userId,
          };
          await setDoc(
            doc(db, 'users', notif.senderUid, 'guides', guideData.id),
            sanitizeForFirestore(guideData)
          );
        }
      }
    } else {
      const guideData: StudyGuide = {
        ...itemSnapshot,
        isGroupStudy: true,
        ownerUid: ownerProfile.id,
        ownerName: ownerProfile.name,
        ownerUserId: ownerProfile.userId,
      };
      await setDoc(
        doc(db, 'users', notif.senderUid, 'guides', guideData.id),
        sanitizeForFirestore(guideData)
      );
    }
  }

  // Send access granted notification to requestor
  const responseNotifRef = doc(collection(db, 'notifications'));
  const responseNotif: AppNotification = {
    id: responseNotifRef.id,
    type: 'access_granted',
    senderUid: ownerProfile.id,
    senderName: ownerProfile.name,
    senderUserId: ownerProfile.userId,
    recipientUid: notif.senderUid,
    recipientUserId: notif.senderUserId,
    itemType: notif.itemType,
    itemId: notif.itemId,
    itemTitle: notif.itemTitle,
    itemOwnerUid: ownerProfile.id,
    status: 'accepted',
    createdAt: new Date().toISOString(),
  };

  await setDoc(responseNotifRef, sanitizeForFirestore(responseNotif));
};

