import React, { useState, useEffect, useRef } from 'react';
import { StudyGuide, Folder, UserProfile, GroupMember } from '../types';
import { JoinedMembersModal } from './JoinedMembersModal';
import { ExitGroupModal } from './ExitGroupModal';
import {
  BookOpen,
  FolderPlus,
  Plus,
  Search,
  Trash2,
  Copy,
  Edit3,
  Layers,
  FileText,
  ChevronRight,
  Folder as FolderIcon,
  FolderOpen,
  Grid,
  List,
  Command,
  ArrowRight,
  MoveRight,
  Check,
  X,
  Sparkles,
  Info,
  CornerDownRight,
  MoreVertical,
  Palette,
  Share2,
  Users,
  LogOut,
} from 'lucide-react';

interface GuidesViewProps {
  guides: StudyGuide[];
  folders: Folder[];
  currentUser: UserProfile;
  activeFolderId?: string;
  onSelectFolder: (folderId?: string) => void;
  onCreateFolder: (name: string, color: string) => void;
  onRenameFolder?: (folderId: string, name: string, color?: string) => void;
  onDeleteFolder?: (folderId: string) => void;
  onOpenGuidePath: (guideId: string) => void;
  onCreateGuideClick: () => void;
  onRenameGuide: (guideId: string, newTitle: string) => void;
  onDuplicateGuide: (guideId: string) => void;
  onDeleteGuide: (guideId: string) => void;
  onMoveGuideFolder: (guideId: string, folderId?: string) => void;
  onShareItem?: (itemType: 'folder' | 'guide', item: Folder | StudyGuide) => void;
  onExitGroup?: (itemType: 'folder' | 'guide', itemId: string) => void;
}

interface ContextMenuState {
  x: number;
  y: number;
  type: 'canvas' | 'folder' | 'guide';
  targetId?: string;
}

