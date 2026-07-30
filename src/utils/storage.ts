import { StudyGuide, Folder, UserProfile, Achievement, MistakeRecord } from '../types';
import {
  INITIAL_FOLDERS,
  INITIAL_GUIDES,
  INITIAL_USER_PROFILE,
  INITIAL_ACHIEVEMENTS,
} from '../data/mockData';

const KEYS = {
  FOLDERS: 'studypath_folders_v2',
  GUIDES: 'studypath_guides_v2',
  PROFILE: 'studypath_profile_v2',
  ACHIEVEMENTS: 'studypath_achievements_v2',
  MISTAKES: 'studypath_mistakes_v2',
};

export function loadFolders(): Folder[] {
  try {
    const raw = localStorage.getItem(KEYS.FOLDERS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading folders:', e);
  }
  saveFolders(INITIAL_FOLDERS);
  return INITIAL_FOLDERS;
}

export function saveFolders(folders: Folder[]) {
  localStorage.setItem(KEYS.FOLDERS, JSON.stringify(folders));
}

export function loadGuides(): StudyGuide[] {
  try {
    const raw = localStorage.getItem(KEYS.GUIDES);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading guides:', e);
  }
  saveGuides(INITIAL_GUIDES);
  return INITIAL_GUIDES;
}

export function saveGuides(guides: StudyGuide[]) {
  localStorage.setItem(KEYS.GUIDES, JSON.stringify(guides));
}

export function loadUserProfile(): UserProfile {
  try {
    const raw = localStorage.getItem(KEYS.PROFILE);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading profile:', e);
  }
  saveUserProfile(INITIAL_USER_PROFILE);
  return INITIAL_USER_PROFILE;
}

export function saveUserProfile(profile: UserProfile) {
  localStorage.setItem(KEYS.PROFILE, JSON.stringify(profile));
}

export function loadAchievements(): Achievement[] {
  try {
    const raw = localStorage.getItem(KEYS.ACHIEVEMENTS);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading achievements:', e);
  }
  saveAchievements(INITIAL_ACHIEVEMENTS);
  return INITIAL_ACHIEVEMENTS;
}

export function saveAchievements(achievements: Achievement[]) {
  localStorage.setItem(KEYS.ACHIEVEMENTS, JSON.stringify(achievements));
}

export function loadMistakes(): MistakeRecord[] {
  try {
    const raw = localStorage.getItem(KEYS.MISTAKES);
    if (raw) return JSON.parse(raw);
  } catch (e) {
    console.error('Error loading mistakes:', e);
  }
  return [];
}

export function saveMistake(record: MistakeRecord) {
  const current = loadMistakes();
  // avoid exact duplicate prompts
  const filtered = current.filter((m) => m.questionPrompt !== record.questionPrompt);
  const updated = [record, ...filtered];
  localStorage.setItem(KEYS.MISTAKES, JSON.stringify(updated));
}

export function removeMistake(id: string) {
  const current = loadMistakes();
  const updated = current.filter((m) => m.id !== id);
  localStorage.setItem(KEYS.MISTAKES, JSON.stringify(updated));
}

// Validate user streak status without marking today as studied unless practice occurred
export function validateAndCheckStreak(profile: UserProfile): UserProfile {
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const lastDate = profile.lastStudiedDate;

  if (!lastDate) {
    if (profile.streakCount !== 0) {
      const updated = { ...profile, streakCount: 0 };
      saveUserProfile(updated);
      return updated;
    }
    return profile;
  }

  if (lastDate === today) {
    // Already practiced today, streak is current
    return profile;
  }

  const lastParts = lastDate.split('-').map(Number);
  const todayParts = today.split('-').map(Number);
  const lastUtc = Date.UTC(lastParts[0], lastParts[1] - 1, lastParts[2]);
  const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const diffDays = Math.round((todayUtc - lastUtc) / (1000 * 60 * 60 * 24));

  if (diffDays <= 1) {
    // Practiced yesterday (or earlier today), streak remains active
    return profile;
  }

  // diffDays > 1 means user missed at least one full day -> missing a day breaks the streak!
  if (profile.streakCount !== 0) {
    const updatedProfile: UserProfile = {
      ...profile,
      streakCount: 0,
    };
    saveUserProfile(updatedProfile);
    return updatedProfile;
  }

  return profile;
}

// Record practice activity and update calendar day streak ONLY when user practices
export function updateStreakOnActivity(profile: UserProfile): UserProfile {
  const validated = validateAndCheckStreak(profile);
  const today = new Date().toISOString().split('T')[0]; // YYYY-MM-DD
  const lastDate = validated.lastStudiedDate;

  if (lastDate === today) {
    // Already practiced today
    if (!validated.activeDays.includes(today)) {
      const updated = {
        ...validated,
        activeDays: [today, ...validated.activeDays],
      };
      saveUserProfile(updated);
      return updated;
    }
    return validated;
  }

  const updatedActiveDays = Array.from(new Set([today, ...validated.activeDays]));

  if (!lastDate) {
    // First practice session ever
    const newProfile: UserProfile = {
      ...validated,
      streakCount: 1,
      longestStreak: Math.max(validated.longestStreak, 1),
      lastStudiedDate: today,
      activeDays: updatedActiveDays,
    };
    saveUserProfile(newProfile);
    return newProfile;
  }

  const lastParts = lastDate.split('-').map(Number);
  const todayParts = today.split('-').map(Number);
  const lastUtc = Date.UTC(lastParts[0], lastParts[1] - 1, lastParts[2]);
  const todayUtc = Date.UTC(todayParts[0], todayParts[1] - 1, todayParts[2]);
  const diffDays = Math.round((todayUtc - lastUtc) / (1000 * 60 * 60 * 24));

  let newStreak = 1;

  if (diffDays === 1) {
    // Practiced yesterday -> consecutive day practice!
    newStreak = validated.streakCount + 1;
  } else {
    // Missed a day or more -> streak was broken, starting new streak at 1
    newStreak = 1;
  }

  const updatedProfile: UserProfile = {
    ...validated,
    streakCount: newStreak,
    longestStreak: Math.max(validated.longestStreak, newStreak),
    lastStudiedDate: today,
    activeDays: updatedActiveDays,
  };

  saveUserProfile(updatedProfile);
  return updatedProfile;
}

// Complete a lesson logic
export function recordLessonCompletion(
  guideId: string,
  lessonId: string,
  score: number,
  xpGained: number,
  newMistakes: MistakeRecord[],
  existingGuides?: StudyGuide[],
  existingProfile?: UserProfile
): { updatedGuides: StudyGuide[]; updatedProfile: UserProfile } {
  let guides = existingGuides && existingGuides.length > 0 ? [...existingGuides] : loadGuides();
  let profile = existingProfile ? { ...existingProfile } : loadUserProfile();

  // Save any mistakes
  newMistakes.forEach((m) => saveMistake(m));

  // Update guide lesson state
  guides = guides.map((guide) => {
    if (guide.id !== guideId) return guide;

    let lessonFound = false;
    let newCompletedCount = 0;
    let totalLessonCount = 0;

    const updatedSections = guide.sections.map((sec) => {
      const updatedLessons = sec.lessons.map((les) => {
        totalLessonCount++;
        if (les.completed) newCompletedCount++;

        if (les.id === lessonId) {
          lessonFound = true;
          if (!les.completed) {
            newCompletedCount++;
          }
          return {
            ...les,
            completed: true,
            score: Math.max(les.score || 0, score),
            completedAt: new Date().toISOString(),
          };
        }
        return les;
      });
      return { ...sec, lessons: updatedLessons };
    });

    return {
      ...guide,
      sections: updatedSections,
      completedLessons: newCompletedCount,
      totalLessons: totalLessonCount || guide.totalLessons,
      xpEarned: guide.xpEarned + xpGained,
      lastStudiedAt: new Date().toISOString(),
    };
  });

  saveGuides(guides);

  // Update user profile XP, completed IDs, and streak
  profile.totalXp += xpGained;
  if (!profile.completedLessonIds.includes(lessonId)) {
    profile.completedLessonIds = [...profile.completedLessonIds, lessonId];
  }

  // Update streak
  profile = updateStreakOnActivity(profile);

  // Check achievements
  let achievements = loadAchievements();
  achievements = achievements.map((ach) => {
    if (ach.id === 'ach_first_step') {
      return { ...ach, unlocked: true, progress: 1 };
    }
    if (ach.id === 'ach_streak_3') {
      return {
        ...ach,
        progress: profile.streakCount,
        unlocked: profile.streakCount >= 3,
      };
    }
    if (ach.id === 'ach_xp_100') {
      return {
        ...ach,
        progress: Math.min(100, profile.totalXp),
        unlocked: profile.totalXp >= 100,
      };
    }
    return ach;
  });
  saveAchievements(achievements);

  return { updatedGuides: guides, updatedProfile: profile };
}
