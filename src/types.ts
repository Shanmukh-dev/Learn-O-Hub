export type DecompositionMode = 'unified' | 'per_material';

export type StudyDepth = 'quick' | 'medium' | 'deep';

export type FileType = 'pdf' | 'docx' | 'txt' | 'csv' | 'xlsx';

export interface SourceFile {
  id: string;
  name: string;
  type: FileType;
  size: number;
  rawTextPreview?: string;
  uploadedAt: string;
}

export interface GroupMember {
  uid: string;
  name: string;
  email?: string;
  userId?: string;
  avatarUrl?: string;
  role: 'owner' | 'member';
  joinedAt?: string;
}

export interface Folder {
  id: string;
  name: string;
  color: string;
  createdAt: string;
  sharedWithUserIds?: string[];
  isGroupStudy?: boolean;
  ownerUid?: string;
  ownerName?: string;
  ownerUserId?: string;
  members?: GroupMember[];
  groupId?: string;
}

export interface TeachingCard {
  id: string;
  title: string;
  badge?: string;
  content: string;
  keyTakeaway?: string;
  example?: string;
}

export interface Question {
  id: string;
  type: 'mcq' | 'short_answer';
  prompt: string;
  options?: string[]; // 4 options for MCQ
  correctAnswerIndex?: number; // 0-3
  correctAnswerText?: string;
  correctAnswer?: string;
  explanation?: string;
  modelAnswer?: string; // for short answer
  keywords?: string[];
}

export interface Lesson {
  id: string;
  sectionId: string;
  guideId: string;
  title: string;
  description: string;
  xpValue: number;
  estimatedMinutes: number;
  cards: TeachingCard[];
  questions: Question[];
  completed: boolean;
  score?: number;
  completedAt?: string;
}

export interface Section {
  id: string;
  guideId: string;
  title: string;
  description: string;
  sourceFileName?: string; // If per_material mode
  lessons: Lesson[];
}

export interface StudyGuide {
  id: string;
  title: string;
  description: string;
  folderId?: string;
  decompositionMode: DecompositionMode;
  studyDepth?: StudyDepth;
  sourceFiles: SourceFile[];
  sections: Section[];
  createdAt: string;
  totalLessons: number;
  completedLessons: number;
  xpEarned: number;
  lastStudiedAt?: string;
  lastAccessedAt?: string;
  sharedWithUserIds?: string[];
  isGroupStudy?: boolean;
  ownerUid?: string;
  ownerName?: string;
  ownerUserId?: string;
  members?: GroupMember[];
  groupId?: string;
}

export interface GroupMessage {
  id: string;
  groupId: string;
  senderUid: string;
  senderName: string;
  senderUserId?: string;
  senderAvatar?: string;
  text: string;
  createdAt: string;
  attachment?: {
    type: 'guide' | 'folder';
    id: string;
    title: string;
  };
  replyTo?: {
    id: string;
    senderName: string;
    text: string;
  };
  reactions?: Record<string, string[]>; // Map of emoji -> array of senderUids
}

export interface StudyGroup {
  id: string;
  name: string;
  description?: string;
  icon?: string;
  ownerUid: string;
  ownerName: string;
  ownerUserId?: string;
  members: GroupMember[];
  linkedFolderIds: string[];
  linkedGuideIds: string[];
  createdAt: string;
  updatedAt?: string;
  lastMessageText?: string;
  lastMessageAt?: string;
}

export interface AppNotification {
  id: string;
  type: 'invitation' | 'access_request' | 'access_granted' | 'access_declined' | 'invitation_accepted' | 'material_deleted';
  senderUid: string;
  senderName: string;
  senderUserId?: string;
  senderEmail?: string;
  recipientUid: string;
  recipientUserId?: string;
  recipientEmail?: string;
  itemType: 'folder' | 'guide';
  itemId: string;
  itemTitle: string;
  folderColor?: string;
  itemOwnerUid: string;
  itemOwnerName?: string;
  itemOwnerUserId?: string;
  status: 'pending' | 'accepted' | 'declined' | 'info';
  createdAt: string;
  itemSnapshot?: any;
  containedGuides?: StudyGuide[];
}

export interface MistakeRecord {
  id: string;
  guideId: string;
  lessonId: string;
  questionPrompt: string;
  questionType: 'mcq' | 'short_answer';
  options?: string[];
  correctAnswer: string;
  userAnswer: string;
  explanation: string;
  date: string;
}

export interface UserProfile {
  id: string;
  userId?: string; // Custom unique handle, e.g. "alex_99$"
  name: string;
  email: string;
  avatarUrl: string;
  totalXp: number;
  streakCount: number;
  longestStreak: number;
  lastStudiedDate?: string; // YYYY-MM-DD
  streakFreezeCount: number;
  hearts: number;
  maxHearts: number;
  joinedDate: string;
  completedLessonIds: string[];
  activeGuideId?: string;
  activeDays: string[]; // ['2026-07-24', '2026-07-23', ...]
  followingIds?: string[]; // UIDs or userIds of followed users
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  icon: string;
  unlocked: boolean;
  progress: number;
  maxProgress: number;
}
