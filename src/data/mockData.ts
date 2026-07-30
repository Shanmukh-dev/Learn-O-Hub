import { StudyGuide, Folder, UserProfile, Achievement } from '../types';

export const INITIAL_FOLDERS: Folder[] = [];

export const INITIAL_GUIDES: StudyGuide[] = [];

export const INITIAL_USER_PROFILE: UserProfile = {
  id: 'usr_new_learner',
  name: 'Student Learner',
  email: 'learner@example.com',
  avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=250&q=80',
  totalXp: 0,
  streakCount: 0,
  longestStreak: 0,
  lastStudiedDate: '',
  streakFreezeCount: 0,
  hearts: 5,
  maxHearts: 5,
  joinedDate: new Date().toISOString().split('T')[0],
  completedLessonIds: [],
  activeGuideId: undefined,
  activeDays: [],
};

export const INITIAL_ACHIEVEMENTS: Achievement[] = [
  {
    id: 'ach_first_step',
    title: 'First Step',
    description: 'Complete your first study lesson',
    icon: '🚀',
    unlocked: false,
    progress: 0,
    maxProgress: 1,
  },
  {
    id: 'ach_streak_3',
    title: 'On Fire!',
    description: 'Reach a 3-day study streak',
    icon: '🔥',
    unlocked: false,
    progress: 0,
    maxProgress: 3,
  },
  {
    id: 'ach_xp_100',
    title: 'Knowledge Scholar',
    description: 'Earn 100 total XP across guides',
    icon: '⚡',
    unlocked: false,
    progress: 0,
    maxProgress: 100,
  },
  {
    id: 'ach_master_guide',
    title: 'Guide Master',
    description: 'Complete 100% of all lessons in any Study Guide',
    icon: '🏆',
    unlocked: false,
    progress: 0,
    maxProgress: 100,
  },
];

