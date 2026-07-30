import React, { useState } from 'react';
import { StudyGuide, Lesson, UserProfile } from '../types';
import { JoinedMembersModal } from './JoinedMembersModal';
import {
  Check,
  Lock,
  Play,
  Star,
  Award,
  Sparkles,
  Layers,
  BookOpen,
  Info,
  Users,
} from 'lucide-react';

interface LessonPathViewProps {
  guide: StudyGuide;
  currentUser?: UserProfile;
  onStartLesson: (lesson: Lesson) => void;
  onCreateGuideClick: () => void;
}

export const LessonPathView: React.FC<LessonPathViewProps> = ({
  guide,
  currentUser,
  onStartLesson,
  onCreateGuideClick,
}) => {
  const [selectedLesson, setSelectedLesson] = useState<Lesson | null>(null);
  const [showMembersModal, setShowMembersModal] = useState(false);

  if (!guide || !guide.sections || guide.sections.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center p-8 sm:p-12 text-center max-w-lg mx-auto">
        <div className="w-20 h-20 rounded-3xl bg-amber-100 border-b-4 border-amber-300 flex items-center justify-center text-4xl mb-4 shadow-inner">
          📚
        </div>
        <h2 className="text-2xl font-black text-slate-800 mb-2">No Lessons Found</h2>
        <p className="text-slate-500 mb-6 font-medium text-sm">
          Upload your notes, PDFs, or spreadsheets to generate your first adaptive lesson path!
        </p>
        <button
          onClick={onCreateGuideClick}
          className="px-6 py-3.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer uppercase tracking-wider text-sm shadow-lg flex items-center gap-2"
        >
          <Sparkles className="w-5 h-5 fill-white" />
          Create Study Guide
        </button>
      </div>
    );
  }

  // Calculate overall progress percentage
  const totalLessons = guide.totalLessons || 1;
  const completedLessons = guide.completedLessons || 0;
  const progressPercent = Math.min(100, Math.round((completedLessons / totalLessons) * 100));

  // Determine lesson states (completed, next unlocked, locked)
  let foundFirstUnlocked = false;

  return (
    <div className="max-w-2xl mx-auto pb-24 px-4 pt-4">
      {/* Guide Banner Header */}
      <div className="bg-gradient-to-r from-emerald-500 to-teal-600 rounded-3xl p-5 sm:p-6 text-white shadow-md mb-8 border-b-4 border-emerald-700 relative overflow-hidden">
        <div className="relative z-10">
          <div className="flex flex-wrap items-center gap-2 mb-2">
            <span className="px-3 py-1 bg-white/20 backdrop-blur-md rounded-full text-xs font-black uppercase tracking-wider flex items-center gap-1">
              <Layers className="w-3.5 h-3.5" />
              {guide.decompositionMode === 'unified' ? 'Unified Guide' : 'Per-Material Path'}
            </span>
            {guide.studyDepth && (
              <span className="px-3 py-1 bg-amber-400 text-amber-950 font-black rounded-full text-xs uppercase tracking-wider flex items-center gap-1 shadow-xs">
                {guide.studyDepth === 'quick' && '⚡ Quick Revision'}
                {guide.studyDepth === 'medium' && '📘 Medium Path'}
                {guide.studyDepth === 'deep' && '🔬 Full Deep Dive'}
              </span>
            )}
            <span className="px-3 py-1 bg-emerald-900/40 rounded-full text-xs font-bold text-emerald-100">
              {guide.sourceFiles.length} File{guide.sourceFiles.length !== 1 ? 's' : ''}
            </span>

            {(guide.isGroupStudy || (guide.members && guide.members.length > 1) || (guide.ownerUid && guide.ownerUid !== currentUser?.id)) && (
              <button
                onClick={() => setShowMembersModal(true)}
                className="px-3 py-1 bg-sky-400 text-sky-950 hover:bg-sky-300 font-black rounded-full text-xs uppercase tracking-wider flex items-center gap-1.5 shadow-xs cursor-pointer transition-colors"
                title="View Joined Group Members"
              >
                <Users className="w-3.5 h-3.5 text-sky-950" />
                <span>Group Members ({guide.members?.length || 1})</span>
              </button>
            )}
          </div>

          <h1 className="text-2xl sm:text-3xl font-black mb-2 tracking-tight">
            {guide.title}
          </h1>

          <p className="text-emerald-50 text-xs sm:text-sm font-medium line-clamp-2 mb-4 max-w-xl">
            {guide.description}
          </p>

          {/* Progress Bar */}
          <div className="space-y-1">
            <div className="flex justify-between text-xs font-black text-emerald-100 uppercase tracking-wider">
              <span>Course Progress</span>
              <span>
                {completedLessons}/{totalLessons} Lessons ({progressPercent}%)
              </span>
            </div>
            <div className="w-full h-3.5 bg-emerald-900/30 rounded-full overflow-hidden p-0.5 border border-emerald-300/30">
              <div
                className="h-full bg-amber-400 rounded-full transition-all duration-500 shadow-xs"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Decorative background circle */}
        <div className="absolute -right-10 -bottom-10 w-44 h-44 bg-white/10 rounded-full blur-2xl pointer-events-none" />
      </div>

      {/* Vertical Winding Lesson Path per Section */}
      <div className="space-y-12">
        {guide.sections.map((section, secIdx) => {
          return (
            <div key={section.id} className="relative">
              {/* Section Header Banner */}
              <div className="bg-white border-2 border-slate-200 rounded-2xl p-4 shadow-sm mb-8 flex items-center justify-between">
                <div>
                  <div className="text-xs font-black text-emerald-600 uppercase tracking-wider mb-0.5">
                    Section {secIdx + 1}
                  </div>
                  <h2 className="text-lg font-extrabold text-slate-800">
                    {section.title}
                  </h2>
                  <p className="text-xs text-slate-500 font-medium">
                    {section.description}
                  </p>
                </div>
                <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-600 font-black flex items-center justify-center text-lg shadow-xs">
                  {secIdx + 1}
                </div>
              </div>

              {/* Lesson Nodes Sequence (Zigzag Alignment) */}
              <div className="flex flex-col items-center gap-8 py-2 relative">
                {section.lessons.map((lesson, lesIdx) => {
                  let isCompleted = lesson.completed;
                  let isUnlocked = false;

                  if (isCompleted) {
                    isUnlocked = true;
                  } else if (!foundFirstUnlocked) {
                    isUnlocked = true;
                    foundFirstUnlocked = true;
                  }

                  // Zigzag alignment offsets
                  const offsetIndex = lesIdx % 4;
                  let translateX = 'translate-x-0';
                  if (offsetIndex === 1) translateX = '-translate-x-12 sm:-translate-x-16';
                  else if (offsetIndex === 2) translateX = 'translate-x-0';
                  else if (offsetIndex === 3) translateX = 'translate-x-12 sm:translate-x-16';

                  const isCurrentTarget = isUnlocked && !isCompleted;

                  return (
                    <div
                      key={lesson.id}
                      className={`relative flex flex-col items-center ${translateX} transition-transform duration-300`}
                    >
                      {/* Active "START" floating badge above target node */}
                      {isCurrentTarget && (
                        <div className="absolute -top-10 animate-bounce z-20">
                          <div className="px-3 py-1 bg-sky-500 text-white font-black text-xs uppercase tracking-wider rounded-xl border-b-2 border-sky-700 shadow-md flex items-center gap-1">
                            <span>START</span>
                            <Sparkles className="w-3 h-3 fill-white" />
                          </div>
                          {/* Triangle pointer */}
                          <div className="w-0 h-0 border-l-6 border-l-transparent border-r-6 border-r-transparent border-t-6 border-t-sky-500 mx-auto" />
                        </div>
                      )}

                      {/* Circular Lesson Node Button */}
                      <button
                        onClick={() => {
                          if (isUnlocked) {
                            setSelectedLesson(lesson);
                          }
                        }}
                        disabled={!isUnlocked}
                        className={`relative w-20 h-20 sm:w-22 sm:h-22 rounded-full flex items-center justify-center font-black text-2xl transition-all cursor-pointer shadow-lg ${
                          isCompleted
                            ? 'bg-emerald-500 text-white border-b-6 border-emerald-700 hover:bg-emerald-400 active:translate-y-1 active:border-b-0'
                            : isCurrentTarget
                            ? 'bg-sky-500 text-white border-b-6 border-sky-700 hover:bg-sky-400 ring-8 ring-sky-200 animate-pulse active:translate-y-1 active:border-b-0'
                            : 'bg-slate-200 text-slate-400 border-b-6 border-slate-300 cursor-not-allowed opacity-75'
                        }`}
                      >
                        {isCompleted ? (
                          <div className="flex flex-col items-center">
                            <Check className="w-10 h-10 stroke-[3]" />
                            <div className="flex gap-0.5 -mt-1">
                              <Star className="w-3 h-3 text-amber-300 fill-amber-300" />
                              <Star className="w-3 h-3 text-amber-300 fill-amber-300" />
                            </div>
                          </div>
                        ) : isCurrentTarget ? (
                          <Play className="w-9 h-9 fill-white translate-x-0.5" />
                        ) : (
                          <Lock className="w-8 h-8 text-slate-400" />
                        )}
                      </button>

                      {/* Lesson title label */}
                      <div className="mt-2 text-center max-w-[140px]">
                        <span className="text-xs font-black text-slate-700 block truncate">
                          {lesson.title}
                        </span>
                        <span className="text-[10px] font-bold text-slate-400 uppercase">
                          +{lesson.xpValue} XP
                        </span>
                      </div>
                    </div>
                  );
                })}

                {/* Section Reward Chest Node */}
                <div className="mt-4 flex flex-col items-center">
                  <div className="w-16 h-16 rounded-3xl bg-amber-400 border-b-4 border-amber-600 flex items-center justify-center text-2xl shadow-md transform hover:scale-105 transition-transform cursor-pointer">
                    🏆
                  </div>
                  <span className="text-[11px] font-black text-amber-600 uppercase tracking-wider mt-1">
                    Section {secIdx + 1} Milestone
                  </span>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Lesson Details Modal Popover */}
      {selectedLesson && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 bg-sky-100 text-sky-700 font-black text-xs uppercase tracking-wider rounded-xl">
                Lesson Overview
              </span>
              <button
                onClick={() => setSelectedLesson(null)}
                className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 font-bold flex items-center justify-center cursor-pointer"
              >
                ✕
              </button>
            </div>

            <h3 className="text-2xl font-black text-slate-800 mb-2">
              {selectedLesson.title}
            </h3>

            <p className="text-slate-600 text-sm font-medium mb-6">
              {selectedLesson.description}
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6 bg-slate-50 p-3 rounded-2xl border-2 border-slate-200">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-sky-500" />
                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase">XP Reward</div>
                  <div className="text-sm font-extrabold text-slate-800">+{selectedLesson.xpValue} XP</div>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <BookOpen className="w-5 h-5 text-emerald-500" />
                <div>
                  <div className="text-[10px] font-black text-slate-400 uppercase">Duration</div>
                  <div className="text-sm font-extrabold text-slate-800">~{selectedLesson.estimatedMinutes} Mins</div>
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                const target = selectedLesson;
                setSelectedLesson(null);
                onStartLesson(target);
              }}
              className="w-full py-4 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-base rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer shadow-lg uppercase tracking-wider flex items-center justify-center gap-2"
            >
              <Play className="w-5 h-5 fill-white" />
              {selectedLesson.completed ? 'PRACTICE AGAIN' : 'START LESSON'}
            </button>
          </div>
        </div>
      )}

      {showMembersModal && currentUser && (
        <JoinedMembersModal
          itemTitle={guide.title}
          itemType="guide"
          members={guide.members || []}
          ownerUid={guide.ownerUid}
          ownerName={guide.ownerName}
          ownerUserId={guide.ownerUserId}
          currentUser={currentUser}
          onClose={() => setShowMembersModal(false)}
        />
      )}
    </div>
  );
};
