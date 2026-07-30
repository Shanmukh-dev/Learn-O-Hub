import React, { useState } from 'react';
import { AppNotification, UserProfile, StudyGuide, Folder } from '../types';
import { respondToInvitation, respondToAccessRequest } from '../lib/firebase';
import {
  Bell,
  X,
  Check,
  UserCheck,
  UserX,
  Mail,
  Folder as FolderIcon,
  BookOpen,
  Users,
  Clock,
  Sparkles,
  ShieldCheck,
  CheckCircle2,
  XCircle
} from 'lucide-react';

interface NotificationsModalProps {
  notifications: AppNotification[];
  currentUser: UserProfile;
  userGuides: StudyGuide[];
  userFolders: Folder[];
  onClose: () => void;
  onAccessGranted?: (itemType: 'folder' | 'guide', item: any, containedGuides?: StudyGuide[]) => void;
}

export const NotificationsModal: React.FC<NotificationsModalProps> = ({
  notifications,
  currentUser,
  userGuides,
  userFolders,
  onClose,
  onAccessGranted,
}) => {
  const [processingNotifIds, setProcessingNotifIds] = useState<Record<string, boolean>>({});
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => setToastMessage(null), 3500);
  };

  const handleRespondInvitation = async (notif: AppNotification, accept: boolean) => {
    setProcessingNotifIds((prev) => ({ ...prev, [notif.id]: true }));
    try {
      await respondToInvitation(notif, accept, currentUser, onAccessGranted);
      showToast(
        accept
          ? `Accepted! "${notif.itemTitle}" has been added to your Group Study library.`
          : `Declined invitation to "${notif.itemTitle}".`
      );
    } catch (err) {
      console.error('Error responding to invitation:', err);
      showToast('Error processing request. Please try again.');
    } finally {
      setProcessingNotifIds((prev) => ({ ...prev, [notif.id]: false }));
    }
  };

  const handleRespondAccessRequest = async (notif: AppNotification, allow: boolean) => {
    setProcessingNotifIds((prev) => ({ ...prev, [notif.id]: true }));
    try {
      // Find the guide or folder snapshot from owner's current items
      let itemSnapshot: any = null;
      let containedGuides: StudyGuide[] = [];

      if (notif.itemType === 'folder') {
        const folder = userFolders.find((f) => f.id === notif.itemId);
        if (folder) {
          itemSnapshot = folder;
          containedGuides = userGuides.filter((g) => g.folderId === folder.id);
        }
      } else {
        const guide = userGuides.find((g) => g.id === notif.itemId);
        if (guide) itemSnapshot = guide;
      }

      await respondToAccessRequest(notif, allow, currentUser, itemSnapshot, containedGuides);
      showToast(
        allow
          ? `Allowed! ${notif.senderName} was granted group study access to "${notif.itemTitle}".`
          : `Access request from ${notif.senderName} was declined.`
      );
    } catch (err) {
      console.error('Error responding to access request:', err);
      showToast('Error processing request.');
    } finally {
      setProcessingNotifIds((prev) => ({ ...prev, [notif.id]: false }));
    }
  };

  const pendingNotifs = notifications.filter((n) => n.status === 'pending');
  const pastNotifs = notifications.filter((n) => n.status !== 'pending');

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-lg w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center font-black">
              <Bell className="w-5 h-5 fill-amber-500" />
            </div>
            <div>
              <h2 className="text-xl font-black text-slate-800">Alerts & Notifications</h2>
              <p className="text-xs text-slate-500 font-medium">
                Group study invitations, email alerts & access approvals
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toast Notification Alert */}
        {toastMessage && (
          <div className="mt-3 bg-emerald-500 text-white px-4 py-2.5 rounded-2xl text-xs font-bold flex items-center gap-2 shadow-md animate-in fade-in duration-200">
            <Sparkles className="w-4 h-4 shrink-0" />
            <span className="flex-1">{toastMessage}</span>
          </div>
        )}

        {/* List Content */}
        <div className="flex-1 overflow-y-auto space-y-4 pt-4 pr-1">
          {notifications.length === 0 ? (
            <div className="py-16 text-center space-y-3 bg-slate-50 border-2 border-dashed border-slate-200 rounded-3xl p-6">
              <Bell className="w-10 h-10 text-slate-300 mx-auto" />
              <h3 className="text-base font-black text-slate-700">No Notifications Yet</h3>
              <p className="text-xs text-slate-400 font-medium max-w-xs mx-auto">
                When friends invite you to group study paths or request access to your folders, alerts will appear here!
              </p>
            </div>
          ) : (
            <>
              {/* PENDING NOTIFICATIONS */}
              {pendingNotifs.length > 0 && (
                <div className="space-y-3">
                  <div className="text-[11px] font-black uppercase text-amber-600 tracking-wider flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5" />
                    Pending Action Required ({pendingNotifs.length})
                  </div>

                  {pendingNotifs.map((notif) => {
                    const isProcessing = processingNotifIds[notif.id];

                    return (
                      <div
                        key={notif.id}
                        className="p-4 bg-amber-50/50 border-2 border-amber-200 rounded-2xl space-y-3 shadow-2xs"
                      >
                        {/* Notification Header */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-start gap-3 min-w-0">
                            <div className="w-10 h-10 rounded-2xl bg-amber-500 text-white flex items-center justify-center font-black shrink-0 shadow-xs">
                              {notif.type === 'invitation' ? (
                                <Users className="w-5 h-5" />
                              ) : (
                                <ShieldCheck className="w-5 h-5" />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="font-black text-xs text-slate-800">
                                  {notif.senderName}
                                </span>
                                {notif.senderUserId && (
                                  <span className="text-[10px] font-mono font-bold text-slate-500">
                                    @{notif.senderUserId}
                                  </span>
                                )}
                              </div>
                              <p className="text-xs text-slate-600 font-medium mt-0.5">
                                {notif.type === 'invitation' ? (
                                  <>
                                    Invited you to group study on{' '}
                                    <span className="font-black text-slate-800">"{notif.itemTitle}"</span>
                                  </>
                                ) : (
                                  <>
                                    Requested access to group study path{' '}
                                    <span className="font-black text-slate-800">"{notif.itemTitle}"</span>
                                  </>
                                )}
                              </p>
                              <div className="flex items-center gap-2 mt-1.5">
                                <span className="px-2 py-0.5 bg-white border border-slate-200 rounded-md text-[10px] font-black uppercase text-slate-600 flex items-center gap-1">
                                  {notif.itemType === 'folder' ? (
                                    <>
                                      <FolderIcon className="w-3 h-3 text-amber-500" />
                                      Folder
                                    </>
                                  ) : (
                                    <>
                                      <BookOpen className="w-3 h-3 text-sky-500" />
                                      Study Path
                                    </>
                                  )}
                                </span>
                                <span className="text-[10px] font-bold text-slate-400">
                                  {new Date(notif.createdAt).toLocaleTimeString([], {
                                    hour: '2-digit',
                                    minute: '2-digit',
                                  })}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>

                        {/* Action Buttons */}
                        <div className="flex gap-2 pt-1">
                          {notif.type === 'invitation' ? (
                            <>
                              <button
                                onClick={() => handleRespondInvitation(notif, false)}
                                disabled={isProcessing}
                                className="flex-1 py-2 bg-white hover:bg-slate-100 border-2 border-slate-200 font-extrabold text-slate-600 rounded-xl text-xs cursor-pointer transition-colors"
                              >
                                Decline
                              </button>
                              <button
                                onClick={() => handleRespondInvitation(notif, true)}
                                disabled={isProcessing}
                                className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-xl text-xs cursor-pointer border-b-2 border-emerald-700 active:border-b-0 transition-all flex items-center justify-center gap-1 shadow-2xs"
                              >
                                <Check className="w-4 h-4" />
                                Accept & Join
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                onClick={() => handleRespondAccessRequest(notif, false)}
                                disabled={isProcessing}
                                className="flex-1 py-2 bg-white hover:bg-slate-100 border-2 border-slate-200 font-extrabold text-slate-600 rounded-xl text-xs cursor-pointer transition-colors"
                              >
                                Decline Request
                              </button>
                              <button
                                onClick={() => handleRespondAccessRequest(notif, true)}
                                disabled={isProcessing}
                                className="flex-1 py-2 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-xl text-xs cursor-pointer border-b-2 border-emerald-700 active:border-b-0 transition-all flex items-center justify-center gap-1 shadow-2xs"
                              >
                                <UserCheck className="w-4 h-4" />
                                Allow Access
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* PAST NOTIFICATIONS */}
              {pastNotifs.length > 0 && (
                <div className="space-y-2 pt-2">
                  <div className="text-[11px] font-black uppercase text-slate-400 tracking-wider">
                    Recent Activity ({pastNotifs.length})
                  </div>

                  {pastNotifs.map((notif) => (
                    <div
                      key={notif.id}
                      className="p-3 bg-white border-2 border-slate-200 rounded-2xl flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="font-black text-slate-800 truncate">
                          {notif.type === 'invitation_accepted' && (
                            <span className="text-emerald-600">
                              🎉 {notif.senderName} accepted your invitation to "{notif.itemTitle}"
                            </span>
                          )}
                          {notif.type === 'access_granted' && (
                            <span className="text-emerald-600">
                              ✅ {notif.senderName} approved your access request to "{notif.itemTitle}"!
                            </span>
                          )}
                          {notif.type === 'access_declined' && (
                            <span className="text-rose-600">
                              ❌ Access request for "{notif.itemTitle}" was declined.
                            </span>
                          )}
                          {notif.type === 'material_deleted' && (
                            <span className="text-rose-600 font-bold">
                              🗑️ {notif.senderName} deleted the {notif.itemType === 'folder' ? 'folder' : 'study path'} "{notif.itemTitle}". It was removed from your group study library.
                            </span>
                          )}
                          {notif.type === 'invitation' && notif.status === 'accepted' && (
                            <span>Joined group study for "{notif.itemTitle}"</span>
                          )}
                        </div>
                        <div className="text-[10px] text-slate-400 font-medium">
                          {new Date(notif.createdAt).toLocaleDateString()}
                        </div>
                      </div>

                      <span className="px-2 py-1 bg-slate-100 text-slate-600 rounded-lg text-[10px] font-black uppercase shrink-0">
                        {notif.status}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
