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
  updateDoc,
  collection,
  onSnapshot,
  deleteDoc,
  query,
  where,
  getDocs,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { StudyGuide, Folder, UserProfile, Achievement, MistakeRecord, AppNotification, GroupMember, StudyGroup, GroupMessage } from '../types';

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

  // If this folder is shared or has members, sync folder and all its guides to all members
  if (folder.members && folder.members.length > 0) {
    // 1. Sync folder doc to all members
    for (const member of folder.members) {
      if (member.uid !== userId) {
        try {
          const memberFolderRef = doc(db, 'users', member.uid, 'folders', folder.id);
          await setDoc(memberFolderRef, sanitizeForFirestore(folder));
        } catch (err) {
          console.error(`Error syncing folder ${folder.id} to member ${member.uid}:`, err);
        }
      }
    }

    // 2. Fetch all guides in this folder for current user and sync them to all members
    try {
      const guidesCol = collection(db, 'users', userId, 'guides');
      const q = query(guidesCol, where('folderId', '==', folder.id));
      const snap = await getDocs(q);
      const containedGuides: StudyGuide[] = [];
      snap.forEach((d) => {
        containedGuides.push(d.data() as StudyGuide);
      });

      for (const g of containedGuides) {
        const updatedGuide: StudyGuide = {
          ...g,
          isGroupStudy: true,
          members: folder.members,
          groupId: folder.groupId || g.groupId,
          ownerUid: folder.ownerUid || g.ownerUid || userId,
          ownerName: folder.ownerName || g.ownerName,
          ownerUserId: folder.ownerUserId || g.ownerUserId,
        };

        // Update owner copy
        await setDoc(doc(db, 'users', userId, 'guides', g.id), sanitizeForFirestore(updatedGuide));

        // Sync to all members
        for (const member of folder.members) {
          if (member.uid !== userId) {
            await setDoc(
              doc(db, 'users', member.uid, 'guides', g.id),
              sanitizeForFirestore(updatedGuide)
            );
          }
        }
      }
    } catch (err) {
      console.error(`Error syncing contained guides for folder ${folder.id}:`, err);
    }
  }
};

export const deleteFolderFromCloud = async (
  userId: string,
  folderId: string,
  folder?: Folder,
  containedGuides?: StudyGuide[],
  currentUserProfile?: UserProfile
) => {
  if (!userId) return;

  // 1. Delete folder from deleting user's store
  const folderRef = doc(db, 'users', userId, 'folders', folderId);
  await deleteDoc(folderRef);

  // 2. Delete shared link reference if present
  try {
    await deleteDoc(doc(db, 'shared_folders', folderId));
  } catch (err) {
    // Ignore error if shared_folders doc does not exist
  }

  // 3. If deleting user is the owner and there are members, delete for members & send notification
  if (folder) {
    const isOwner = !folder.ownerUid || folder.ownerUid === userId;
    const members = folder.members || [];
    if (isOwner && members.length > 0) {
      for (const member of members) {
        if (member.uid !== userId) {
          try {
            await deleteDoc(doc(db, 'users', member.uid, 'folders', folderId));

            if (containedGuides && containedGuides.length > 0) {
              for (const g of containedGuides) {
                await deleteDoc(doc(db, 'users', member.uid, 'guides', g.id));
              }
            }

            const notifRef = doc(collection(db, 'notifications'));
            const deleteNotif: AppNotification = {
              id: notifRef.id,
              type: 'material_deleted',
              senderUid: userId,
              senderName: currentUserProfile?.name || folder.ownerName || 'Group Owner',
              senderUserId: currentUserProfile?.userId || folder.ownerUserId,
              recipientUid: member.uid,
              recipientUserId: member.userId,
              itemType: 'folder',
              itemId: folderId,
              itemTitle: folder.name,
              itemOwnerUid: userId,
              status: 'info',
              createdAt: new Date().toISOString(),
            };
            await setDoc(notifRef, sanitizeForFirestore(deleteNotif));
          } catch (err) {
            console.error(`Error cascading folder deletion to member ${member.uid}:`, err);
          }
        }
      }
    }
  }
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

  let guideToSave: StudyGuide = { ...guide };

  // If the guide belongs to a folder, check if that folder is shared or linked to a group
  if (guideToSave.folderId) {
    try {
      const folderRef = doc(db, 'users', userId, 'folders', guideToSave.folderId);
      const folderSnap = await getDoc(folderRef);
      if (folderSnap.exists()) {
        const folderData = folderSnap.data() as Folder;
        if (
          folderData.isGroupStudy ||
          (folderData.members && folderData.members.length > 0) ||
          folderData.groupId
        ) {
          guideToSave.isGroupStudy = true;
          if (folderData.members && folderData.members.length > 0) {
            guideToSave.members = folderData.members;
          }
          if (folderData.groupId) {
            guideToSave.groupId = folderData.groupId;
          }
          if (folderData.ownerUid) {
            guideToSave.ownerUid = folderData.ownerUid;
            guideToSave.ownerName = folderData.ownerName;
            guideToSave.ownerUserId = folderData.ownerUserId;
          }
        }
      }
    } catch (err) {
      console.error('Error checking parent folder sharing status:', err);
    }
  }

  // Save to current user's guides collection
  const guideRef = doc(db, 'users', userId, 'guides', guideToSave.id);
  await setDoc(guideRef, sanitizeForFirestore(guideToSave));

  // If this guide has members, sync it to all members' guides collections
  if (guideToSave.members && guideToSave.members.length > 0) {
    for (const member of guideToSave.members) {
      if (member.uid !== userId) {
        try {
          const memberGuideRef = doc(db, 'users', member.uid, 'guides', guideToSave.id);
          await setDoc(memberGuideRef, sanitizeForFirestore(guideToSave));
        } catch (err) {
          console.error(`Error syncing guide ${guideToSave.id} to member ${member.uid}:`, err);
        }
      }
    }
  }

  // If linked to a study group, ensure group linkedGuideIds contains this guide id
  if (guideToSave.groupId) {
    try {
      const groupRef = doc(db, 'study_groups', guideToSave.groupId);
      const groupSnap = await getDoc(groupRef);
      if (groupSnap.exists()) {
        const groupData = groupSnap.data() as StudyGroup;
        const currentGuideIds = groupData.linkedGuideIds || [];
        if (!currentGuideIds.includes(guideToSave.id)) {
          await setDoc(
            groupRef,
            { linkedGuideIds: [...currentGuideIds, guideToSave.id], updatedAt: new Date().toISOString() },
            { merge: true }
          );
        }
      }
    } catch (err) {
      console.error('Error syncing guide to study group linkedGuideIds:', err);
    }
  }
};

