import React, { useState, useEffect } from 'react';
import { StudyGuide, Folder, UserProfile } from '../types';
import { sendGroupStudyInvitation, fetchAllLearners } from '../lib/firebase';
import {
  Share2,
  Users,
  Link,
  Copy,
  Check,
  Search,
  UserPlus,
  Mail,
  Sparkles,
  X,
  ShieldCheck,
  Send,
  AlertCircle,
  Folder as FolderIcon,
  BookOpen
} from 'lucide-react';

interface ShareModalProps {
  itemType: 'folder' | 'guide';
  item: Folder | StudyGuide;
  containedGuides?: StudyGuide[];
  currentUser: UserProfile;
  onClose: () => void;
}

export const ShareModal: React.FC<ShareModalProps> = ({
  itemType,
  item,
  containedGuides = [],
  currentUser,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<'invite' | 'link'>('invite');
  const [searchQuery, setSearchQuery] = useState('');
  const [allLearners, setAllLearners] = useState<UserProfile[]>([]);
  const [loadingLearners, setLoadingLearners] = useState(true);
  
  // Tracking invitation status per user
  const [invitedUserIds, setInvitedUserIds] = useState<Record<string, boolean>>({});
  const [sendingUserIds, setSendingUserIds] = useState<Record<string, boolean>>({});
  const [copiedLink, setCopiedLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const title = itemType === 'folder' ? (item as Folder).name : (item as StudyGuide).title;
  const color = itemType === 'folder' ? (item as Folder).color : '#3b82f6';

  // Construct invite link
  const shareableUrl = `${window.location.origin}${window.location.pathname}?shareType=${itemType}&shareId=${item.id}&ownerUid=${currentUser.id}&ownerName=${encodeURIComponent(currentUser.name)}&title=${encodeURIComponent(title)}`;

  useEffect(() => {
    let isMounted = true;
    const loadLearners = async () => {
      setLoadingLearners(true);
      const learners = await fetchAllLearners();
      if (isMounted) {
        // Filter out current user
        setAllLearners(learners.filter((l) => l.id !== currentUser.id));
        setLoadingLearners(false);
      }
    };
    loadLearners();
    return () => {
      isMounted = false;
    };
  }, [currentUser.id]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 4000);
  };

  const handleCopyLink = () => {
    navigator.clipboard.writeText(shareableUrl);
    setCopiedLink(true);
    showToast('Share link copied to clipboard! Anyone with the link can request access.');
    setTimeout(() => setCopiedLink(false), 2500);
  };

  const handleSendInvite = async (friend: UserProfile) => {
    setSendingUserIds((prev) => ({ ...prev, [friend.id]: true }));
    try {
      await sendGroupStudyInvitation(currentUser, friend, itemType, item, containedGuides);
      setInvitedUserIds((prev) => ({ ...prev, [friend.id]: true }));
      showToast(`In-app invitation & email alert sent to ${friend.name} (${friend.email})!`);
    } catch (err) {
      console.error('Failed to send invitation:', err);
      showToast('Error sending invitation. Please try again.');
    } finally {
      setSendingUserIds((prev) => ({ ...prev, [friend.id]: false }));
    }
  };

  // Filter friends / learners based on search
  const q = searchQuery.toLowerCase().trim();
  const filteredLearners = allLearners.filter((l) => {
    const isFollowed = currentUser.followingIds?.includes(l.id) || currentUser.followingIds?.includes(l.userId || '');
    if (!q) return isFollowed || true; // Show followed first if no query
    return (
      l.name.toLowerCase().includes(q) ||
      (l.userId && l.userId.toLowerCase().includes(q)) ||
      l.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white font-black shadow-md shrink-0"
            style={{ backgroundColor: color }}
          >
            {itemType === 'folder' ? (
              <FolderIcon className="w-6 h-6 fill-current" />
            ) : (
              <BookOpen className="w-6 h-6" />
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-emerald-600 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-lg">
                Group Study Share
              </span>
            </div>
            <h2 className="text-xl font-black text-slate-800 line-clamp-1">{title}</h2>
            <p className="text-xs text-slate-500 font-medium">
              Invite friends to study together or send shareable invite links
            </p>
          </div>
        </div>

        {/* Alert / Toast Notification */}
        {toastMessage && (
          <div className="mb-4 bg-emerald-500 text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-md animate-in fade-in duration-200">
            <Mail className="w-4 h-4 shrink-0" />
            <span className="flex-1">{toastMessage}</span>
          </div>
        )}

        {/* Navigation Tabs */}
        <div className="flex bg-slate-100 p-1 rounded-2xl border border-slate-200 mb-4">
          <button
            onClick={() => setActiveTab('invite')}
            className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'invite'
                ? 'bg-white text-emerald-700 shadow-2xs font-black'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Invite Friends</span>
          </button>

          <button
            onClick={() => setActiveTab('link')}
            className={`flex-1 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer flex items-center justify-center gap-2 ${
              activeTab === 'link'
                ? 'bg-white text-sky-700 shadow-2xs font-black'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            <Link className="w-4 h-4" />
            <span>Invite Link & Access</span>
          </button>
        </div>

        {/* TAB 1: INVITE FRIENDS */}
        {activeTab === 'invite' && (
          <div className="flex-1 overflow-hidden flex flex-col space-y-3 min-h-[300px]">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search friends by name, @userId or email..."
                className="w-full pl-10 pr-4 py-2 border-2 border-slate-200 rounded-2xl text-xs font-bold text-slate-800 focus:outline-none focus:border-emerald-500 bg-slate-50/50"
              />
            </div>

            <div className="text-[11px] font-black text-slate-400 uppercase tracking-wider px-1">
              {q ? 'Search Results' : 'Friends & Learners'} ({filteredLearners.length})
            </div>

            {/* Friends List */}
            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {loadingLearners ? (
                <div className="py-12 text-center text-xs font-bold text-slate-400">
                  Loading friends list...
                </div>
              ) : filteredLearners.length === 0 ? (
                <div className="py-12 text-center bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-6">
                  <Users className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                  <p className="text-xs font-bold text-slate-600">No learners found</p>
                  <p className="text-[11px] text-slate-400 font-medium">
                    Try searching by user handle (e.g. @alex_99$) or invite using link!
                  </p>
                </div>
              ) : (
                filteredLearners.map((friend) => {
                  const isInvited = invitedUserIds[friend.id];
                  const isSending = sendingUserIds[friend.id];
                  const isFollowed = currentUser.followingIds?.includes(friend.id) || currentUser.followingIds?.includes(friend.userId || '');

                  return (
                    <div
                      key={friend.id}
                      className="p-3 bg-white border-2 border-slate-200 rounded-2xl flex items-center justify-between gap-3 hover:border-slate-300 transition-all"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={friend.avatarUrl || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80'}
                          alt={friend.name}
                          className="w-10 h-10 rounded-full border-2 border-slate-200 object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="font-black text-xs text-slate-800 truncate">
                              {friend.name}
                            </span>
                            {isFollowed && (
                              <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 text-[9px] font-extrabold rounded-md shrink-0">
                                Friend
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            {friend.userId ? `@${friend.userId}` : friend.email}
                          </div>
                        </div>
                      </div>

                      {isInvited ? (
                        <span className="px-3 py-1.5 bg-emerald-100 text-emerald-800 rounded-xl font-extrabold text-xs flex items-center gap-1 shrink-0">
                          <Check className="w-3.5 h-3.5" />
                          Invited
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSendInvite(friend)}
                          disabled={isSending}
                          className="px-3.5 py-1.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs rounded-xl border-b-2 border-emerald-700 active:border-b-0 transition-all cursor-pointer flex items-center gap-1.5 shrink-0 disabled:opacity-50"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>{isSending ? 'Sending...' : 'Invite Alert'}</span>
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* TAB 2: SHAREABLE LINK */}
        {activeTab === 'link' && (
          <div className="space-y-4 py-2">
            <div className="bg-sky-50 border-2 border-sky-200 p-4 rounded-2xl space-y-2">
              <div className="flex items-center gap-2 text-sky-900 font-black text-xs uppercase tracking-wider">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                Invite Link Access Workflow
              </div>
              <p className="text-xs text-sky-800 font-medium leading-relaxed">
                Copy and send this link to anyone. When users open the link, an <strong>Access Request Alert</strong> will automatically be sent to you in your Notification Center so you can approve or decline them!
              </p>
            </div>

            <div>
              <label className="block text-xs font-black uppercase text-slate-500 mb-1.5">
                Shareable Group Study Link
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  readOnly
                  value={shareableUrl}
                  className="flex-1 px-3 py-2.5 bg-slate-100 border-2 border-slate-300 rounded-2xl text-xs font-mono font-bold text-slate-700 truncate focus:outline-none"
                />
                <button
                  onClick={handleCopyLink}
                  className={`px-4 py-2.5 rounded-2xl font-black text-xs text-white transition-all cursor-pointer flex items-center gap-1.5 shrink-0 border-b-2 active:border-b-0 ${
                    copiedLink
                      ? 'bg-emerald-500 border-emerald-700'
                      : 'bg-sky-500 hover:bg-sky-400 border-sky-700'
                  }`}
                >
                  {copiedLink ? (
                    <>
                      <Check className="w-4 h-4" />
                      <span>Copied!</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-4 h-4" />
                      <span>Copy Link</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            <div className="bg-slate-50 border-2 border-slate-200 p-4 rounded-2xl space-y-2 text-slate-600 text-xs">
              <div className="font-black text-slate-800 flex items-center gap-1">
                <Sparkles className="w-4 h-4 text-amber-500" />
                Group Study Permissions
              </div>
              <ul className="list-disc list-inside space-y-1 font-medium text-[11px] text-slate-500">
                <li>Collaborators get full access to study materials & teaching cards.</li>
                <li>In-app alert and simulated email alerts notify members upon access grant.</li>
                <li>You can manage or remove collaborators anytime.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
