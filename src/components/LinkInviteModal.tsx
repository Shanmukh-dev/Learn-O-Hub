import React, { useState } from 'react';
import { UserProfile } from '../types';
import { sendAccessRequest } from '../lib/firebase';
import {
  Users,
  X,
  Send,
  CheckCircle2,
  ShieldCheck,
  Folder as FolderIcon,
  BookOpen,
  Sparkles
} from 'lucide-react';

interface LinkInviteParams {
  itemType: 'folder' | 'guide';
  itemId: string;
  ownerUid: string;
  ownerName?: string;
  title?: string;
}

interface LinkInviteModalProps {
  params: LinkInviteParams;
  currentUser: UserProfile;
  hasExistingAccess?: boolean;
  onOpenItem: (itemType: 'folder' | 'guide', itemId: string) => void;
  onClose: () => void;
}

export const LinkInviteModal: React.FC<LinkInviteModalProps> = ({
  params,
  currentUser,
  hasExistingAccess,
  onOpenItem,
  onClose,
}) => {
  const [sending, setSending] = useState(false);
  const [requested, setRequested] = useState(false);

  const title = params.title || (params.itemType === 'folder' ? 'Shared Folder' : 'Shared Study Path');
  const ownerName = params.ownerName || 'Study Member';

  const handleSendRequest = async () => {
    setSending(true);
    try {
      await sendAccessRequest(
        currentUser,
        params.ownerUid,
        ownerName,
        '',
        params.itemType,
        params.itemId,
        title
      );
      setRequested(true);
    } catch (err) {
      console.error('Error sending access request:', err);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200 text-center space-y-4">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Icon Header */}
        <div className="w-16 h-16 rounded-3xl bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center shadow-md">
          {params.itemType === 'folder' ? (
            <FolderIcon className="w-8 h-8 fill-emerald-600 text-emerald-600" />
          ) : (
            <BookOpen className="w-8 h-8" />
          )}
        </div>

        <div>
          <span className="px-3 py-1 bg-emerald-50 border border-emerald-200 text-emerald-800 text-[10px] font-black uppercase tracking-wider rounded-xl inline-block mb-2">
            Group Study Invitation Link
          </span>
          <h2 className="text-2xl font-black text-slate-800 tracking-tight">{title}</h2>
          <p className="text-xs font-semibold text-slate-500 mt-1">
            Created by <span className="text-slate-800 font-extrabold">{ownerName}</span>
          </p>
        </div>

        {hasExistingAccess ? (
          <div className="bg-emerald-50 border-2 border-emerald-200 p-4 rounded-2xl space-y-3">
            <p className="text-xs font-bold text-emerald-900">
              You already have access to this group study item!
            </p>
            <button
              onClick={() => {
                onOpenItem(params.itemType, params.itemId);
                onClose();
              }}
              className="w-full py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-xs rounded-xl border-b-2 border-emerald-700 active:border-b-0 cursor-pointer"
            >
              Open Study Material Now
            </button>
          </div>
        ) : requested ? (
          <div className="bg-emerald-50 border-2 border-emerald-300 p-5 rounded-2xl space-y-3 text-emerald-900">
            <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto animate-bounce" />
            <h3 className="text-base font-black">Access Request Sent!</h3>
            <p className="text-xs font-medium text-emerald-800 leading-relaxed">
              An alert notification was sent to <strong>{ownerName}</strong>. As soon as they allow your request, this item will automatically appear in your library!
            </p>
            <button
              onClick={onClose}
              className="w-full py-2 bg-emerald-600 text-white font-black text-xs rounded-xl cursor-pointer"
            >
              Got it
            </button>
          </div>
        ) : (
          <div className="space-y-4 pt-2">
            <div className="bg-slate-50 border-2 border-slate-200 p-4 rounded-2xl text-xs text-slate-600 space-y-1.5 text-left font-medium">
              <div className="font-black text-slate-800 flex items-center gap-1">
                <ShieldCheck className="w-4 h-4 text-sky-600" />
                How Group Study Access Works:
              </div>
              <p className="text-[11px] text-slate-500">
                Clicking request sends an alert notification directly to {ownerName}'s Notification Center. Upon approval, you will gain full access to study materials, teaching cards, and quizzes.
              </p>
            </div>

            <button
              onClick={handleSendRequest}
              disabled={sending}
              className="w-full py-3 bg-emerald-500 hover:bg-emerald-400 text-white font-black text-sm uppercase tracking-wider rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all cursor-pointer flex items-center justify-center gap-2 shadow-lg disabled:opacity-50"
            >
              <Send className="w-4 h-4" />
              <span>{sending ? 'Sending Alert...' : 'Request Access to Group Study'}</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
