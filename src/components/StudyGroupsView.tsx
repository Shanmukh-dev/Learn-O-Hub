import React, { useState, useEffect, useRef } from 'react';
import Markdown from 'react-markdown';
import { StudyGroup, GroupMessage, UserProfile, Folder, StudyGuide, GroupMember } from '../types';
import {
  Users,
  MessageSquare,
  BookOpen,
  Folder as FolderIcon,
  Plus,
  Send,
  Paperclip,
  Sparkles,
  Smile,
  LogOut,
  Trash2,
  Crown,
  ChevronRight,
  UserPlus,
  UserX,
  Link,
  Shield,
  ArrowLeft,
  X,
  Play,
  CheckCircle,
  HelpCircle,
  Info,
  Search,
  Grid,
  List,
  FileText,
  Share2,
  CornerUpLeft,
  MoreVertical,
  Reply,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import {
  subscribeGroupMessages,
  sendGroupChatMessage,
  deleteGroupChatMessage,
  toggleGroupChatMessageReaction,
  clearGroupChatHistory,
  saveStudyGroupToCloud,
  deleteStudyGroupFromCloud,
  syncGroupLinkedMaterials,
} from '../lib/firebase';
import { LinkMaterialsModal } from './LinkMaterialsModal';

interface StudyGroupsViewProps {
  groups: StudyGroup[];
  currentUser: UserProfile;
  friends: UserProfile[];
  allFolders: Folder[];
  allGuides: StudyGuide[];
  onCreateGroupClick: () => void;
  onOpenGuidePath: (guideId: string) => void;
  onSelectFolder: (folderId: string) => void;
}

export const StudyGroupsView: React.FC<StudyGroupsViewProps> = ({
  groups,
  currentUser,
  friends,
  allFolders,
  allGuides,
  onCreateGroupClick,
  onOpenGuidePath,
  onSelectFolder,
}) => {
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<'chat' | 'materials' | 'members'>('chat');

  // Messages State
  const [messages, setMessages] = useState<GroupMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [showAttachmentMenu, setShowAttachmentMenu] = useState(false);

  // Link Materials Modal State
  const [showLinkModal, setShowLinkModal] = useState(false);

  // Group File Manager UI State
  const [groupFolderId, setGroupFolderId] = useState<string | null>(null);
  const [fileSearchQuery, setFileSearchQuery] = useState('');
  const [fileViewMode, setFileViewMode] = useState<'grid' | 'list'>('grid');

  // Groups list search state
  const [groupSearchQuery, setGroupSearchQuery] = useState('');

  // Add Member Modal State
  const [showAddMemberModal, setShowAddMemberModal] = useState(false);

  // Remove Member State
  const [memberToRemove, setMemberToRemove] = useState<GroupMember | null>(null);

  // Leave / Delete Modal
  const [showConfirmDelete, setShowConfirmDelete] = useState(false);

  // Clear Chat Modal State
  const [showClearChatModal, setShowClearChatModal] = useState(false);

  // Context Menu state
  const [contextMenu, setContextMenu] = useState<{
    x: number;
    y: number;
    msg: GroupMessage;
  } | null>(null);

  // Replying state
  const [replyingToMessage, setReplyingToMessage] = useState<{
    id: string;
    senderName: string;
    text: string;
  } | null>(null);

  // Message highlight state when jumping to a tagged message
  const [highlightedMessageId, setHighlightedMessageId] = useState<string | null>(null);
  const highlightTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Track expanded long messages
  const [expandedMessageIds, setExpandedMessageIds] = useState<Record<string, boolean>>({});

  const chatInputRef = useRef<HTMLTextAreaElement>(null);

  // Auto-resize chat input up to max height
  useEffect(() => {
    if (chatInputRef.current) {
      chatInputRef.current.style.height = 'auto';
      const scrollHeight = chatInputRef.current.scrollHeight;
      chatInputRef.current.style.height = `${Math.min(scrollHeight, 130)}px`;
    }
  }, [inputText]);

  // Handle Enter to submit, Shift+Enter for new line
  const handleInputKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  };

  // Helper to format/truncate tagged reply text
  const formatReplyText = (text: string, maxChars = 60): string => {
    if (!text) return '';
    const clean = text.replace(/\s+/g, ' ').trim();
    if (clean.length <= maxChars) return clean;
    return clean.slice(0, maxChars).trim() + '...';
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const currentGroup = groups.find((g) => g.id === selectedGroupId) || null;

  // Reset selected group if currently selected group no longer exists
  useEffect(() => {
    if (selectedGroupId && !groups.some((g) => g.id === selectedGroupId)) {
      setSelectedGroupId(null);
    }
  }, [groups, selectedGroupId]);

  // Reset file manager navigation and chat context when selected group changes
  useEffect(() => {
    setGroupFolderId(null);
    setFileSearchQuery('');
    setReplyingToMessage(null);
    setContextMenu(null);
  }, [selectedGroupId]);

  // Subscribe to group chat messages
  useEffect(() => {
    if (!selectedGroupId) {
      setMessages([]);
      return;
    }

    const unsubscribe = subscribeGroupMessages(selectedGroupId, (msgs) => {
      setMessages(msgs);
    });

    return () => unsubscribe();
  }, [selectedGroupId]);

  // Auto scroll chat to bottom
  useEffect(() => {
    if (activeTab === 'chat') {
      messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages, activeTab]);

  const handleSendMessage = async (e?: React.FormEvent, attachment?: { type: 'guide' | 'folder'; id: string; title: string }) => {
    if (e) e.preventDefault();
    if ((!inputText.trim() && !attachment) || !selectedGroupId || isSending) return;

    setIsSending(true);
    const newMsg: GroupMessage = {
      id: 'msg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6),
      groupId: selectedGroupId,
      senderUid: currentUser.id,
      senderName: currentUser.name,
      senderUserId: currentUser.userId,
      senderAvatar: currentUser.avatarUrl,
      text: inputText.trim(),
      createdAt: new Date().toISOString(),
      attachment,
      ...(replyingToMessage && {
        replyTo: {
          id: replyingToMessage.id,
          senderName: replyingToMessage.senderName,
          text: replyingToMessage.text,
        },
      }),
    };

    try {
      await sendGroupChatMessage(selectedGroupId, newMsg);
      setInputText('');
      setReplyingToMessage(null);
      setShowAttachmentMenu(false);
    } catch (err) {
      console.error('Failed to send group message:', err);
    } finally {
      setIsSending(false);
    }
  };

  // Open Context Menu on Right Click or Action Trigger
  const handleOpenContextMenu = (e: React.MouseEvent, msg: GroupMessage) => {
    e.preventDefault();
    e.stopPropagation();
    // Clamp context menu within window boundaries
    const x = Math.min(e.clientX, window.innerWidth - 240);
    const y = Math.min(e.clientY, window.innerHeight - 280);
    setContextMenu({ x, y, msg });
  };

  // Scroll to and highlight a specific message when a reply quote is clicked
  const scrollToMessage = (targetMsgId: string) => {
    const element = document.getElementById(`group-msg-${targetMsgId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightedMessageId(targetMsgId);

      if (highlightTimeoutRef.current) {
        clearTimeout(highlightTimeoutRef.current);
      }
      highlightTimeoutRef.current = setTimeout(() => {
        setHighlightedMessageId(null);
      }, 2500);
    }
  };

  // Toggle emoji reaction
  const handleToggleReaction = async (messageId: string, emoji: string) => {
    if (!selectedGroupId) return;
    try {
      await toggleGroupChatMessageReaction(selectedGroupId, messageId, emoji, currentUser.id);
    } catch (err) {
      console.error('Failed to toggle reaction:', err);
    } finally {
      setContextMenu(null);
    }
  };

  // Quick AI Study Assistant in Chat
  const handleAskAIStudyTip = async () => {
    if (!selectedGroupId || isSending) return;
    setIsSending(true);
    
    const linkedGuideTitles = linkedGuides.map(g => g.title).join(', ');
    const aiMessage: GroupMessage = {
      id: 'msg_ai_' + Date.now(),
      groupId: selectedGroupId,
      senderUid: 'gemini_bot',
      senderName: 'StudyPath AI Bot',
      senderUserId: 'ai_assistant',
      text: `💡 **Group Study Tip**: Collaborate on ${linkedGuideTitles || 'your study paths'}! Try quizzing each other on key concepts or taking practice tests together to boost your streak!`,
      createdAt: new Date().toISOString(),
    };

    try {
      await sendGroupChatMessage(selectedGroupId, aiMessage);
    } catch (err) {
      console.error('Failed to send AI tip:', err);
    } finally {
      setIsSending(false);
    }
  };

  // Delete individual chat message
  const handleDeleteMessage = async (messageId: string) => {
    if (!selectedGroupId) return;
    try {
      await deleteGroupChatMessage(selectedGroupId, messageId);
    } catch (err) {
      console.error('Failed to delete message:', err);
    }
  };

  // Clear entire chat history (Owner/Admin only)
  const handleClearChatHistory = async () => {
    if (!selectedGroupId || !isOwner) return;
    try {
      await clearGroupChatHistory(selectedGroupId);
      setShowClearChatModal(false);
    } catch (err) {
      console.error('Failed to clear chat history:', err);
    }
  };

  // Handle Linking Materials
  const handleSaveLinkedMaterials = async (selectedFolderIds: string[], selectedGuideIds: string[]) => {
    if (!currentGroup) return;

    const updatedGroup: StudyGroup = {
      ...currentGroup,
      linkedFolderIds: selectedFolderIds,
      linkedGuideIds: selectedGuideIds,
      updatedAt: new Date().toISOString(),
    };

    // 1. Update Group Doc in Firestore
    await saveStudyGroupToCloud(updatedGroup);

    // 2. Sync materials to all group members' Firestore stores automatically
    const targetFolders = allFolders.filter((f) => selectedFolderIds.includes(f.id));
    const targetGuides = allGuides.filter((g) => selectedGuideIds.includes(g.id));

    await syncGroupLinkedMaterials(updatedGroup, targetFolders, targetGuides, allGuides);
  };

  // Handle Adding Member
  const handleAddMemberToGroup = async (friend: UserProfile) => {
    if (!currentGroup) return;

    if (currentGroup.members.some((m) => m.uid === friend.id)) return;

    const newMember: GroupMember = {
      uid: friend.id,
      name: friend.name,
      userId: friend.userId,
      avatarUrl: friend.avatarUrl,
      role: 'member',
      joinedAt: new Date().toISOString(),
    };

    const updatedMembers = [...currentGroup.members, newMember];
    const updatedGroup: StudyGroup = {
      ...currentGroup,
      members: updatedMembers,
      updatedAt: new Date().toISOString(),
    };

    // Save group and automatically share linked materials with the new member!
    await saveStudyGroupToCloud(updatedGroup);

    const linkedFolders = allFolders.filter((f) => currentGroup.linkedFolderIds.includes(f.id));
    const linkedGuides = allGuides.filter((g) => currentGroup.linkedGuideIds.includes(g.id));
    await syncGroupLinkedMaterials(updatedGroup, linkedFolders, linkedGuides, allGuides);

    setShowAddMemberModal(false);
  };

  // Handle Delete or Leave Group
  const handleDeleteOrLeaveGroup = async () => {
    if (!currentGroup) return;

    const isOwner = currentGroup.ownerUid === currentUser.id;

    if (isOwner) {
      await deleteStudyGroupFromCloud(currentGroup.id);
    } else {
      const updatedMembers = currentGroup.members.filter((m) => m.uid !== currentUser.id);
      const updatedGroup = {
        ...currentGroup,
        members: updatedMembers,
        updatedAt: new Date().toISOString(),
      };
      await saveStudyGroupToCloud(updatedGroup);
    }

    setShowConfirmDelete(false);
    setSelectedGroupId(null);
  };

  // Handle Admin Removing a Member from Group
  const handleConfirmRemoveMember = async () => {
    if (!currentGroup || !memberToRemove) return;

    const isOwner = currentGroup.ownerUid === currentUser.id;
    if (!isOwner) return;

    // Filter out removed member
    const updatedMembers = currentGroup.members.filter((m) => m.uid !== memberToRemove.uid);
    const updatedGroup: StudyGroup = {
      ...currentGroup,
      members: updatedMembers,
      updatedAt: new Date().toISOString(),
    };

    // Save updated group to cloud
    await saveStudyGroupToCloud(updatedGroup);

    // Sync updated group members list to linked materials
    const linkedFolders = allFolders.filter((f) => (currentGroup.linkedFolderIds || []).includes(f.id));
    const linkedGuides = allGuides.filter((g) => (currentGroup.linkedGuideIds || []).includes(g.id));
    await syncGroupLinkedMaterials(updatedGroup, linkedFolders, linkedGuides, allGuides);

    setMemberToRemove(null);
  };

  // Filter linked materials for current group
  const linkedFolders = allFolders.filter(
    (f) =>
      (currentGroup?.linkedFolderIds || []).includes(f.id) ||
      f.groupId === currentGroup?.id ||
      (f.isGroupStudy && f.members?.some((m) => currentGroup?.members.some((gm) => gm.uid === m.uid)))
  );

  const linkedFolderIdsSet = new Set(linkedFolders.map((f) => f.id));

  // Standalone linked guides (guides directly linked to group, or with groupId matching currentGroup, and not in a linked folder)
  const linkedGuides = allGuides.filter(
    (g) =>
      ((currentGroup?.linkedGuideIds || []).includes(g.id) || g.groupId === currentGroup?.id) &&
      (!g.folderId || !linkedFolderIdsSet.has(g.folderId))
  );

  // Filtered folder & guides based on file manager search query
  const searchQ = fileSearchQuery.trim().toLowerCase();

  const filteredFolders = linkedFolders.filter(
    (f) => !searchQ || f.name.toLowerCase().includes(searchQ)
  );

  const filteredGuides = linkedGuides.filter(
    (g) =>
      !searchQ ||
      g.title.toLowerCase().includes(searchQ) ||
      (g.description && g.description.toLowerCase().includes(searchQ))
  );

  const currentFolder = linkedFolders.find((f) => f.id === groupFolderId);
  const folderGuidesFiltered = allGuides.filter(
    (g) =>
      g.folderId === groupFolderId &&
      (!searchQ ||
        g.title.toLowerCase().includes(searchQ) ||
        (g.description && g.description.toLowerCase().includes(searchQ)))
  );

  const isOwner = currentGroup?.ownerUid === currentUser.id;

  return (
    <div className="space-y-6 animate-fade-in pb-12">
      {/* Top Header Banner */}
      <div className="bg-gradient-to-r from-sky-500 to-indigo-600 rounded-3xl p-6 text-white border-4 border-sky-700 shadow-xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="text-2xl">💬</span>
            <h1 className="text-2xl font-black uppercase tracking-tight">Study Groups & Chats</h1>
          </div>
          <p className="text-xs font-bold text-sky-100 max-w-xl">
            Collaborate in group chats, ask questions, and study shared learning paths together. Materials linked to a group are automatically shared to all members!
          </p>
        </div>

        <button
          onClick={onCreateGroupClick}
          className="py-3 px-5 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md text-xs uppercase tracking-wider self-start md:self-auto"
        >
          <Plus className="w-4 h-4 stroke-[3]" />
          Create Study Group
        </button>
      </div>

      {groups.length === 0 ? (
        /* Empty State */
        <div className="bg-white rounded-3xl border-4 border-slate-200 p-12 text-center max-w-lg mx-auto space-y-4 shadow-sm">
          <div className="w-20 h-20 bg-sky-100 rounded-3xl border-2 border-sky-300 flex items-center justify-center text-4xl mx-auto shadow-inner">
            📚
          </div>
          <div>
            <h3 className="text-lg font-black text-slate-800 uppercase tracking-tight">No Study Groups Yet</h3>
            <p className="text-xs font-semibold text-slate-500 mt-1">
              Create a group chat with friends to automatically share study paths and keep each other motivated!
            </p>
          </div>
          <button
            onClick={onCreateGroupClick}
            className="py-3.5 px-6 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all inline-flex items-center gap-2 cursor-pointer shadow-md text-xs uppercase tracking-wider"
          >
            <Sparkles className="w-4 h-4 fill-white" />
            Create Your First Group
          </button>
        </div>
      ) : !selectedGroupId || !currentGroup ? (
        /* SCREEN 1: Separate Group List & Chat Selection Screen */
        <div className="max-w-4xl mx-auto space-y-4">
          {/* Header Card */}
          <div className="bg-white p-5 rounded-3xl border-4 border-slate-200 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="text-base sm:text-lg font-black uppercase tracking-tight text-slate-800 flex items-center gap-2">
                <MessageSquare className="w-5 h-5 text-sky-500" />
                Study Group Chats ({groups.length})
              </h2>
              <p className="text-xs font-semibold text-slate-500">
                Select a group chat below to view messages, share study paths, and collaborate with your study partners.
              </p>
            </div>
            <button
              onClick={onCreateGroupClick}
              className="py-2.5 px-4 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-2xl border-b-4 border-emerald-700 active:translate-y-0.5 transition-all text-xs uppercase tracking-wider flex items-center gap-2 cursor-pointer shadow-sm shrink-0"
            >
              <Plus className="w-4 h-4 stroke-[3]" />
              Create New Group
            </button>
          </div>

          {/* Search Bar */}
          <div className="relative">
            <Search className="w-4.5 h-4.5 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={groupSearchQuery}
              onChange={(e) => setGroupSearchQuery(e.target.value)}
              placeholder="Search groups by name or description..."
              className="w-full pl-11 pr-10 py-3 bg-white border-2 border-slate-200 rounded-2xl text-xs font-bold text-slate-800 placeholder-slate-400 focus:outline-none focus:border-sky-500 transition-colors shadow-xs"
            />
            {groupSearchQuery && (
              <button
                onClick={() => setGroupSearchQuery('')}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Group Cards List */}
          <div className="space-y-3">
            {groups
              .filter(
                (g) =>
                  !groupSearchQuery.trim() ||
                  g.name.toLowerCase().includes(groupSearchQuery.trim().toLowerCase()) ||
                  (g.description &&
                    g.description.toLowerCase().includes(groupSearchQuery.trim().toLowerCase()))
              )
              .map((group) => (
                <div
                  key={group.id}
                  onClick={() => setSelectedGroupId(group.id)}
                  className="p-5 bg-white hover:bg-sky-50/60 rounded-3xl border-4 border-slate-200 hover:border-sky-400 cursor-pointer transition-all shadow-xs hover:shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4 group"
                >
                  <div className="flex items-center gap-4 min-w-0">
                    <div className="w-14 h-14 bg-slate-100 group-hover:bg-sky-100 rounded-2xl border-2 border-slate-200 group-hover:border-sky-300 flex items-center justify-center text-3xl shadow-inner shrink-0 transition-colors">
                      {group.icon || '📚'}
                    </div>
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-black text-base text-slate-800 group-hover:text-sky-600 transition-colors truncate">
                          {group.name}
                        </h3>
                        {group.ownerUid === currentUser.id && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 font-extrabold text-[9px] uppercase rounded-md flex items-center gap-1 shrink-0">
                            <Crown className="w-3 h-3 text-amber-600 fill-amber-500" />
                            Owner
                          </span>
                        )}
                      </div>
                      {group.description && (
                        <p className="text-xs font-semibold text-slate-500 line-clamp-1">
                          {group.description}
                        </p>
                      )}
                      <div className="flex items-center gap-3 text-[11px] font-extrabold text-slate-400 pt-0.5">
                        <span>👥 {group.members.length} {group.members.length === 1 ? 'member' : 'members'}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-3 pt-3 sm:pt-0 border-t sm:border-t-0 border-slate-100">
                    {group.lastMessageText && (
                      <div className="text-xs font-medium text-slate-600 line-clamp-1 max-w-xs flex items-center gap-1.5 bg-slate-50 group-hover:bg-sky-100/60 px-3 py-1.5 rounded-xl border border-slate-200 transition-colors">
                        <MessageSquare className="w-3.5 h-3.5 text-sky-500 shrink-0" />
                        <span className="truncate">{group.lastMessageText}</span>
                      </div>
                    )}
                    <div className="p-2.5 bg-slate-100 group-hover:bg-sky-500 text-slate-400 group-hover:text-white rounded-2xl border-2 border-slate-200 group-hover:border-sky-600 transition-all shrink-0 ml-auto sm:ml-0">
                      <ChevronRight className="w-5 h-5" />
                    </div>
                  </div>
                </div>
              ))}

            {groups.filter(
              (g) =>
                !groupSearchQuery.trim() ||
                g.name.toLowerCase().includes(groupSearchQuery.trim().toLowerCase()) ||
                (g.description &&
                  g.description.toLowerCase().includes(groupSearchQuery.trim().toLowerCase()))
            ).length === 0 && (
              <div className="p-12 text-center bg-white rounded-3xl border-4 border-dashed border-slate-200 space-y-2">
                <p className="text-sm font-black text-slate-700 uppercase tracking-tight">No study groups found</p>
                <p className="text-xs text-slate-400">Try searching for a different group name or description</p>
              </div>
            )}
          </div>
        </div>
      ) : (
        /* SCREEN 2: Separate Active Group Chat & Detail Screen */
        <div className="w-full max-w-5xl mx-auto bg-white rounded-3xl border-4 border-slate-200 shadow-md overflow-hidden flex flex-col min-h-[650px]">
          {/* Group Header Bar with Back Button */}
          <div className="p-4 sm:p-5 bg-slate-50 border-b-4 border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              {/* Back Button to Return to Group List Screen */}
              <button
                onClick={() => setSelectedGroupId(null)}
                className="px-3.5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 font-extrabold rounded-2xl border-2 border-slate-300 transition-colors flex items-center gap-1.5 cursor-pointer text-xs shrink-0 shadow-xs active:translate-y-0.5"
                title="Back to All Groups List"
              >
                <ArrowLeft className="w-4 h-4 text-slate-700" />
                <span className="font-black uppercase tracking-wider">All Groups</span>
              </button>

                    <div className="w-11 h-11 bg-white rounded-2xl border-2 border-slate-200 flex items-center justify-center text-2xl shadow-sm shrink-0">
                      {currentGroup.icon || '📚'}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <h2 className="text-base sm:text-lg font-black text-slate-800 tracking-tight truncate">
                          {currentGroup.name}
                        </h2>
                        {isOwner && (
                          <span className="px-2 py-0.5 bg-amber-100 text-amber-800 border border-amber-300 font-extrabold text-[9px] uppercase rounded-md flex items-center gap-1 shrink-0">
                            <Crown className="w-3 h-3 text-amber-600 fill-amber-500" />
                            Owner
                          </span>
                        )}
                      </div>
                      {currentGroup.description && (
                        <p className="text-xs font-semibold text-slate-500 mt-0.5 line-clamp-1">
                          {currentGroup.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Header Action Buttons */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => setShowLinkModal(true)}
                      className="px-3 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-xl border-b-2 border-emerald-700 active:border-b-0 active:translate-y-0.5 transition-all text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <Link className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Link Path</span>
                    </button>

                    <button
                      onClick={() => setShowAddMemberModal(true)}
                      className="px-3 py-2 bg-sky-500 hover:bg-sky-400 text-white font-extrabold rounded-xl border-b-2 border-sky-700 active:border-b-0 active:translate-y-0.5 transition-all text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">Add Member</span>
                    </button>

                    <button
                      onClick={() => setShowConfirmDelete(true)}
                      className="p-2 bg-rose-50 hover:bg-rose-100 text-rose-600 rounded-xl border-2 border-rose-200 transition-colors cursor-pointer"
                      title={isOwner ? 'Delete Group' : 'Leave Group'}
                    >
                      {isOwner ? <Trash2 className="w-4 h-4" /> : <LogOut className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

              {/* Navigation Sub-Tabs */}
              <div className="flex border-b-2 border-slate-200 bg-white px-4">
                <button
                  onClick={() => setActiveTab('chat')}
                  className={`py-3 px-5 font-black text-xs uppercase tracking-wider flex items-center gap-2 border-b-4 transition-all cursor-pointer ${
                    activeTab === 'chat'
                      ? 'border-sky-500 text-sky-600 bg-sky-50/50'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <MessageSquare className="w-4 h-4" />
                  Group Chat ({messages.length})
                </button>

                <button
                  onClick={() => setActiveTab('materials')}
                  className={`py-3 px-5 font-black text-xs uppercase tracking-wider flex items-center gap-2 border-b-4 transition-all cursor-pointer ${
                    activeTab === 'materials'
                      ? 'border-emerald-500 text-emerald-600 bg-emerald-50/50'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  Linked Materials ({linkedFolders.length + linkedGuides.length})
                </button>

                <button
                  onClick={() => setActiveTab('members')}
                  className={`py-3 px-5 font-black text-xs uppercase tracking-wider flex items-center gap-2 border-b-4 transition-all cursor-pointer ${
                    activeTab === 'members'
                      ? 'border-amber-500 text-amber-600 bg-amber-50/50'
                      : 'border-transparent text-slate-400 hover:text-slate-700'
                  }`}
                >
                  <Users className="w-4 h-4" />
                  Members ({currentGroup.members.length})
                </button>
              </div>

              {/* Tab 1: GROUP CHAT */}
              {activeTab === 'chat' && (
                <div className="flex-1 flex flex-col justify-between bg-slate-50/50 p-4 min-h-[450px]">
                  {/* Messages Feed */}
                  <div className="flex-1 overflow-y-auto space-y-3 pr-2 mb-4 max-h-[420px]">
                    {messages.length === 0 ? (
                      <div className="text-center py-12 space-y-2">
                        <div className="w-12 h-12 bg-sky-100 rounded-full flex items-center justify-center text-sky-600 mx-auto">
                          <MessageSquare className="w-6 h-6" />
                        </div>
                        <p className="text-xs font-bold text-slate-500">
                          Welcome to {currentGroup.name}!
                        </p>
                        <p className="text-[11px] font-medium text-slate-400">
                          Start chatting or ask a study question to get started.
                        </p>
                      </div>
                    ) : (
                      messages.map((msg) => {
                        const isMe = msg.senderUid === currentUser.id;
                        const isAI = msg.senderUid === 'gemini_bot';
                        const canDelete = isOwner || isMe;

                        const isLong = msg.text.length > 250 || msg.text.split('\n').length > 4;
                        const isExpanded = !!expandedMessageIds[msg.id];
                        const displayedMessageText =
                          isLong && !isExpanded
                            ? msg.text.slice(0, 220).trim() + '...'
                            : msg.text;

                        return (
                          <div
                            key={msg.id}
                            className={`flex gap-2 items-end group relative ${isMe ? 'justify-end' : 'justify-start'}`}
                          >
                            {!isMe && (
                              <div className="w-8 h-8 rounded-full bg-slate-200 border border-slate-300 flex items-center justify-center text-xs font-black shrink-0 overflow-hidden mb-1">
                                {isAI ? (
                                  '🤖'
                                ) : msg.senderAvatar ? (
                                  <img src={msg.senderAvatar} alt="" className="w-full h-full object-cover" />
                                ) : (
                                  msg.senderName?.charAt(0) || 'U'
                                )}
                              </div>
                            )}

                            {/* Action Menu Trigger (Hover on left for my messages) */}
                            {isMe && (
                              <div className="opacity-0 group-hover:opacity-100 transition-all mb-1 shrink-0 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenContextMenu(e, msg)}
                                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 rounded-xl transition-all cursor-pointer"
                                  title="Message options (Right-click)"
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}

                            <div
                              id={`group-msg-${msg.id}`}
                              onContextMenu={(e) => handleOpenContextMenu(e, msg)}
                              className={`min-w-[150px] sm:min-w-[180px] max-w-xs sm:max-w-md rounded-2xl p-3 shadow-xs border-2 transition-all relative ${
                                highlightedMessageId === msg.id
                                  ? 'ring-4 ring-amber-400 border-amber-400 scale-[1.03] shadow-xl z-20 bg-amber-50 text-slate-900'
                                  : isMe
                                  ? 'bg-sky-500 text-white border-sky-600 rounded-tr-none'
                                  : isAI
                                  ? 'bg-amber-50 text-amber-900 border-amber-300 rounded-tl-none'
                                  : 'bg-white text-slate-800 border-slate-200 rounded-tl-none'
                              }`}
                            >
                              {!isMe && (
                                <p
                                  className={`text-[10px] font-black uppercase mb-1 ${
                                    isAI ? 'text-amber-700' : 'text-slate-400'
                                  }`}
                                >
                                  {msg.senderName}{' '}
                                  {msg.senderUserId && `@${msg.senderUserId}`}
                                </p>
                              )}

                              {/* Replying Quote Block */}
                              {msg.replyTo && (
                                <div
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    if (msg.replyTo?.id) {
                                      scrollToMessage(msg.replyTo.id);
                                    }
                                  }}
                                  className={`p-2 rounded-xl mb-2 text-xs border-l-4 cursor-pointer hover:brightness-95 active:scale-[0.98] transition-all group/reply ${
                                    isMe
                                      ? 'bg-sky-600/80 border-sky-200 text-sky-50 hover:bg-sky-600'
                                      : 'bg-slate-100 border-sky-500 text-slate-700 hover:bg-slate-200'
                                  }`}
                                  title="Click to jump to original message"
                                >
                                  <div className="flex items-center gap-1 text-[10px] font-black uppercase tracking-wider opacity-90 mb-0.5">
                                    <Reply className="w-3 h-3 group-hover/reply:-translate-x-0.5 transition-transform" />
                                    <span>Replying to {msg.replyTo.senderName}</span>
                                  </div>
                                  <p className="line-clamp-1 text-[11px] font-medium opacity-90 italic truncate">
                                    "{formatReplyText(msg.replyTo.text, 60)}"
                                  </p>
                                </div>
                              )}

                              {/* Markdown Formatted Text */}
                              <div className={`text-xs font-medium leading-normal markdown-body whitespace-pre-wrap break-words [&_p]:m-0 [&_p]:p-0 [&_h1]:m-0 [&_h1]:text-sm [&_h2]:m-0 [&_h2]:text-xs [&_h3]:m-0 ${
                                isMe
                                  ? 'text-white [&_strong]:font-black [&_strong]:text-white [&_em]:italic [&_code]:bg-sky-600/80 [&_code]:text-sky-100 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_pre]:bg-sky-700 [&_pre]:p-2 [&_pre]:rounded-lg [&_a]:underline [&_a]:text-sky-100 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4'
                                  : 'text-slate-800 [&_strong]:font-black [&_strong]:text-slate-900 [&_em]:italic [&_code]:bg-slate-100 [&_code]:text-slate-900 [&_code]:px-1.5 [&_code]:py-0.5 [&_code]:rounded [&_pre]:bg-slate-800 [&_pre]:text-slate-100 [&_pre]:p-2 [&_pre]:rounded-lg [&_a]:underline [&_a]:text-sky-600 [&_ul]:list-disc [&_ul]:pl-4 [&_ol]:list-decimal [&_ol]:pl-4'
                              }`}>
                                <Markdown>{displayedMessageText}</Markdown>
                              </div>

                              {/* View More / Show Less for Long Messages */}
                              {isLong && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setExpandedMessageIds((prev) => ({
                                      ...prev,
                                      [msg.id]: !prev[msg.id],
                                    }));
                                  }}
                                  className={`mt-1.5 text-[11px] font-extrabold flex items-center gap-1 hover:underline cursor-pointer ${
                                    isMe
                                      ? 'text-sky-100 hover:text-white'
                                      : isAI
                                      ? 'text-amber-800 hover:text-amber-950'
                                      : 'text-sky-600 hover:text-sky-800'
                                  }`}
                                >
                                  <span>{isExpanded ? 'Show less' : 'View more'}</span>
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}

                              {/* Attached Study Path or Folder */}
                              {msg.attachment && (
                                <div
                                  onClick={() => {
                                    if (msg.attachment?.type === 'guide') {
                                      onOpenGuidePath(msg.attachment.id);
                                    } else if (msg.attachment?.id) {
                                      setActiveTab('materials');
                                      setGroupFolderId(msg.attachment.id);
                                    }
                                  }}
                                  className={`mt-2 p-2.5 rounded-xl border-2 flex items-center gap-2 cursor-pointer transition-transform hover:scale-[1.02] ${
                                    isMe
                                      ? 'bg-sky-600 border-sky-400 text-white'
                                      : 'bg-slate-100 border-slate-300 text-slate-800'
                                  }`}
                                >
                                  {msg.attachment.type === 'guide' ? (
                                    <BookOpen className="w-4 h-4 text-emerald-400 shrink-0" />
                                  ) : (
                                    <FolderIcon className="w-4 h-4 text-amber-500 shrink-0" />
                                  )}
                                  <div className="flex-1 min-w-0">
                                    <p className="text-[11px] font-extrabold truncate">
                                      {msg.attachment.title}
                                    </p>
                                    <span className="text-[9px] font-bold opacity-80 uppercase">
                                      Click to view {msg.attachment.type}
                                    </span>
                                  </div>
                                </div>
                              )}

                              {/* Emoji Reaction Pills */}
                              {msg.reactions && Object.keys(msg.reactions).length > 0 && (
                                <div className={`flex flex-wrap gap-1 mt-2 ${isMe ? 'justify-end' : 'justify-start'}`}>
                                  {Object.entries(msg.reactions).map(([emoji, uids]) => {
                                    if (!uids || uids.length === 0) return null;
                                    const hasReacted = uids.includes(currentUser.id);
                                    return (
                                      <button
                                        key={emoji}
                                        type="button"
                                        onClick={() => handleToggleReaction(msg.id, emoji)}
                                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                                          hasReacted
                                            ? 'bg-sky-100 border-sky-400 text-sky-900 shadow-xs scale-105 font-black'
                                            : isMe
                                            ? 'bg-sky-600/80 border-sky-400 text-white hover:bg-sky-600'
                                            : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200'
                                        }`}
                                        title={`${uids.length} ${uids.length === 1 ? 'person' : 'people'} reacted`}
                                      >
                                        <span>{emoji}</span>
                                        <span className="text-[10px] font-extrabold">{uids.length}</span>
                                      </button>
                                    );
                                  })}
                                </div>
                              )}

                              <p
                                className={`text-[9px] font-bold text-right mt-1.5 ${
                                  isMe ? 'text-sky-100' : 'text-slate-400'
                                }`}
                              >
                                {new Date(msg.createdAt).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </p>
                            </div>

                            {/* Action Menu Trigger (Hover on right for other's messages) */}
                            {!isMe && (
                              <div className="opacity-0 group-hover:opacity-100 transition-all mb-1 shrink-0 flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => handleOpenContextMenu(e, msg)}
                                  className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200/80 rounded-xl transition-all cursor-pointer"
                                  title="Message options (Right-click)"
                                >
                                  <MoreVertical className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>

                  {/* Chat Input Bar */}
                  <div className="relative">
                    {/* Attachment Popup Menu */}
                    {showAttachmentMenu && (
                      <div className="absolute bottom-14 left-0 bg-white border-2 border-slate-200 shadow-xl rounded-2xl p-3 z-20 w-64 space-y-2 animate-fade-in">
                        <div className="flex items-center justify-between border-b pb-1">
                          <span className="text-[10px] font-black uppercase text-slate-400">
                            Attach to Chat
                          </span>
                          <button
                            onClick={() => setShowAttachmentMenu(false)}
                            className="text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {linkedGuides.length === 0 && linkedFolders.length === 0 ? (
                          <p className="text-[11px] text-slate-400 italic">
                            No materials linked yet. Click "Link Path" above first!
                          </p>
                        ) : (
                          <div className="space-y-1 max-h-36 overflow-y-auto">
                            {linkedGuides.map((g) => (
                              <button
                                key={g.id}
                                type="button"
                                onClick={() =>
                                  handleSendMessage(undefined, {
                                    type: 'guide',
                                    id: g.id,
                                    title: g.title,
                                  })
                                }
                                className="w-full text-left p-2 rounded-xl hover:bg-slate-100 text-xs font-bold text-slate-700 flex items-center gap-2 truncate cursor-pointer"
                              >
                                <BookOpen className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                                <span className="truncate">{g.title}</span>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}

                    {/* AI Tip & Clear Chat Bar */}
                    <div className="flex items-center justify-between mb-2 px-1 gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={handleAskAIStudyTip}
                        className="text-[11px] font-extrabold text-indigo-600 hover:text-indigo-700 bg-indigo-50 hover:bg-indigo-100 px-3 py-1 rounded-xl border border-indigo-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5 fill-indigo-600" />
                        Ask AI Assistant for Group Study Tip
                      </button>

                      {isOwner && messages.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowClearChatModal(true)}
                          className="text-[11px] font-extrabold text-rose-600 hover:text-rose-700 bg-rose-50 hover:bg-rose-100 px-3 py-1 rounded-xl border border-rose-200 transition-colors flex items-center gap-1.5 cursor-pointer ml-auto"
                          title="Clear entire group chat history (Admin only)"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Clear Chat
                        </button>
                      )}
                    </div>

                    {/* Replying Preview Banner */}
                    {replyingToMessage && (
                      <div className="bg-sky-50 border-2 border-sky-200 p-2.5 rounded-2xl mb-2 flex items-center justify-between gap-2 text-xs animate-fade-in shadow-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <div className="p-1.5 bg-sky-100 rounded-xl text-sky-600 shrink-0">
                            <Reply className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <span className="font-black text-sky-900 block text-[11px] uppercase tracking-wider">
                              Replying to {replyingToMessage.senderName}
                            </span>
                            <p className="text-slate-600 truncate text-xs font-semibold">
                              {formatReplyText(replyingToMessage.text, 65)}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReplyingToMessage(null)}
                          className="p-1 hover:bg-sky-200/60 rounded-xl text-slate-500 hover:text-slate-800 transition-colors cursor-pointer"
                          title="Cancel reply"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendMessage}
                      className="flex items-end gap-2 bg-white p-2 rounded-2xl border-2 border-slate-200 shadow-sm focus-within:border-sky-500 transition-all"
                    >
                      <button
                        type="button"
                        onClick={() => setShowAttachmentMenu(!showAttachmentMenu)}
                        className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer shrink-0 mb-0.5"
                        title="Attach Linked Material"
                      >
                        <Paperclip className="w-5 h-5" />
                      </button>

                      <textarea
                        ref={chatInputRef}
                        rows={1}
                        value={inputText}
                        onChange={(e) => setInputText(e.target.value)}
                        onKeyDown={handleInputKeyDown}
                        placeholder="Type message or ask group question (Shift+Enter for new line)..."
                        className="flex-1 text-xs font-semibold text-slate-800 placeholder-slate-400 focus:outline-none resize-none max-h-32 overflow-y-auto py-1.5 leading-relaxed"
                      />

                      <button
                        type="submit"
                        disabled={!inputText.trim() || isSending}
                        className="p-2.5 bg-sky-500 hover:bg-sky-400 disabled:opacity-40 text-white rounded-xl border-b-2 border-sky-700 transition-colors cursor-pointer shrink-0 mb-0.5"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                </div>
              )}

              {/* Tab 2: LINKED MATERIALS (FILE MANAGER UI) */}
              {activeTab === 'materials' && (
                <div className="p-6 space-y-6">
                  {/* Top File Manager Header / Banner */}
                  <div className="p-4 bg-gradient-to-r from-emerald-500 to-teal-600 rounded-2xl text-white shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-xl bg-white/20 backdrop-blur-sm flex items-center justify-center shrink-0">
                        <FolderIcon className="w-5 h-5 text-white fill-white/20" />
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wider text-emerald-100">
                          Group File Manager
                        </h4>
                        <p className="text-sm font-extrabold text-white">
                          Shared Materials & Study Paths
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => setShowLinkModal(true)}
                      className="px-4 py-2 bg-white text-emerald-700 hover:bg-emerald-50 font-black text-xs uppercase tracking-wider rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
                    >
                      <Plus className="w-4 h-4" />
                      Link Materials
                    </button>
                  </div>

                  {/* File Manager Toolbar: Breadcrumbs & Search */}
                  <div className="bg-slate-50 border-2 border-slate-200 rounded-2xl p-3 flex flex-col md:flex-row md:items-center justify-between gap-3">
                    {/* Breadcrumbs Navigation */}
                    <div className="flex items-center gap-2 overflow-x-auto text-xs font-bold text-slate-600">
                      <button
                        onClick={() => setGroupFolderId(null)}
                        className={`hover:text-emerald-600 flex items-center gap-1.5 cursor-pointer px-2.5 py-1 rounded-lg transition-colors ${
                          !groupFolderId ? 'text-emerald-700 font-extrabold bg-emerald-100/80' : 'text-slate-500'
                        }`}
                      >
                        <FolderIcon className="w-3.5 h-3.5" />
                        <span>Root Materials</span>
                      </button>

                      {currentFolder && (
                        <>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <div className="flex items-center gap-1.5 text-emerald-700 font-black bg-emerald-100/80 px-2.5 py-1 rounded-lg">
                            <FolderIcon className="w-3.5 h-3.5 text-emerald-600 fill-emerald-200" />
                            <span className="truncate max-w-[180px]">{currentFolder.name}</span>
                          </div>
                        </>
                      )}
                    </div>

                    {/* Controls: Search and View Mode */}
                    <div className="flex items-center gap-2">
                      <div className="relative flex-1 md:w-56">
                        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={fileSearchQuery}
                          onChange={(e) => setFileSearchQuery(e.target.value)}
                          placeholder="Search in files..."
                          className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-700 placeholder-slate-400 focus:outline-none focus:border-emerald-500"
                        />
                        {fileSearchQuery && (
                          <button
                            onClick={() => setFileSearchQuery('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <div className="flex items-center bg-white border border-slate-300 rounded-xl p-0.5">
                        <button
                          onClick={() => setFileViewMode('grid')}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            fileViewMode === 'grid' ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-slate-600'
                          }`}
                          title="Grid View"
                        >
                          <Grid className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => setFileViewMode('list')}
                          className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                            fileViewMode === 'list' ? 'bg-emerald-500 text-white' : 'text-slate-400 hover:text-slate-600'
                          }`}
                          title="List View"
                        >
                          <List className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* BROWSING INSIDE A SPECIFIC FOLDER */}
                  {groupFolderId ? (
                    <div className="space-y-4">
                      {/* Back Button & Folder Info Header */}
                      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                        <button
                          onClick={() => setGroupFolderId(null)}
                          className="text-xs font-extrabold text-slate-600 hover:text-emerald-600 flex items-center gap-1.5 bg-slate-100 hover:bg-slate-200 px-3 py-1.5 rounded-xl transition-colors cursor-pointer"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          Back to Root
                        </button>

                        <div className="flex items-center gap-2">
                          <span className="text-[10px] font-black uppercase text-amber-800 bg-amber-100 px-2.5 py-1 rounded-full border border-amber-300">
                            Folder Contents ({folderGuidesFiltered.length} items)
                          </span>
                        </div>
                      </div>

                      {folderGuidesFiltered.length === 0 ? (
                        <div className="p-10 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-2">
                          <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                          <p className="text-xs font-bold text-slate-500">
                            No study paths found inside this folder
                          </p>
                          <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                            Study paths added to or created in this folder automatically sync to all group members.
                          </p>
                        </div>
                      ) : fileViewMode === 'grid' ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {folderGuidesFiltered.map((guide) => (
                            <div
                              key={guide.id}
                              className="p-4 bg-white border-2 border-slate-200 hover:border-emerald-400 rounded-2xl flex flex-col justify-between gap-3 transition-all shadow-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-start gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                    <BookOpen className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <h4 className="font-extrabold text-sm text-slate-800 line-clamp-1">
                                      {guide.title}
                                    </h4>
                                    <p className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                                      {guide.description || 'Interactive AI Study Path'}
                                    </p>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-extrabold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                                    {guide.completedLessons || 0}/{guide.totalLessons || 0} Lessons
                                  </span>
                                  <span className="text-[10px] font-bold text-slate-400">
                                    @{guide.ownerName || 'User'}
                                  </span>
                                </div>

                                <div className="flex items-center gap-1.5">
                                  <button
                                    onClick={() => {
                                      handleSendMessage(undefined, {
                                        type: 'guide',
                                        id: guide.id,
                                        title: guide.title,
                                      });
                                      setActiveTab('chat');
                                    }}
                                    className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-xl transition-colors cursor-pointer"
                                    title="Share in Chat"
                                  >
                                    <Paperclip className="w-4 h-4" />
                                  </button>
                                  <button
                                    onClick={() => onOpenGuidePath(guide.id)}
                                    className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                                  >
                                    <Play className="w-3 h-3 fill-white" />
                                    Launch
                                  </button>
                                </div>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {folderGuidesFiltered.map((guide) => (
                            <div
                              key={guide.id}
                              className="p-3 bg-white border border-slate-200 hover:border-emerald-400 rounded-xl flex items-center justify-between gap-3 transition-all"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <BookOpen className="w-5 h-5 text-emerald-600 shrink-0" />
                                <div className="min-w-0">
                                  <h4 className="font-extrabold text-xs text-slate-800 truncate">
                                    {guide.title}
                                  </h4>
                                  <span className="text-[10px] text-slate-400">
                                    Shared by @{guide.ownerName || 'User'} • {guide.completedLessons || 0}/{guide.totalLessons || 0} Lessons
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  onClick={() => onOpenGuidePath(guide.id)}
                                  className="px-3 py-1 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-lg text-[11px] uppercase tracking-wider flex items-center gap-1 cursor-pointer"
                                >
                                  <Play className="w-3 h-3 fill-white" />
                                  Open
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    /* TOP-LEVEL ROOT VIEW */
                    <div className="space-y-6">
                      {/* Section 1: Linked Folders */}
                      {filteredFolders.length > 0 && (
                        <div className="space-y-3">
                          <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <FolderIcon className="w-4 h-4 text-amber-500 fill-amber-100" />
                            Shared Folders ({filteredFolders.length})
                          </h3>

                          {fileViewMode === 'grid' ? (
                            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                              {filteredFolders.map((folder) => {
                                const guideCount = allGuides.filter(
                                  (g) => g.folderId === folder.id
                                ).length;

                                return (
                                  <div
                                    key={folder.id}
                                    onClick={() => setGroupFolderId(folder.id)}
                                    className="p-4 bg-amber-50/70 hover:bg-amber-100/80 border-2 border-amber-200 hover:border-amber-400 rounded-2xl flex flex-col justify-between cursor-pointer transition-all hover:shadow-sm gap-3 group"
                                  >
                                    <div className="flex items-start justify-between">
                                      <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-300 flex items-center justify-center">
                                        <FolderIcon className="w-5 h-5 text-amber-600 fill-amber-200" />
                                      </div>
                                      <ChevronRight className="w-4 h-4 text-amber-500 group-hover:translate-x-0.5 transition-transform" />
                                    </div>

                                    <div>
                                      <h4 className="font-black text-sm text-slate-800 line-clamp-1">
                                        {folder.name}
                                      </h4>
                                      <div className="flex items-center justify-between text-[10px] font-bold text-amber-800 mt-1">
                                        <span>{guideCount} Study Paths</span>
                                        <span>@{folder.ownerName || 'User'}</span>
                                      </div>
                                    </div>
                                  </div>
                                );
                              })}
                            </div>
                          ) : (
                            <div className="space-y-2">
                              {filteredFolders.map((folder) => {
                                const guideCount = allGuides.filter(
                                  (g) => g.folderId === folder.id
                                ).length;

                                return (
                                  <div
                                    key={folder.id}
                                    onClick={() => setGroupFolderId(folder.id)}
                                    className="p-3 bg-amber-50/70 hover:bg-amber-100/80 border border-amber-200 rounded-xl flex items-center justify-between cursor-pointer transition-all"
                                  >
                                    <div className="flex items-center gap-3">
                                      <FolderIcon className="w-5 h-5 text-amber-500 fill-amber-200 shrink-0" />
                                      <div>
                                        <h4 className="font-extrabold text-xs text-slate-800">
                                          {folder.name}
                                        </h4>
                                        <span className="text-[10px] text-amber-800 font-bold">
                                          {guideCount} Study Paths • Shared by @{folder.ownerName || 'User'}
                                        </span>
                                      </div>
                                    </div>
                                    <ChevronRight className="w-4 h-4 text-amber-500" />
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>
                      )}

                      {/* Section 2: Linked Study Paths */}
                      <div className="space-y-3">
                        <h3 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                          <BookOpen className="w-4 h-4 text-emerald-500" />
                          Shared Study Paths ({filteredGuides.length})
                        </h3>

                        {filteredFolders.length === 0 && filteredGuides.length === 0 ? (
                          <div className="p-10 text-center bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200 space-y-3">
                            <BookOpen className="w-10 h-10 text-slate-300 mx-auto" />
                            <p className="text-xs font-bold text-slate-500">
                              No materials linked to this study group
                            </p>
                            <p className="text-[11px] text-slate-400 max-w-sm mx-auto">
                              Link folders or study paths to share learning materials with all group members automatically!
                            </p>
                            <button
                              onClick={() => setShowLinkModal(true)}
                              className="px-4 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-xl text-xs uppercase tracking-wider border-b-2 border-emerald-700 transition-all cursor-pointer inline-flex items-center gap-1.5"
                            >
                              + Link Folder or Study Path
                            </button>
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {filteredGuides.map((guide) => (
                              <div
                                key={guide.id}
                                className="p-4 bg-white border-2 border-slate-200 hover:border-sky-400 rounded-2xl flex flex-col justify-between gap-3 transition-all shadow-xs"
                              >
                                <div className="flex items-start gap-3">
                                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-600 flex items-center justify-center shrink-0">
                                    <BookOpen className="w-5 h-5" />
                                  </div>
                                  <div>
                                    <h4 className="font-black text-sm text-slate-800 line-clamp-1">
                                      {guide.title}
                                    </h4>
                                    <p className="text-xs font-medium text-slate-500 line-clamp-1 mt-0.5">
                                      {guide.description || 'Interactive AI Study Path'}
                                    </p>
                                  </div>
                                </div>

                                <div className="flex items-center justify-between border-t border-slate-100 pt-3 mt-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-extrabold text-sky-600 bg-sky-50 px-2 py-0.5 rounded-md border border-sky-200">
                                      {guide.completedLessons || 0}/{guide.totalLessons || 0} Lessons
                                    </span>
                                    <span className="text-[10px] font-bold text-slate-400">
                                      @{guide.ownerName || 'User'}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-1.5">
                                    <button
                                      onClick={() => {
                                        handleSendMessage(undefined, {
                                          type: 'guide',
                                          id: guide.id,
                                          title: guide.title,
                                        });
                                        setActiveTab('chat');
                                      }}
                                      className="p-2 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-xl transition-colors cursor-pointer"
                                      title="Share in Chat"
                                    >
                                      <Paperclip className="w-4 h-4" />
                                    </button>
                                    <button
                                      onClick={() => onOpenGuidePath(guide.id)}
                                      className="px-3 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-xl text-xs uppercase tracking-wider flex items-center gap-1 shadow-xs transition-all cursor-pointer"
                                    >
                                      <Play className="w-3 h-3 fill-white" />
                                      Study Path
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* Tab 3: MEMBERS */}
              {activeTab === 'members' && (
                <div className="p-6 space-y-6">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-black uppercase tracking-wider text-slate-400">
                      Group Members ({currentGroup.members.length})
                    </h3>

                    <button
                      onClick={() => setShowAddMemberModal(true)}
                      className="px-3 py-1.5 bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs rounded-xl border-b-2 border-sky-700 transition-all cursor-pointer flex items-center gap-1"
                    >
                      <UserPlus className="w-3.5 h-3.5" />
                      Add Member
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {currentGroup.members.map((member) => {
                      const isOwnerMember = member.role === 'owner' || member.uid === currentGroup.ownerUid;
                      const isMe = member.uid === currentUser.id;
                      const canRemove = isOwner && !isOwnerMember;

                      return (
                        <div
                          key={member.uid}
                          className="p-4 bg-white rounded-2xl border-2 border-slate-200 flex items-center justify-between shadow-xs gap-2"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-amber-400 border-2 border-amber-600 flex items-center justify-center font-black text-amber-900 overflow-hidden shrink-0">
                              {member.avatarUrl ? (
                                <img src={member.avatarUrl} alt="" className="w-full h-full object-cover" />
                              ) : (
                                member.name.charAt(0)
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <h4 className="font-extrabold text-xs text-slate-800 truncate">
                                  {member.name} {isMe && '(You)'}
                                </h4>
                                {isOwnerMember && (
                                  <Crown className="w-3.5 h-3.5 text-amber-500 fill-amber-400 shrink-0" />
                                )}
                              </div>
                              <p className="text-[10px] font-bold text-slate-400 truncate">
                                @{member.userId || 'learner'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase border ${
                                isOwnerMember
                                  ? 'bg-amber-100 text-amber-800 border-amber-300'
                                  : 'bg-sky-50 text-sky-700 border-sky-200'
                              }`}
                            >
                              {isOwnerMember ? 'Owner' : 'Member'}
                            </span>

                            {canRemove && (
                              <button
                                onClick={() => setMemberToRemove(member)}
                                className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-xl border border-transparent hover:border-rose-200 transition-all cursor-pointer"
                                title={`Remove ${member.name} from group`}
                              >
                                <UserX className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
        </div>
      )}

      {/* Modal: Link Materials */}
      {currentGroup && (
        <LinkMaterialsModal
          isOpen={showLinkModal}
          onClose={() => setShowLinkModal(false)}
          groupName={currentGroup.name}
          availableFolders={allFolders}
          availableGuides={allGuides}
          alreadyLinkedFolderIds={currentGroup.linkedFolderIds || []}
          alreadyLinkedGuideIds={currentGroup.linkedGuideIds || []}
          onLinkMaterials={handleSaveLinkedMaterials}
        />
      )}

      {/* Modal: Add Member */}
      {showAddMemberModal && currentGroup && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-black text-slate-800 uppercase text-sm">Add Friends to Group</h3>
              <button
                onClick={() => setShowAddMemberModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {friends.length === 0 ? (
              <p className="text-xs font-semibold text-slate-500 text-center py-4">
                No friends available. Add friends in the Friends tab first!
              </p>
            ) : (
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {friends.map((friend) => {
                  const isAlreadyMember = currentGroup.members.some((m) => m.uid === friend.id);
                  return (
                    <div
                      key={friend.id}
                      className="flex items-center justify-between p-3 rounded-2xl border-2 border-slate-200"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-amber-400 border border-amber-600 flex items-center justify-center text-xs font-bold text-amber-900">
                          {friend.name.charAt(0)}
                        </div>
                        <div>
                          <p className="text-xs font-extrabold text-slate-800">{friend.name}</p>
                          <p className="text-[10px] text-slate-400">@{friend.userId}</p>
                        </div>
                      </div>

                      {isAlreadyMember ? (
                        <span className="text-[10px] font-bold text-slate-400 bg-slate-100 px-2 py-1 rounded-md">
                          Already in group
                        </span>
                      ) : (
                        <button
                          onClick={() => handleAddMemberToGroup(friend)}
                          className="px-3 py-1 bg-sky-500 hover:bg-sky-400 text-white font-extrabold text-xs rounded-xl border-b-2 border-sky-700 cursor-pointer"
                        >
                          Add
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modal: Confirm Clear Chat */}
      {showClearChatModal && currentGroup && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
              <Trash2 className="w-6 h-6" />
            </div>
            <h3 className="font-black text-slate-800 uppercase text-sm">
              Clear Entire Chat History?
            </h3>
            <p className="text-xs font-medium text-slate-500">
              As the group owner, this will permanently delete all {messages.length} messages in <span className="font-bold text-slate-700">{currentGroup.name}</span> for everyone in the group.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowClearChatModal(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 font-extrabold text-xs rounded-xl text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleClearChatHistory}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 font-extrabold text-xs rounded-xl text-white border-b-2 border-rose-700 cursor-pointer"
              >
                Clear Chat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Delete or Leave */}
      {showConfirmDelete && currentGroup && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
              <LogOut className="w-6 h-6" />
            </div>
            <h3 className="font-black text-slate-800 uppercase text-sm">
              {isOwner ? 'Delete Study Group?' : 'Leave Study Group?'}
            </h3>
            <p className="text-xs font-medium text-slate-500">
              {isOwner
                ? 'This will permanently remove the group chat for all members.'
                : 'You will leave this study group chat.'}
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setShowConfirmDelete(false)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 font-extrabold text-xs rounded-xl text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteOrLeaveGroup}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 font-extrabold text-xs rounded-xl text-white border-b-2 border-rose-700 cursor-pointer"
              >
                {isOwner ? 'Delete' : 'Leave'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Confirm Remove Member */}
      {memberToRemove && currentGroup && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
          <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-sm w-full p-6 space-y-4 text-center">
            <div className="w-12 h-12 bg-rose-100 text-rose-600 rounded-2xl flex items-center justify-center mx-auto">
              <UserX className="w-6 h-6" />
            </div>
            <h3 className="font-black text-slate-800 uppercase text-sm">
              Remove Group Member?
            </h3>
            <p className="text-xs font-medium text-slate-500 leading-relaxed">
              Are you sure you want to remove <span className="font-bold text-slate-800">{memberToRemove.name}</span> (@{memberToRemove.userId || 'learner'}) from <span className="font-bold text-slate-800">{currentGroup.name}</span>? They will lose access to group chat messages and linked study materials.
            </p>

            <div className="flex gap-3 pt-2">
              <button
                onClick={() => setMemberToRemove(null)}
                className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 font-extrabold text-xs rounded-xl text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmRemoveMember}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-600 font-extrabold text-xs rounded-xl text-white border-b-2 border-rose-700 cursor-pointer flex items-center justify-center gap-1"
              >
                <UserX className="w-3.5 h-3.5" />
                <span>Remove</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Right Click / Message Options Context Menu */}
      {contextMenu && (
        <>
          <div
            className="fixed inset-0 z-40"
            onClick={() => setContextMenu(null)}
            onContextMenu={(e) => {
              e.preventDefault();
              setContextMenu(null);
            }}
          />

          <div
            style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
            className="fixed z-50 bg-white rounded-2xl border-2 border-slate-200 shadow-2xl p-2 w-64 animate-fade-in space-y-1 text-slate-800"
          >
            <div className="px-2 py-1 flex items-center justify-between text-[10px] font-black uppercase text-slate-400 border-b border-slate-100 pb-1">
              <span>Message Actions</span>
              <span className="truncate max-w-[100px]">@{contextMenu.msg.senderName}</span>
            </div>

            {/* Quick Emojis Row */}
            <div className="p-1 bg-slate-50 rounded-xl border border-slate-200 flex items-center justify-between gap-1 overflow-x-auto">
              {['👍', '❤️', '😂', '😮', '😢', '🔥', '🎉', '👏'].map((emoji) => {
                const hasReacted = contextMenu.msg.reactions?.[emoji]?.includes(currentUser.id);
                return (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => handleToggleReaction(contextMenu.msg.id, emoji)}
                    className={`p-1 hover:bg-white rounded-lg text-base transition-transform hover:scale-125 cursor-pointer ${
                      hasReacted ? 'bg-sky-100 ring-2 ring-sky-400' : ''
                    }`}
                    title={`React with ${emoji}`}
                  >
                    {emoji}
                  </button>
                );
              })}
            </div>

            {/* Reply Option */}
            <button
              type="button"
              onClick={() => {
                setReplyingToMessage({
                  id: contextMenu.msg.id,
                  senderName: contextMenu.msg.senderName,
                  text: contextMenu.msg.text,
                });
                setContextMenu(null);
              }}
              className="w-full text-left px-3 py-2 text-xs font-extrabold text-slate-700 hover:text-sky-600 hover:bg-sky-50 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Reply className="w-4 h-4 text-sky-500" />
              Reply to Message
            </button>

            {/* Delete Option - restricted to Owner or Message Sender */}
            {(isOwner || contextMenu.msg.senderUid === currentUser.id) && (
              <button
                type="button"
                onClick={() => {
                  handleDeleteMessage(contextMenu.msg.id);
                  setContextMenu(null);
                }}
                className="w-full text-left px-3 py-2 text-xs font-extrabold text-rose-600 hover:bg-rose-50 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
              >
                <Trash2 className="w-4 h-4 text-rose-500" />
                Delete Message
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
};