export const GuidesView: React.FC<GuidesViewProps> = ({
  guides,
  folders,
  currentUser,
  activeFolderId,
  onSelectFolder,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onOpenGuidePath,
  onCreateGuideClick,
  onRenameGuide,
  onDuplicateGuide,
  onDeleteGuide,
  onMoveGuideFolder,
  onShareItem,
  onExitGroup,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  
  // Selection & Context Menu
  const [selectedItem, setSelectedItem] = useState<{ id: string; type: 'folder' | 'guide' } | null>(null);
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null);

  // Modals
  const [showFolderModal, setShowFolderModal] = useState(false);
  const [folderModalData, setFolderModalData] = useState<{ id?: string; name: string; color: string }>({
    name: '',
    color: '#58cc02',
  });

  const [renamingGuideId, setRenamingGuideId] = useState<string | null>(null);
  const [renameGuideInput, setRenameGuideInput] = useState('');

  const [deletingItem, setDeletingItem] = useState<{ id: string; type: 'folder' | 'guide'; name: string } | null>(null);
  const [movingGuide, setMovingGuide] = useState<StudyGuide | null>(null);

  const [joinedMembersModal, setJoinedMembersModal] = useState<{
    itemTitle: string;
    itemType: 'folder' | 'guide';
    members: GroupMember[];
    ownerUid?: string;
    ownerName?: string;
    ownerUserId?: string;
  } | null>(null);

  const [exitingItem, setExitingItem] = useState<{
    id: string;
    type: 'folder' | 'guide';
    name: string;
    ownerUid?: string;
  } | null>(null);

  const isOwner = (item: Folder | StudyGuide) => !item.ownerUid || item.ownerUid === currentUser.id;

  const containerRef = useRef<HTMLDivElement>(null);

  // Filter folders and guides based on search query
  // Shared materials in a study group are visible in the study guides tab ONLY for the owner.
  // For non-owners, group materials are hidden from the study guides tab and accessed via the study group file manager interface.
  const query = searchQuery.trim().toLowerCase();
  
  const matchingFolders = folders.filter((f) => {
    const itemIsOwner = isOwner(f);
    const isGroupShared = Boolean(f.groupId || f.isGroupStudy || (f.members && f.members.length > 0));
    if (isGroupShared && !itemIsOwner) {
      return false;
    }
    return f.name.toLowerCase().includes(query);
  });

  const matchingGuides = guides.filter((g) => {
    const itemIsOwner = isOwner(g);
    const isGroupShared = Boolean(g.groupId || g.isGroupStudy || (g.members && g.members.length > 0));
    if (isGroupShared && !itemIsOwner) {
      return false;
    }

    const matchesSearch =
      query === '' ||
      g.title.toLowerCase().includes(query) ||
      (g.description && g.description.toLowerCase().includes(query)) ||
      (g.sourceFiles && g.sourceFiles.some((sf) => sf.name.toLowerCase().includes(query)));

    const matchesFolder = query !== '' ? true : (activeFolderId ? g.folderId === activeFolderId : true);
    return matchesSearch && matchesFolder;
  });

  const activeFolderObj = folders.find((f) => f.id === activeFolderId);

  // Handle Right Click Context Menu
  const handleContextMenu = (
    e: React.MouseEvent,
    type: 'canvas' | 'folder' | 'guide',
    targetId?: string
  ) => {
    e.preventDefault();
    e.stopPropagation();

    if (targetId) {
      setSelectedItem({ id: targetId, type: type as 'folder' | 'guide' });
    } else {
      setSelectedItem(null);
    }

    // Clamp context menu inside window bounds
    const menuWidth = 220;
    const menuHeight = 220;
    const x = Math.min(e.clientX, window.innerWidth - menuWidth - 10);
    const y = Math.min(e.clientY, window.innerHeight - menuHeight - 10);

    setContextMenu({ x, y, type, targetId });
  };

  // Global click & keyboard shortcut handlers
  useEffect(() => {
    const handleClickOutside = () => {
      setContextMenu(null);
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore shortcut when typing in input/textarea
      const activeEl = document.activeElement;
      const isInput =
        activeEl &&
        (activeEl.tagName === 'INPUT' ||
          activeEl.tagName === 'TEXTAREA' ||
          (activeEl as HTMLElement).isContentEditable);

      if (isInput) return;

      // Cmd/Ctrl + Shift + N -> New Folder
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setContextMenu(null);
        setFolderModalData({ name: '', color: '#58cc02' });
        setShowFolderModal(true);
        return;
      }

      // Cmd/Ctrl + N -> Create Guide
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setContextMenu(null);
        onCreateGuideClick();
        return;
      }

      // Escape -> close menu / deselect
      if (e.key === 'Escape') {
        setContextMenu(null);
        setSelectedItem(null);
        return;
      }

      // F2 -> Rename selected item
      if (e.key === 'F2' && selectedItem) {
        e.preventDefault();
        setContextMenu(null);
        if (selectedItem.type === 'folder') {
          const f = folders.find((fol) => fol.id === selectedItem.id);
          if (f) {
            setFolderModalData({ id: f.id, name: f.name, color: f.color });
            setShowFolderModal(true);
          }
        } else {
          const g = guides.find((gui) => gui.id === selectedItem.id);
          if (g) {
            setRenamingGuideId(g.id);
            setRenameGuideInput(g.title);
          }
        }
        return;
      }

      // Delete / Backspace -> Delete (if owner) or Exit (if non-owner)
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedItem) {
        e.preventDefault();
        setContextMenu(null);
        if (selectedItem.type === 'folder') {
          const f = folders.find((fol) => fol.id === selectedItem.id);
          if (f) {
            if (!f.ownerUid || f.ownerUid === currentUser.id) {
              setDeletingItem({ id: f.id, type: 'folder', name: f.name });
            } else {
              setExitingItem({ id: f.id, type: 'folder', name: f.name, ownerUid: f.ownerUid });
            }
          }
        } else {
          const g = guides.find((gui) => gui.id === selectedItem.id);
          if (g) {
            if (!g.ownerUid || g.ownerUid === currentUser.id) {
              setDeletingItem({ id: g.id, type: 'guide', name: g.title });
            } else {
              setExitingItem({ id: g.id, type: 'guide', name: g.title, ownerUid: g.ownerUid });
            }
          }
        }
      }
    };

    window.addEventListener('click', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('click', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [selectedItem, folders, guides, onCreateGuideClick]);

  const handleFolderFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (folderModalData.name.trim()) {
      if (folderModalData.id && onRenameFolder) {
        onRenameFolder(folderModalData.id, folderModalData.name.trim(), folderModalData.color);
      } else {
        onCreateFolder(folderModalData.name.trim(), folderModalData.color);
      }
      setShowFolderModal(false);
      setFolderModalData({ name: '', color: '#58cc02' });
    }
  };

  const handleRenameGuideSubmit = (guideId: string) => {
    if (renameGuideInput.trim()) {
      onRenameGuide(guideId, renameGuideInput.trim());
      setRenamingGuideId(null);
    }
  };

  const handleDeleteConfirm = () => {
    if (!deletingItem) return;
    if (deletingItem.type === 'folder' && onDeleteFolder) {
      onDeleteFolder(deletingItem.id);
    } else if (deletingItem.type === 'guide') {
      onDeleteGuide(deletingItem.id);
    }
    setDeletingItem(null);
    setSelectedItem(null);
  };

  return (
    <div
      ref={containerRef}
      onContextMenu={(e) => handleContextMenu(e, 'canvas')}
      className="max-w-6xl mx-auto pb-24 px-4 pt-6 space-y-6 min-h-[80vh] select-none"
    >
      {/* Top Header & Breadcrumb Trail */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-200/80 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-extrabold text-slate-400 uppercase tracking-wider mb-1">
            <button
              onClick={() => onSelectFolder(undefined)}
              className="hover:text-emerald-600 transition-colors cursor-pointer flex items-center gap-1"
            >
              <FolderIcon className="w-3.5 h-3.5 text-amber-500" />
              Explorer
            </button>
            {activeFolderObj && (
              <>
                <ChevronRight className="w-3.5 h-3.5 text-slate-300" />
                <span className="text-slate-800 flex items-center gap-1.5 font-black">
                  <span
                    className="w-2.5 h-2.5 rounded-full inline-block"
                    style={{ backgroundColor: activeFolderObj.color }}
                  />
                  {activeFolderObj.name}
                </span>
              </>
            )}
          </div>
          <h1 className="text-3xl font-black text-slate-800 tracking-tight flex items-center gap-2">
            {activeFolderObj ? activeFolderObj.name : 'All Study Guides'}
          </h1>
          <p className="text-slate-500 font-medium text-xs mt-1">
            Right-click anywhere to manage folders and study paths, or use keyboard shortcuts.
          </p>
        </div>

        {/* Shortcut Legend Indicator Badge */}
        <div className="flex items-center gap-2 bg-slate-100 border border-slate-200/80 px-3 py-2 rounded-2xl text-xs font-bold text-slate-600 shadow-2xs">
          <Command className="w-4 h-4 text-emerald-600" />
          <div className="flex items-center gap-3 text-[11px]">
            <span><kbd className="px-1.5 py-0.5 bg-white rounded-md border border-slate-300 font-mono text-[10px] shadow-2xs">Ctrl+N</kbd> New Guide</span>
            <span className="text-slate-300">|</span>
            <span><kbd className="px-1.5 py-0.5 bg-white rounded-md border border-slate-300 font-mono text-[10px] shadow-2xs">Ctrl+Shift+N</kbd> New Folder</span>
          </div>
        </div>
      </div>

      {/* Explorer Search Bar & Controls */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input - Filters BOTH Folders and Study Paths */}
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search folders or study paths..."
            className="w-full pl-10 pr-10 py-2.5 rounded-2xl border-2 border-slate-200 font-semibold text-sm text-slate-800 focus:outline-none focus:border-emerald-500 bg-white transition-all shadow-2xs"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600 p-0.5 rounded-lg"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Folder Pills / Quick Nav & View Mode Switcher */}
        <div className="flex items-center gap-2">
          {/* View Mode Toggle */}
          <div className="flex items-center bg-slate-100 p-1 rounded-2xl border border-slate-200">
            <button
              onClick={() => setViewMode('grid')}
              className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'grid' ? 'bg-white text-emerald-600 shadow-2xs font-bold' : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Grid View"
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              className={`p-1.5 rounded-xl transition-colors cursor-pointer ${
                viewMode === 'list' ? 'bg-white text-emerald-600 shadow-2xs font-bold' : 'text-slate-400 hover:text-slate-600'
              }`}
              title="List View"
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Folder Breadcrumb Pills bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
        <button
          onClick={() => onSelectFolder(undefined)}
          className={`px-3.5 py-1.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap border ${
            !activeFolderId && !query
              ? 'bg-slate-800 text-white border-slate-900 shadow-2xs'
              : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
          }`}
        >
          📁 All Files ({guides.length})
        </button>

        {folders.map((f) => {
          const count = guides.filter((g) => g.folderId === f.id).length;
          const isSelected = activeFolderId === f.id;

          return (
            <button
              key={f.id}
              onClick={() => {
                setSearchQuery('');
                onSelectFolder(f.id);
              }}
              onContextMenu={(e) => handleContextMenu(e, 'folder', f.id)}
              className={`px-3.5 py-1.5 rounded-xl font-black text-xs uppercase tracking-wider transition-all cursor-pointer whitespace-nowrap border flex items-center gap-2 ${
                isSelected && !query
                  ? 'bg-emerald-500 text-white border-emerald-600 shadow-2xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
              }`}
            >
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: f.color }} />
              <span>{f.name}</span>
              <span className="opacity-75">({count})</span>
            </button>
          );
        })}
      </div>

      {/* SEARCH RESULTS INDICATOR */}
      {query && (
        <div className="bg-emerald-50 border border-emerald-200/80 text-emerald-900 px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center justify-between">
          <span>
            Search query <span className="underline font-black">"{searchQuery}"</span> matched{' '}
            <span className="font-extrabold">{matchingFolders.length} folders</span> and{' '}
            <span className="font-extrabold">{matchingGuides.length} study guides</span>.
          </span>
          <button
            onClick={() => setSearchQuery('')}
            className="text-emerald-700 hover:text-emerald-900 font-extrabold underline text-[11px] cursor-pointer"
          >
            Clear Search
          </button>
        </div>
      )}

      {/* EXPLORER SECTION: FOLDERS */}
      {(!activeFolderId || query) && matchingFolders.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
            <FolderIcon className="w-3.5 h-3.5 text-amber-500" />
            Folders ({matchingFolders.length})
          </h2>

          <div
            className={
              viewMode === 'grid'
                ? 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3'
                : 'space-y-2'
            }
          >
            {matchingFolders.map((folder) => {
              const guideCount = guides.filter((g) => g.folderId === folder.id).length;
              const isSelected = selectedItem?.id === folder.id && selectedItem.type === 'folder';

              if (viewMode === 'list') {
                return (
                  <div
                    key={folder.id}
                    onClick={() => {
                      setSelectedItem({ id: folder.id, type: 'folder' });
                    }}
                    onDoubleClick={() => {
                      setSearchQuery('');
                      onSelectFolder(folder.id);
                    }}
                    onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                    className={`p-3 bg-white border-2 rounded-2xl flex items-center justify-between cursor-pointer transition-all ${
                      isSelected
                        ? 'border-emerald-500 bg-emerald-50/30 shadow-xs'
                        : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-xl flex items-center justify-center text-white font-black shadow-2xs"
                        style={{ backgroundColor: folder.color }}
                      >
                        <FolderIcon className="w-5 h-5 fill-current" />
                      </div>
                      <div>
                        <div className="font-black text-sm text-slate-800">{folder.name}</div>
                        <div className="text-[11px] font-medium text-slate-400">
                          {guideCount} {guideCount === 1 ? 'Study Path' : 'Study Paths'}
                        </div>
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSearchQuery('');
                        onSelectFolder(folder.id);
                      }}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold text-xs rounded-xl transition-colors flex items-center gap-1"
                    >
                      Open
                      <ChevronRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                );
              }

              return (
                <div
                  key={folder.id}
                  onClick={() => setSelectedItem({ id: folder.id, type: 'folder' })}
                  onDoubleClick={() => {
                    setSearchQuery('');
                    onSelectFolder(folder.id);
                  }}
                  onContextMenu={(e) => handleContextMenu(e, 'folder', folder.id)}
                  className={`p-4 bg-white border-2 rounded-3xl cursor-pointer transition-all relative group flex flex-col justify-between h-32 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/20 ring-2 ring-emerald-200 shadow-sm'
                      : 'border-slate-200 hover:border-slate-300 hover:shadow-sm'
                  }`}
                >
                  <div className="flex items-start justify-between">
                    <div
                      className="w-11 h-11 rounded-2xl flex items-center justify-center text-white font-black shadow-2xs"
                      style={{ backgroundColor: folder.color }}
                    >
                      <FolderIcon className="w-6 h-6 fill-current" />
                    </div>

                    <div className="flex items-center gap-1">
                      {(folder.isGroupStudy || (folder.members && folder.members.length > 1) || (folder.ownerUid && folder.ownerUid !== currentUser.id)) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setJoinedMembersModal({
                              itemTitle: folder.name,
                              itemType: 'folder',
                              members: folder.members || [],
                              ownerUid: folder.ownerUid || currentUser.id,
                              ownerName: folder.ownerName || currentUser.name,
                              ownerUserId: folder.ownerUserId || currentUser.userId,
                            });
                          }}
                          className="p-1 text-sky-600 hover:bg-sky-50 rounded-lg transition-colors flex items-center gap-0.5 font-black text-[11px]"
                          title="View Joined Group Members"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>{folder.members?.length || 1}</span>
                        </button>
                      )}

                      {onShareItem && isOwner(folder) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onShareItem('folder', folder);
                          }}
                          className="p-1 text-slate-400 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                          title="Share Folder"
                        >
                          <Share2 className="w-4 h-4" />
                        </button>
                      )}
                      <button
                        onClick={(e) => handleContextMenu(e, 'folder', folder.id)}
                        className="p-1 text-slate-300 hover:text-slate-600 rounded-lg transition-colors opacity-0 group-hover:opacity-100"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <h3 className="font-black text-sm text-slate-800 line-clamp-1 group-hover:text-emerald-600 transition-colors">
                      {folder.name}
                    </h3>
                    <p className="text-[11px] font-bold text-slate-400">
                      {guideCount} {guideCount === 1 ? 'guide' : 'guides'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* EXPLORER SECTION: STUDY GUIDES / PATHS */}
      <div className="space-y-3">
        <h2 className="text-xs font-black text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
          <BookOpen className="w-3.5 h-3.5 text-sky-500" />
          Study Paths ({matchingGuides.length})
        </h2>

        {matchingGuides.length === 0 ? (
          <div className="py-12 text-center bg-white border-2 border-slate-200 border-dashed rounded-3xl p-8 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-2xl mx-auto text-slate-400 font-black">
              📄
            </div>
            <h3 className="text-lg font-black text-slate-800">No Study Guides Found</h3>
            <p className="text-slate-500 text-xs font-medium max-w-md mx-auto">
              Right-click anywhere on the canvas or press <kbd className="px-1.5 py-0.5 bg-slate-100 border border-slate-300 rounded text-[10px] font-mono">Ctrl+N</kbd> to create a new AI study guide.
            </p>
          </div>
        ) : viewMode === 'list' ? (
          /* List Mode Layout */
          <div className="bg-white border-2 border-slate-200 rounded-3xl overflow-hidden divide-y divide-slate-100">
            {matchingGuides.map((guide) => {
              const percent =
                guide.totalLessons > 0
                  ? Math.round((guide.completedLessons / guide.totalLessons) * 100)
                  : 0;
              const folderObj = folders.find((f) => f.id === guide.folderId);
              const isSelected = selectedItem?.id === guide.id && selectedItem.type === 'guide';

              return (
                <div
                  key={guide.id}
                  onClick={() => setSelectedItem({ id: guide.id, type: 'guide' })}
                  onContextMenu={(e) => handleContextMenu(e, 'guide', guide.id)}
                  className={`p-4 flex items-center justify-between gap-4 cursor-pointer transition-colors ${
                    isSelected ? 'bg-emerald-50/40' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-3.5 flex-1 min-w-0">
                    <div className="w-10 h-10 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center font-black shrink-0">
                      <BookOpen className="w-5 h-5 text-emerald-600" />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2 mb-0.5">
                        <span className="font-black text-sm text-slate-800 truncate">
                          {guide.title}
                        </span>
                        {folderObj && (
                          <span
                            className="px-2 py-0.5 rounded-lg text-[9px] font-extrabold uppercase text-slate-700 shrink-0"
                            style={{ backgroundColor: `${folderObj.color}25` }}
                          >
                            {folderObj.name}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-400 font-medium truncate">
                        {guide.description || 'No description provided'}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-6 shrink-0">
                    <div className="text-right hidden md:block">
                      <div className="text-[10px] font-black uppercase text-slate-400">Progress</div>
                      <div className="text-xs font-extrabold text-emerald-600">
                        {guide.completedLessons}/{guide.totalLessons} ({percent}%)
                      </div>
                    </div>

                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        onOpenGuidePath(guide.id);
                      }}
                      className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white font-black text-xs uppercase tracking-wider rounded-xl border-b-2 border-sky-700 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                    >
                      <span>Study Path</span>
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          /* Grid Mode Layout */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matchingGuides.map((guide) => {
              const percent =
                guide.totalLessons > 0
                  ? Math.round((guide.completedLessons / guide.totalLessons) * 100)
                  : 0;

              const folderObj = folders.find((f) => f.id === guide.folderId);
              const isSelected = selectedItem?.id === guide.id && selectedItem.type === 'guide';

              return (
                <div
                  key={guide.id}
                  onClick={() => setSelectedItem({ id: guide.id, type: 'guide' })}
                  onContextMenu={(e) => handleContextMenu(e, 'guide', guide.id)}
                  className={`bg-white border-2 rounded-3xl p-5 shadow-2xs hover:shadow-md transition-all flex flex-col justify-between relative group cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/10 ring-2 ring-emerald-200'
                      : 'border-slate-200 hover:border-slate-300'
                  }`}
                >
                  <div>
                    {/* Top Badges & Actions */}
                    <div className="flex items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2.5 py-1 bg-slate-100 text-slate-700 font-black text-[10px] uppercase tracking-wider rounded-xl flex items-center gap-1">
                          {guide.decompositionMode === 'unified' ? (
                            <>
                              <Layers className="w-3 h-3 text-emerald-600" />
                              Unified
                            </>
                          ) : (
                            <>
                              <FileText className="w-3 h-3 text-sky-600" />
                              Per-Material
                            </>
                          )}
                        </span>

                        {guide.studyDepth && (
                          <span className="px-2.5 py-1 bg-amber-100 text-amber-900 font-black text-[10px] uppercase tracking-wider rounded-xl flex items-center gap-1">
                            {guide.studyDepth === 'quick' && '⚡ Quick (5)'}
                            {guide.studyDepth === 'medium' && '📘 Medium (15-20)'}
                            {guide.studyDepth === 'deep' && '🔬 Deep (25-50)'}
                          </span>
                        )}

                        {folderObj && (
                          <span
                            className="px-2.5 py-1 rounded-xl font-bold text-[10px] uppercase tracking-wider text-slate-700 flex items-center gap-1"
                            style={{ backgroundColor: `${folderObj.color}25` }}
                          >
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: folderObj.color }}
                            />
                            {folderObj.name}
                          </span>
                        )}
                      </div>

                      {/* Right click prompt hint icon */}
                      <button
                        onClick={(e) => handleContextMenu(e, 'guide', guide.id)}
                        className="p-1.5 text-slate-300 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Title or Inline Rename Field */}
                    {renamingGuideId === guide.id ? (
                      <div className="flex items-center gap-2 mb-2" onClick={(e) => e.stopPropagation()}>
                        <input
                          type="text"
                          value={renameGuideInput}
                          onChange={(e) => setRenameGuideInput(e.target.value)}
                          className="flex-1 px-3 py-1.5 border-2 border-emerald-500 rounded-xl font-bold text-sm"
                          autoFocus
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleRenameGuideSubmit(guide.id);
                            if (e.key === 'Escape') setRenamingGuideId(null);
                          }}
                        />
                        <button
                          onClick={() => handleRenameGuideSubmit(guide.id)}
                          className="p-2 bg-emerald-500 text-white rounded-xl font-bold"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                      </div>
                    ) : (
                      <h3 className="text-lg font-black text-slate-800 mb-1 leading-snug group-hover:text-emerald-600 transition-colors">
                        {guide.title}
                      </h3>
                    )}

                    <p className="text-xs text-slate-500 font-medium line-clamp-2 mb-3">
                      {guide.description}
                    </p>

                    {/* Source File Tags */}
                    {guide.sourceFiles && guide.sourceFiles.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 mb-4">
                        {guide.sourceFiles.map((sf) => (
                          <span
                            key={sf.id}
                            className="px-2 py-0.5 bg-slate-50 border border-slate-200 rounded-lg text-[10px] font-bold text-slate-600 truncate max-w-[140px]"
                          >
                            📄 {sf.name}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Progress Footer & Open Path Button */}
                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                    <div>
                      <div className="text-[10px] font-black uppercase text-slate-400">Progress</div>
                      <div className="text-xs font-extrabold text-emerald-600">
                        {guide.completedLessons}/{guide.totalLessons} Lessons ({percent}%)
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {(guide.isGroupStudy || (guide.members && guide.members.length > 1) || (guide.ownerUid && guide.ownerUid !== currentUser.id)) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setJoinedMembersModal({
                              itemTitle: guide.title,
                              itemType: 'guide',
                              members: guide.members || [],
                              ownerUid: guide.ownerUid || currentUser.id,
                              ownerName: guide.ownerName || currentUser.name,
                              ownerUserId: guide.ownerUserId || currentUser.userId,
                            });
                          }}
                          className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 font-black text-xs rounded-xl transition-colors cursor-pointer flex items-center gap-1 border border-sky-200"
                          title="View Joined Group Members"
                        >
                          <Users className="w-3.5 h-3.5 text-sky-600" />
                          <span>{guide.members?.length || 1} joined</span>
                        </button>
                      )}

                      {onShareItem && isOwner(guide) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onShareItem('guide', guide);
                          }}
                          className="p-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-black rounded-xl transition-colors cursor-pointer"
                          title="Share / Invite Friends to Group Study"
                        >
                          <Share2 className="w-4 h-4 text-sky-600" />
                        </button>
                      )}

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onOpenGuidePath(guide.id);
                        }}
                        className="px-3.5 py-2 bg-sky-500 hover:bg-sky-400 text-white font-black text-xs uppercase tracking-wider rounded-xl border-b-2 border-sky-700 active:border-b-0 active:translate-y-0.5 transition-all cursor-pointer flex items-center gap-1 shadow-2xs"
                      >
                        <span>Study Path</span>
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CUSTOM RIGHT CLICK CONTEXT MENU */}
      {contextMenu && (
        <div
          style={{ top: contextMenu.y, left: contextMenu.x }}
          className="fixed z-50 w-56 bg-white border-2 border-slate-200 rounded-2xl shadow-2xl p-1.5 animate-in fade-in zoom-in-95 duration-100 text-xs font-extrabold text-slate-700 space-y-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.type === 'canvas' && (
            <>
              <button
                onClick={() => {
                  setContextMenu(null);
                  onCreateGuideClick();
                }}
                className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <Plus className="w-4 h-4 text-emerald-600" />
                  <span>Create Study Path</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Ctrl+N</span>
              </button>

              <button
                onClick={() => {
                  setContextMenu(null);
                  setFolderModalData({ name: '', color: '#58cc02' });
                  setShowFolderModal(true);
                }}
                className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <FolderPlus className="w-4 h-4 text-amber-500" />
                  <span>New Folder</span>
                </div>
                <span className="text-[10px] font-mono text-slate-400">Ctrl+Shift+N</span>
              </button>

              <div className="my-1 border-t border-slate-100" />

              <button
                onClick={() => {
                  setContextMenu(null);
                  setSearchQuery('');
                  onSelectFolder(undefined);
                }}
                className="w-full text-left px-3 py-2 hover:bg-slate-100 rounded-xl flex items-center gap-2 text-slate-600 transition-colors cursor-pointer"
              >
                <FolderIcon className="w-4 h-4 text-slate-400" />
                <span>Go to Root Explorer</span>
              </button>
            </>
          )}

          {contextMenu.type === 'folder' && contextMenu.targetId && (() => {
            const f = folders.find((fol) => fol.id === contextMenu.targetId);
            const folderIsOwner = f ? isOwner(f) : true;
            return (
              <>
                <button
                  onClick={() => {
                    const targetId = contextMenu.targetId;
                    setContextMenu(null);
                    if (targetId) onSelectFolder(targetId);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <FolderOpen className="w-4 h-4 text-emerald-600" />
                  <span>Open Folder</span>
                </button>

                {onShareItem && folderIsOwner && f && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      onShareItem('folder', f);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-sky-50 hover:text-sky-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-sky-600" />
                    <span>Share / Invite Friends</span>
                  </button>
                )}

                {f && (f.isGroupStudy || (f.members && f.members.length > 1) || (f.ownerUid && f.ownerUid !== currentUser.id)) && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      setJoinedMembersModal({
                        itemTitle: f.name,
                        itemType: 'folder',
                        members: f.members || [],
                        ownerUid: f.ownerUid || currentUser.id,
                        ownerName: f.ownerName || currentUser.name,
                        ownerUserId: f.ownerUserId || currentUser.userId,
                      });
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-sky-50 hover:text-sky-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-sky-600" />
                    <span>View Joined Members ({f.members?.length || 1})</span>
                  </button>
                )}

                {folderIsOwner && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (f) {
                        setFolderModalData({ id: f.id, name: f.name, color: f.color });
                        setShowFolderModal(true);
                      }
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-100 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-slate-500" />
                      <span>Rename & Edit Color</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">F2</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100" />

                {folderIsOwner ? (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (f) {
                        setDeletingItem({ id: f.id, type: 'folder', name: f.name });
                      }
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 hover:text-rose-600 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Trash2 className="w-4 h-4 text-rose-500" />
                      <span>Delete Folder</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">Del</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (f) {
                        setExitingItem({ id: f.id, type: 'folder', name: f.name, ownerUid: f.ownerUid });
                      }
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-600 hover:text-rose-700 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-rose-500" />
                      <span>Exit Group Folder</span>
                    </div>
                  </button>
                )}
              </>
            );
          })()}

          {contextMenu.type === 'guide' && contextMenu.targetId && (() => {
            const g = guides.find((gui) => gui.id === contextMenu.targetId);
            const guideIsOwner = g ? isOwner(g) : true;
            return (
              <>
                <button
                  onClick={() => {
                    const guideId = contextMenu.targetId;
                    setContextMenu(null);
                    if (guideId) onOpenGuidePath(guideId);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-emerald-50 hover:text-emerald-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <BookOpen className="w-4 h-4 text-emerald-600" />
                  <span>Open Study Path</span>
                </button>

                {onShareItem && guideIsOwner && g && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      onShareItem('guide', g);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-sky-50 hover:text-sky-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Share2 className="w-4 h-4 text-sky-600" />
                    <span>Share / Invite Friends</span>
                  </button>
                )}

                {g && (g.isGroupStudy || (g.members && g.members.length > 1) || (g.ownerUid && g.ownerUid !== currentUser.id)) && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      setJoinedMembersModal({
                        itemTitle: g.title,
                        itemType: 'guide',
                        members: g.members || [],
                        ownerUid: g.ownerUid || currentUser.id,
                        ownerName: g.ownerName || currentUser.name,
                        ownerUserId: g.ownerUserId || currentUser.userId,
                      });
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-sky-50 hover:text-sky-700 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <Users className="w-4 h-4 text-sky-600" />
                    <span>View Joined Members ({g.members?.length || 1})</span>
                  </button>
                )}

                {guideIsOwner && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (g) {
                        setRenamingGuideId(g.id);
                        setRenameGuideInput(g.title);
                      }
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-100 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Edit3 className="w-4 h-4 text-slate-500" />
                      <span>Rename Guide</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">F2</span>
                  </button>
                )}

                <button
                  onClick={() => {
                    const targetId = contextMenu.targetId;
                    setContextMenu(null);
                    if (targetId) onDuplicateGuide(targetId);
                  }}
                  className="w-full text-left px-3 py-2 hover:bg-slate-100 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                >
                  <Copy className="w-4 h-4 text-slate-500" />
                  <span>Duplicate Guide</span>
                </button>

                {guideIsOwner && (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (g) setMovingGuide(g);
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-slate-100 rounded-xl flex items-center gap-2 transition-colors cursor-pointer"
                  >
                    <FolderPlus className="w-4 h-4 text-amber-500" />
                    <span>Move to Folder...</span>
                  </button>
                )}

                <div className="my-1 border-t border-slate-100" />

                {guideIsOwner ? (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (g) setDeletingItem({ id: g.id, type: 'guide', name: g.title });
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 hover:text-rose-600 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <Trash2 className="w-4 h-4 text-rose-500" />
                      <span>Delete Guide</span>
                    </div>
                    <span className="text-[10px] font-mono text-slate-400">Del</span>
                  </button>
                ) : (
                  <button
                    onClick={() => {
                      setContextMenu(null);
                      if (g) setExitingItem({ id: g.id, type: 'guide', name: g.title, ownerUid: g.ownerUid });
                    }}
                    className="w-full text-left px-3 py-2 hover:bg-rose-50 text-rose-600 hover:text-rose-700 rounded-xl flex items-center justify-between transition-colors cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <LogOut className="w-4 h-4 text-rose-500" />
                      <span>Exit Group Study Path</span>
                    </div>
                  </button>
                )}
              </>
            );
          })()}
        </div>
      )}

      {/* CREATE / EDIT FOLDER MODAL */}
      {showFolderModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200">
            <h3 className="text-xl font-black text-slate-800 mb-4">
              {folderModalData.id ? 'Rename Folder' : 'Create New Folder'}
            </h3>
            <form onSubmit={handleFolderFormSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Folder Name
                </label>
                <input
                  type="text"
                  value={folderModalData.name}
                  onChange={(e) => setFolderModalData({ ...folderModalData, name: e.target.value })}
                  placeholder="e.g. Science, Mathematics, History"
                  className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-2xl font-bold text-slate-800 focus:outline-none focus:border-emerald-500 text-sm"
                  autoFocus
                />
              </div>

              <div>
                <label className="block text-xs font-black uppercase text-slate-500 mb-1">
                  Folder Theme Color
                </label>
                <div className="flex gap-2">
                  {['#58cc02', '#1cb0f6', '#ce82ff', '#ff9600', '#ff4b4b', '#3b82f6', '#ec4899'].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setFolderModalData({ ...folderModalData, color: c })}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                        folderModalData.color === c ? 'border-slate-900 scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowFolderModal(false)}
                  className="flex-1 py-2.5 bg-slate-100 font-extrabold text-slate-600 rounded-2xl text-xs cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-2xl text-xs cursor-pointer"
                >
                  Save Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MOVE GUIDE TO FOLDER MODAL */}
      {movingGuide && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 border-4 border-slate-200 shadow-2xl relative space-y-4">
            <h3 className="text-xl font-black text-slate-800">Move Study Guide</h3>
            <p className="text-xs font-bold text-slate-500">
              Select destination folder for <span className="text-slate-800 font-black">"{movingGuide.title}"</span>:
            </p>

            <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
              <button
                onClick={() => {
                  onMoveGuideFolder(movingGuide.id, undefined);
                  setMovingGuide(null);
                }}
                className={`w-full p-3 border-2 rounded-2xl font-bold text-xs flex items-center justify-between text-left cursor-pointer transition-colors ${
                  !movingGuide.folderId
                    ? 'border-emerald-500 bg-emerald-50/50 text-emerald-900'
                    : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                }`}
              >
                <span>📁 Root Directory (No Folder)</span>
                {!movingGuide.folderId && <Check className="w-4 h-4 text-emerald-600" />}
              </button>

              {folders.map((f) => (
                <button
                  key={f.id}
                  onClick={() => {
                    onMoveGuideFolder(movingGuide.id, f.id);
                    setMovingGuide(null);
                  }}
                  className={`w-full p-3 border-2 rounded-2xl font-bold text-xs flex items-center justify-between text-left cursor-pointer transition-colors ${
                    movingGuide.folderId === f.id
                      ? 'border-emerald-500 bg-emerald-50/50 text-emerald-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <span className="w-3 h-3 rounded-full" style={{ backgroundColor: f.color }} />
                    <span>{f.name}</span>
                  </div>
                  {movingGuide.folderId === f.id && <Check className="w-4 h-4 text-emerald-600" />}
                </button>
              ))}
            </div>

            <button
              onClick={() => setMovingGuide(null)}
              className="w-full py-2.5 bg-slate-100 font-extrabold text-slate-600 rounded-2xl text-xs cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* DELETE CONFIRMATION MODAL */}
      {deletingItem && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl max-w-sm w-full p-6 border-4 border-slate-200 shadow-2xl relative text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center text-2xl mx-auto font-black">
              ⚠️
            </div>
            <h3 className="text-xl font-black text-slate-800">
              Delete {deletingItem.type === 'folder' ? 'Folder' : 'Study Guide'}?
            </h3>
            <p className="text-xs text-slate-500 font-medium">
              Are you sure you want to delete <span className="font-extrabold text-slate-800">"{deletingItem.name}"</span>?
              {deletingItem.type === 'folder'
                ? ' Study paths inside this folder will not be lost (they will move to Root).'
                : ' All lessons and progress for this guide will be permanently removed.'}
            </p>
            <div className="flex gap-2 pt-2">
              <button
                onClick={() => setDeletingItem(null)}
                className="flex-1 py-2.5 bg-slate-100 font-extrabold text-slate-600 rounded-2xl text-xs cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={handleDeleteConfirm}
                className="flex-1 py-2.5 bg-rose-500 hover:bg-rose-400 text-white font-black rounded-2xl border-b-2 border-rose-700 text-xs cursor-pointer"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* JOINED MEMBERS MODAL */}
      {joinedMembersModal && (
        <JoinedMembersModal
          itemTitle={joinedMembersModal.itemTitle}
          itemType={joinedMembersModal.itemType}
          members={joinedMembersModal.members}
          ownerUid={joinedMembersModal.ownerUid}
          ownerName={joinedMembersModal.ownerName}
          ownerUserId={joinedMembersModal.ownerUserId}
          currentUser={currentUser}
          onClose={() => setJoinedMembersModal(null)}
        />
      )}

      {/* EXIT GROUP MODAL */}
      {exitingItem && (
        <ExitGroupModal
          itemTitle={exitingItem.name}
          itemType={exitingItem.type}
          onConfirmExit={() => {
            if (onExitGroup) {
              onExitGroup(exitingItem.type, exitingItem.id);
            }
            setExitingItem(null);
            setSelectedItem(null);
          }}
          onClose={() => setExitingItem(null)}
        />
      )}
    </div>
  );
};
