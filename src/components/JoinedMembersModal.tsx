import React from 'react';
import { GroupMember, UserProfile } from '../types';
import { Users, X, Crown, Shield, Mail, Calendar, Sparkles } from 'lucide-react';

interface JoinedMembersModalProps {
  itemTitle: string;
  itemType: 'folder' | 'guide';
  members: GroupMember[];
  ownerUid?: string;
  ownerName?: string;
  ownerUserId?: string;
  currentUser: UserProfile;
  onClose: () => void;
}

export const JoinedMembersModal: React.FC<JoinedMembersModalProps> = ({
  itemTitle,
  itemType,
  members = [],
  ownerUid,
  ownerName,
  ownerUserId,
  currentUser,
  onClose,
}) => {
  const effectiveOwnerUid = ownerUid || currentUser.id;
  const isCurrentOwner = effectiveOwnerUid === currentUser.id;
  const effectiveOwnerName = isCurrentOwner ? currentUser.name : (ownerName || 'Group Owner');
  const effectiveOwnerUserId = isCurrentOwner ? currentUser.userId : ownerUserId;
  const effectiveOwnerEmail = isCurrentOwner ? currentUser.email : undefined;
  const effectiveOwnerAvatar = isCurrentOwner ? currentUser.avatarUrl : undefined;

  // Ensure owner is included in the display list if missing
  const effectiveMembers = [...members];

  const hasOwnerInList = effectiveMembers.some((m) => m.uid === effectiveOwnerUid || m.role === 'owner');
  if (!hasOwnerInList) {
    effectiveMembers.unshift({
      uid: effectiveOwnerUid,
      name: effectiveOwnerName,
      userId: effectiveOwnerUserId,
      email: effectiveOwnerEmail,
      avatarUrl: effectiveOwnerAvatar,
      role: 'owner',
    });
  }

  // Deduplicate by UID
  const uniqueMembersMap = new Map<string, GroupMember>();
  effectiveMembers.forEach((m) => {
    if (!uniqueMembersMap.has(m.uid)) {
      uniqueMembersMap.set(m.uid, m);
    }
  });
  const memberList = Array.from(uniqueMembersMap.values());

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 border-4 border-slate-200 shadow-2xl relative animate-in zoom-in-95 duration-200 flex flex-col max-h-[85vh]">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4">
          <div className="w-12 h-12 rounded-2xl bg-sky-100 text-sky-600 flex items-center justify-center font-black shadow-xs shrink-0">
            <Users className="w-6 h-6" />
          </div>
          <div className="min-w-0 pr-6">
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-black uppercase tracking-wider text-sky-600 bg-sky-50 border border-sky-200 px-2 py-0.5 rounded-lg">
                Group Study Members
              </span>
            </div>
            <h2 className="text-lg font-black text-slate-800 truncate">{itemTitle}</h2>
            <p className="text-xs text-slate-500 font-medium">
              {memberList.length} {memberList.length === 1 ? 'person' : 'people'} joined in this {itemType}
            </p>
          </div>
        </div>

        {/* Members List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-1 py-1">
          {memberList.map((m) => {
            const isOwner = m.role === 'owner' || m.uid === ownerUid;
            const isMe = m.uid === currentUser.id;

            return (
              <div
                key={m.uid}
                className={`p-3 rounded-2xl border-2 flex items-center justify-between gap-3 transition-all ${
                  isOwner
                    ? 'bg-amber-50/50 border-amber-200'
                    : 'bg-slate-50/80 border-slate-200'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={
                      m.avatarUrl ||
                      (isMe ? currentUser.avatarUrl : 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=120&q=80')
                    }
                    alt={m.name}
                    className="w-10 h-10 rounded-full border-2 border-slate-200 object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="font-black text-xs text-slate-800 truncate">
                        {m.name}
                      </span>
                      {isMe && (
                        <span className="px-1.5 py-0.2 bg-emerald-100 text-emerald-800 text-[9px] font-extrabold rounded-md shrink-0">
                          You
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono truncate">
                      {m.userId ? `@${m.userId}` : m.email || 'Member'}
                    </div>
                  </div>
                </div>

                <div className="shrink-0">
                  {isOwner ? (
                    <span className="px-2.5 py-1 bg-amber-400 text-amber-950 text-[10px] font-black uppercase rounded-xl flex items-center gap-1 shadow-2xs">
                      <Crown className="w-3.5 h-3.5 fill-amber-950" />
                      Owner
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 bg-slate-200 text-slate-700 text-[10px] font-extrabold uppercase rounded-xl flex items-center gap-1">
                      <Shield className="w-3 h-3 text-slate-500" />
                      Member
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Modal Footer Info */}
        <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-[11px] font-semibold text-slate-400">
          <span className="flex items-center gap-1">
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            Shared learning active
          </span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-xl transition-colors cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
};
