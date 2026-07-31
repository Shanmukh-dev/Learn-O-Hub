import React, { useState } from 'react';
import { UserProfile, Folder, StudyGuide, GroupMember } from '../types';
import { Users, X, Check, BookOpen, Folder as FolderIcon, Plus, Sparkles, UserPlus } from 'lucide-react';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  friends: UserProfile[];
  folders: Folder[];
  guides: StudyGuide[];
  onCreateGroup: (
    name: string,
    description: string,
    icon: string,
    members: GroupMember[],
    linkedFolderIds: string[],
    linkedGuideIds: string[]
  ) => void;
}

const EMOJI_OPTIONS = ['📚', '🧠', '⚡', '🔬', '🚀', '💻', '🎯', '🎨', '📐', '🌎', '🧬', '🏆'];

export const CreateGroupModal: React.FC<CreateGroupModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  friends,
  folders,
  guides,
  onCreateGroup,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [selectedIcon, setSelectedIcon] = useState('📚');
  
  // Selected Members (Owner is automatically included)
  const [selectedMemberUids, setSelectedMemberUids] = useState<string[]>([]);
  const [customHandle, setCustomHandle] = useState('');
  const [handleError, setHandleError] = useState('');

  // Selected Linked Materials
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>([]);
  const [selectedGuideIds, setSelectedGuideIds] = useState<string[]>([]);

  if (!isOpen) return null;

  const handleToggleMember = (uid: string) => {
    setSelectedMemberUids((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleToggleFolder = (id: string) => {
    setSelectedFolderIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleToggleGuide = (id: string) => {
    setSelectedGuideIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    // Build member list
    const ownerMember: GroupMember = {
      uid: currentUser.id,
      name: currentUser.name,
      userId: currentUser.userId,
      avatarUrl: currentUser.avatarUrl,
      role: 'owner',
      joinedAt: new Date().toISOString(),
    };

    const invitedMembers: GroupMember[] = selectedMemberUids.map((uid) => {
      const friend = friends.find((f) => f.id === uid);
      return {
        uid,
        name: friend?.name || 'Study Buddy',
        userId: friend?.userId || '',
        avatarUrl: friend?.avatarUrl,
        role: 'member',
        joinedAt: new Date().toISOString(),
      };
    });

    const allMembers = [ownerMember, ...invitedMembers];

    onCreateGroup(
      name.trim(),
      description.trim(),
      selectedIcon,
      allMembers,
      selectedFolderIds,
      selectedGuideIds
    );

    // Reset and close
    setName('');
    setDescription('');
    setSelectedIcon('📚');
    setSelectedMemberUids([]);
    setSelectedFolderIds([]);
    setSelectedGuideIds([]);
    onClose();
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="bg-sky-500 text-white p-6 border-b-4 border-sky-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-sky-400 rounded-2xl border-2 border-sky-200 flex items-center justify-center text-2xl shadow-inner">
              {selectedIcon}
            </div>
            <div>
              <h2 className="text-xl font-black uppercase tracking-tight">Create Study Group</h2>
              <p className="text-xs font-bold text-sky-100">
                Group Chat & Auto-Shared Study Paths
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 bg-sky-600 hover:bg-sky-700 text-white rounded-xl flex items-center justify-center font-bold border-b-2 border-sky-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-6 flex-1">
          {/* Icon Picker */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-2">
              Group Icon
            </label>
            <div className="flex flex-wrap gap-2">
              {EMOJI_OPTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  onClick={() => setSelectedIcon(emoji)}
                  className={`w-10 h-10 rounded-2xl text-xl flex items-center justify-center transition-transform cursor-pointer border-2 ${
                    selectedIcon === emoji
                      ? 'bg-sky-100 border-sky-500 scale-110 shadow-sm'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  {emoji}
                </button>
              ))}
            </div>
          </div>

          {/* Group Name */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1">
              Group Name <span className="text-rose-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Biology MCAT Squad"
              required
              className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 font-bold text-slate-800 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all text-sm"
            />
          </div>

          {/* Group Description */}
          <div>
            <label className="block text-xs font-black uppercase tracking-wider text-slate-500 mb-1">
              Description <span className="text-slate-400 font-normal">(Optional)</span>
            </label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What are you studying together?"
              rows={2}
              className="w-full px-4 py-3 rounded-2xl border-2 border-slate-200 font-semibold text-slate-800 focus:outline-none focus:border-sky-500 focus:ring-2 focus:ring-sky-100 transition-all text-xs resize-none"
            />
          </div>

          {/* Members Selection */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500">
                Add Members <span className="text-slate-400">({selectedMemberUids.length + 1} total)</span>
              </label>
              <span className="text-[11px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                Auto-joins without manual accept
              </span>
            </div>

            {friends.length === 0 ? (
              <div className="p-3 bg-slate-50 rounded-2xl border-2 border-slate-200 text-center">
                <p className="text-xs font-bold text-slate-500">No friends added yet</p>
                <p className="text-[11px] font-medium text-slate-400 mt-0.5">
                  You can still create the group and invite friends later!
                </p>
              </div>
            ) : (
              <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
                {friends.map((friend) => {
                  const isSelected = selectedMemberUids.includes(friend.id);
                  return (
                    <div
                      key={friend.id}
                      onClick={() => handleToggleMember(friend.id)}
                      className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-sky-50 border-sky-400 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-400 border-2 border-amber-600 flex items-center justify-center text-xs font-black text-amber-900">
                          {friend.avatarUrl ? (
                            <img src={friend.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                          ) : (
                            friend.name.charAt(0)
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-slate-800">{friend.name}</p>
                          <p className="text-[10px] font-bold text-slate-400">@{friend.userId || 'learner'}</p>
                        </div>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-xl border-2 flex items-center justify-center transition-colors ${
                          isSelected ? 'bg-sky-500 border-sky-600 text-white' : 'border-slate-300 bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Link Initial Study Materials */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-black uppercase tracking-wider text-slate-500">
                Link Study Paths / Folders
              </label>
              <span className="text-[10px] font-bold text-slate-400">
                Accessible ONLY inside this Group
              </span>
            </div>

            {folders.filter(f => !f.groupId).length === 0 && guides.filter(g => !g.groupId).length === 0 ? (
              <p className="text-xs font-medium text-slate-400 italic p-3 bg-slate-50 rounded-2xl border border-slate-200 text-center">
                No available unlinked study paths. You can link materials anytime inside the group!
              </p>
            ) : (
              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {/* Available Folders */}
                {folders.filter(f => !f.groupId).map((folder) => {
                  const isSelected = selectedFolderIds.includes(folder.id);
                  return (
                    <div
                      key={folder.id}
                      onClick={() => handleToggleFolder(folder.id)}
                      className={`flex items-center justify-between p-2.5 rounded-2xl border-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-amber-50 border-amber-400 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <FolderIcon className="w-5 h-5 text-amber-500 fill-amber-100" />
                        <span className="text-xs font-extrabold text-slate-800">{folder.name}</span>
                        <span className="text-[9px] font-black uppercase text-amber-600 bg-amber-100 px-1.5 py-0.5 rounded-md">
                          Folder
                        </span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                          isSelected ? 'bg-amber-500 border-amber-600 text-white' : 'border-slate-300 bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}

                {/* Available Guides */}
                {guides.filter(g => !g.groupId).map((guide) => {
                  const isSelected = selectedGuideIds.includes(guide.id);
                  return (
                    <div
                      key={guide.id}
                      onClick={() => handleToggleGuide(guide.id)}
                      className={`flex items-center justify-between p-2.5 rounded-2xl border-2 cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-emerald-50 border-emerald-400 shadow-xs'
                          : 'bg-white border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2.5">
                        <BookOpen className="w-5 h-5 text-emerald-500" />
                        <span className="text-xs font-extrabold text-slate-800 line-clamp-1">{guide.title}</span>
                      </div>
                      <div
                        className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                          isSelected ? 'bg-emerald-500 border-emerald-600 text-white' : 'border-slate-300 bg-slate-50'
                        }`}
                      >
                        {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Footer Submit */}
          <div className="pt-2">
            <button
              type="submit"
              disabled={!name.trim()}
              className="w-full py-3.5 px-4 bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-white font-black rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md uppercase tracking-wider text-sm"
            >
              <Sparkles className="w-5 h-5 fill-white" />
              Create Study Group
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