export const deleteGuideFromCloud = async (
  userId: string,
  guideId: string,
  guide?: StudyGuide,
  currentUserProfile?: UserProfile
) => {
  if (!userId) return;

  // 1. Delete guide from deleting user's store
  const guideRef = doc(db, 'users', userId, 'guides', guideId);
  await deleteDoc(guideRef);

  // 2. Delete shared link reference if present
  try {
    await deleteDoc(doc(db, 'shared_guides', guideId));
  } catch (err) {
    // Ignore error if shared_guides doc does not exist
  }

  // 3. If deleting user is the owner and there are members, delete for members & send notification
  if (guide) {
    const isOwner = !guide.ownerUid || guide.ownerUid === userId;
    const members = guide.members || [];
    if (isOwner && members.length > 0) {
      for (const member of members) {
        if (member.uid !== userId) {
          try {
            await deleteDoc(doc(db, 'users', member.uid, 'guides', guideId));

            const notifRef = doc(collection(db, 'notifications'));
            const deleteNotif: AppNotification = {
              id: notifRef.id,
              type: 'material_deleted',
              senderUid: userId,
              senderName: currentUserProfile?.name || guide.ownerName || 'Group Owner',
              senderUserId: currentUserProfile?.userId || guide.ownerUserId,
              recipientUid: member.uid,
              recipientUserId: member.userId,
              itemType: 'guide',
              itemId: guideId,
              itemTitle: guide.title,
              itemOwnerUid: userId,
              status: 'info',
              createdAt: new Date().toISOString(),
            };
            await setDoc(notifRef, sanitizeForFirestore(deleteNotif));
          } catch (err) {
            console.error(`Error cascading guide deletion to member ${member.uid}:`, err);
          }
        }
      }
    }
  }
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

  // 2. Add item to recipient's library with updated members list
  if (notif.itemSnapshot) {
    const ownerMember: GroupMember = {
      uid: notif.itemOwnerUid,
      name: notif.itemOwnerName || 'Owner',
      userId: notif.itemOwnerUserId,
      role: 'owner',
    };
    const recipientMember: GroupMember = {
      uid: recipientProfile.id,
      name: recipientProfile.name,
      email: recipientProfile.email,
      userId: recipientProfile.userId,
      avatarUrl: recipientProfile.avatarUrl,
      role: 'member',
      joinedAt: new Date().toISOString(),
    };
    const existingMembers: GroupMember[] = notif.itemSnapshot.members || [];
    const mergedMembers = [ownerMember, ...existingMembers.filter((m) => m.uid !== ownerMember.uid), recipientMember];
    const uniqueMembers = Array.from(new Map(mergedMembers.map((m) => [m.uid, m])).values());

    if (notif.itemType === 'folder') {
      const folderData: Folder = {
        ...notif.itemSnapshot,
        isGroupStudy: true,
        ownerUid: notif.itemOwnerUid,
        ownerName: notif.itemOwnerName,
        ownerUserId: notif.itemOwnerUserId,
        members: uniqueMembers,
      };

      // Sync folder to all members
      for (const member of uniqueMembers) {
        await setDoc(
          doc(db, 'users', member.uid, 'folders', folderData.id),
          sanitizeForFirestore(folderData)
        );
      }

      // Fetch all guides currently in owner's folder to ensure complete sync
      let folderGuides: StudyGuide[] = [];
      try {
        const ownerGuidesCol = collection(db, 'users', notif.itemOwnerUid, 'guides');
        const q = query(ownerGuidesCol, where('folderId', '==', folderData.id));
        const snap = await getDocs(q);
        snap.forEach((d) => folderGuides.push(d.data() as StudyGuide));
      } catch (err) {
        console.error('Error querying owner guides for accepted invitation:', err);
      }

      if (folderGuides.length === 0 && notif.containedGuides && notif.containedGuides.length > 0) {
        folderGuides = notif.containedGuides;
      }

      for (const guide of folderGuides) {
        const guideData: StudyGuide = {
          ...guide,
          folderId: folderData.id,
          isGroupStudy: true,
          ownerUid: notif.itemOwnerUid,
          ownerName: notif.itemOwnerName,
          ownerUserId: notif.itemOwnerUserId,
          members: uniqueMembers,
        };

        for (const member of uniqueMembers) {
          await setDoc(
            doc(db, 'users', member.uid, 'guides', guideData.id),
            sanitizeForFirestore(guideData)
          );
        }
      }

      if (onAccessGranted) {
        onAccessGranted('folder', folderData, folderGuides);
      }
    } else {
      const guideData: StudyGuide = {
        ...notif.itemSnapshot,
        isGroupStudy: true,
        ownerUid: notif.itemOwnerUid,
        ownerName: notif.itemOwnerName,
        ownerUserId: notif.itemOwnerUserId,
        members: uniqueMembers,
      };
      await setDoc(
        doc(db, 'users', recipientProfile.id, 'guides', guideData.id),
        sanitizeForFirestore(guideData)
      );
      await setDoc(
        doc(db, 'users', notif.itemOwnerUid, 'guides', guideData.id),
        { isGroupStudy: true, members: uniqueMembers },
        { merge: true }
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
    const ownerMember: GroupMember = {
      uid: ownerProfile.id,
      name: ownerProfile.name,
      userId: ownerProfile.userId,
      role: 'owner',
    };
    const requestorMember: GroupMember = {
      uid: notif.senderUid,
      name: notif.senderName,
      userId: notif.senderUserId,
      email: notif.senderEmail,
      role: 'member',
      joinedAt: new Date().toISOString(),
    };
    const existingMembers: GroupMember[] = itemSnapshot.members || [];
    const mergedMembers = [ownerMember, ...existingMembers.filter((m) => m.uid !== ownerMember.uid), requestorMember];
    const uniqueMembers = Array.from(new Map(mergedMembers.map((m) => [m.uid, m])).values());

    if (notif.itemType === 'folder') {
      const folderData: Folder = {
        ...itemSnapshot,
        isGroupStudy: true,
        ownerUid: ownerProfile.id,
        ownerName: ownerProfile.name,
        ownerUserId: ownerProfile.userId,
        members: uniqueMembers,
      };

      // Sync folder to all members
      for (const member of uniqueMembers) {
        await setDoc(
          doc(db, 'users', member.uid, 'folders', folderData.id),
          sanitizeForFirestore(folderData)
        );
      }

      // Query owner's guides in folder
      let folderGuides: StudyGuide[] = [];
      try {
        const ownerGuidesCol = collection(db, 'users', ownerProfile.id, 'guides');
        const q = query(ownerGuidesCol, where('folderId', '==', folderData.id));
        const snap = await getDocs(q);
        snap.forEach((d) => folderGuides.push(d.data() as StudyGuide));
      } catch (err) {
        console.error('Error querying owner guides for access request:', err);
      }

      if (folderGuides.length === 0 && containedGuides && containedGuides.length > 0) {
        folderGuides = containedGuides;
      }

      for (const guide of folderGuides) {
        const guideData: StudyGuide = {
          ...guide,
          folderId: folderData.id,
          isGroupStudy: true,
          ownerUid: ownerProfile.id,
          ownerName: ownerProfile.name,
          ownerUserId: ownerProfile.userId,
          members: uniqueMembers,
        };

        for (const member of uniqueMembers) {
          await setDoc(
            doc(db, 'users', member.uid, 'guides', guideData.id),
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
        members: uniqueMembers,
      };
      await setDoc(
        doc(db, 'users', notif.senderUid, 'guides', guideData.id),
        sanitizeForFirestore(guideData)
      );
      await setDoc(
        doc(db, 'users', ownerProfile.id, 'guides', guideData.id),
        { isGroupStudy: true, members: uniqueMembers },
        { merge: true }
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

// Exit a group study item (folder or study guide)
export const exitGroupStudyItem = async (
  userUid: string,
  itemType: 'folder' | 'guide',
  itemId: string,
  ownerUid?: string
): Promise<void> => {
  if (!userUid || !itemId) return;

  // 1. Delete item from user's local cloud collection
  if (itemType === 'folder') {
    await deleteDoc(doc(db, 'users', userUid, 'folders', itemId));
  } else {
    await deleteDoc(doc(db, 'users', userUid, 'guides', itemId));
  }

  // 2. If ownerUid exists and is different from userUid, remove member from owner's item doc
  if (ownerUid && ownerUid !== userUid) {
    try {
      const colName = itemType === 'folder' ? 'folders' : 'guides';
      const ownerItemRef = doc(db, 'users', ownerUid, colName, itemId);
      const ownerSnap = await getDoc(ownerItemRef);
      if (ownerSnap.exists()) {
        const data = ownerSnap.data();
        const currentMembers: GroupMember[] = data.members || [];
        const updatedMembers = currentMembers.filter((m) => m.uid !== userUid);
        await setDoc(ownerItemRef, { members: updatedMembers }, { merge: true });
      }
    } catch (err) {
      console.error('Error updating owner members list on exit:', err);
    }
  }
};

// ==========================================
// STUDY GROUPS & GROUP CHATS
// ==========================================

// Subscribe to all Study Groups where user is owner or member
export const subscribeUserStudyGroups = (
  userId: string,
  onUpdate: (groups: StudyGroup[]) => void
): (() => void) => {
  if (!userId) return () => {};

  const groupsCol = collection(db, 'study_groups');

  return onSnapshot(
    groupsCol,
    (snap) => {
      const list: StudyGroup[] = [];
      snap.forEach((d) => {
        const data = d.data() as StudyGroup;
        const isMember =
          data.ownerUid === userId ||
          (data.members && data.members.some((m) => m.uid === userId));
        if (isMember) {
          list.push(data);
        }
      });

      // Sort newest or last updated first
      list.sort((a, b) => {
        const timeA = new Date(a.lastMessageAt || a.createdAt).getTime();
        const timeB = new Date(b.lastMessageAt || b.createdAt).getTime();
        return timeB - timeA;
      });

      onUpdate(list);
    },
    (err) => {
      console.error('Error listening to study groups:', err);
    }
  );
};

// Save / Update Study Group details
export const saveStudyGroupToCloud = async (group: StudyGroup): Promise<void> => {
  if (!group || !group.id) return;
  const groupRef = doc(db, 'study_groups', group.id);
  await setDoc(groupRef, sanitizeForFirestore(group), { merge: true });
};

// Delete Study Group
export const deleteStudyGroupFromCloud = async (groupId: string): Promise<void> => {
  if (!groupId) return;
  const groupRef = doc(db, 'study_groups', groupId);
  await deleteDoc(groupRef);
};

// Subscribe to Messages in a Study Group Chat
export const subscribeGroupMessages = (
  groupId: string,
  onUpdate: (messages: GroupMessage[]) => void
): (() => void) => {
  if (!groupId) return () => {};

  const messagesCol = collection(db, 'study_groups', groupId, 'messages');

  return onSnapshot(
    messagesCol,
    (snap) => {
      const list: GroupMessage[] = [];
      snap.forEach((d) => {
        list.push(d.data() as GroupMessage);
      });

      // Sort by createdAt ascending (oldest to newest)
      list.sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      onUpdate(list);
    },
    (err) => {
      console.error('Error listening to group chat messages:', err);
    }
  );
};

// Send a message in a Study Group Chat
export const sendGroupChatMessage = async (
  groupId: string,
  message: GroupMessage
): Promise<void> => {
  if (!groupId || !message) return;

  const msgRef = doc(db, 'study_groups', groupId, 'messages', message.id);
  await setDoc(msgRef, sanitizeForFirestore(message));

  // Update group's last message info
  const groupRef = doc(db, 'study_groups', groupId);
  await setDoc(
    groupRef,
    {
      lastMessageText: message.text,
      lastMessageAt: message.createdAt,
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
};

// Delete an individual message from a group chat
export const deleteGroupChatMessage = async (
  groupId: string,
  messageId: string
): Promise<void> => {
  if (!groupId || !messageId) return;
  const msgRef = doc(db, 'study_groups', groupId, 'messages', messageId);
  await deleteDoc(msgRef);
};

// Toggle emoji reaction on a group message
export const toggleGroupChatMessageReaction = async (
  groupId: string,
  messageId: string,
  emoji: string,
  userUid: string
): Promise<void> => {
  if (!groupId || !messageId || !emoji || !userUid) return;
  const msgRef = doc(db, 'study_groups', groupId, 'messages', messageId);
  const snap = await getDoc(msgRef);
  if (!snap.exists()) return;

  const data = snap.data() as GroupMessage;
  const currentReactions: Record<string, string[]> = data.reactions || {};
  const currentUsersForEmoji: string[] = currentReactions[emoji] || [];

  let updatedUsersForEmoji: string[];
  if (currentUsersForEmoji.includes(userUid)) {
    updatedUsersForEmoji = currentUsersForEmoji.filter((u) => u !== userUid);
  } else {
    updatedUsersForEmoji = [...currentUsersForEmoji, userUid];
  }

  const updatedReactions = { ...currentReactions };
  if (updatedUsersForEmoji.length > 0) {
    updatedReactions[emoji] = updatedUsersForEmoji;
  } else {
    delete updatedReactions[emoji];
  }

  await updateDoc(msgRef, { reactions: updatedReactions });
};

// Clear all message history in a group chat (Admin/Owner only)
export const clearGroupChatHistory = async (groupId: string): Promise<void> => {
  if (!groupId) return;
  const messagesCol = collection(db, 'study_groups', groupId, 'messages');
  const snap = await getDocs(messagesCol);
  const deletePromises = snap.docs.map((d) => deleteDoc(d.ref));
  await Promise.all(deletePromises);

  // Clear last message in group metadata
  const groupRef = doc(db, 'study_groups', groupId);
  await setDoc(
    groupRef,
    {
      lastMessageText: '',
      lastMessageAt: '',
      updatedAt: new Date().toISOString(),
    },
    { merge: true }
  );
};

// Automatically share linked materials to ALL group members without manual acceptance
export const syncGroupLinkedMaterials = async (
  group: StudyGroup,
  linkedFolders: Folder[],
  linkedGuides: StudyGuide[],
  allUserGuides: StudyGuide[]
): Promise<void> => {
  if (!group || !group.members || group.members.length === 0) return;

  // 1. Process linked Folders
  for (const folder of linkedFolders) {
    const updatedFolder: Folder = {
      ...folder,
      isGroupStudy: true,
      groupId: group.id,
      members: group.members,
    };

    // Find all guides contained inside this folder
    const folderGuides = allUserGuides.filter((g) => g.folderId === folder.id);

    // Sync folder & contained guides to every member's store
    for (const member of group.members) {
      try {
        await setDoc(
          doc(db, 'users', member.uid, 'folders', folder.id),
          sanitizeForFirestore(updatedFolder)
        );

        for (const g of folderGuides) {
          const updatedGuide: StudyGuide = {
            ...g,
            isGroupStudy: true,
            groupId: group.id,
            members: group.members,
          };
          await setDoc(
            doc(db, 'users', member.uid, 'guides', g.id),
            sanitizeForFirestore(updatedGuide)
          );
        }
      } catch (err) {
        console.error(`Error syncing folder ${folder.id} to member ${member.uid}:`, err);
      }
    }
  }

  // 2. Process standalone linked Guides
  for (const guide of linkedGuides) {
    const updatedGuide: StudyGuide = {
      ...guide,
      isGroupStudy: true,
      groupId: group.id,
      members: group.members,
    };

    for (const member of group.members) {
      try {
        await setDoc(
          doc(db, 'users', member.uid, 'guides', guide.id),
          sanitizeForFirestore(updatedGuide)
        );
      } catch (err) {
        console.error(`Error syncing guide ${guide.id} to member ${member.uid}:`, err);
      }
    }
  }
};


