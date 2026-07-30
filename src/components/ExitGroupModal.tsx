import React, { useState } from 'react';
import { LogOut, AlertTriangle, X, Check, BookOpen, Folder as FolderIcon } from 'lucide-react';

interface ExitGroupModalProps {
  itemTitle: string;
  itemType: 'folder' | 'guide';
  onConfirmExit: () => void;
  onClose: () => void;
}

export const ExitGroupModal: React.FC<ExitGroupModalProps> = ({
  itemTitle,
  itemType,
  onConfirmExit,
  onClose,
}) => {
  const [typedInput, setTypedInput] = useState('');

  // Clean strings for comparison (case-insensitive & trimmed)
  const isMatch = typedInput.trim().toLowerCase() === itemTitle.trim().toLowerCase();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isMatch) {
      onConfirmExit();
    }
  };

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs z-50 flex items-center justify-center p-4">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 border-4 border-rose-200 shadow-2xl relative animate-in zoom-in-95 duration-200 space-y-4">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-2xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-600 flex items-center justify-center font-black shadow-xs shrink-0">
            <LogOut className="w-6 h-6" />
          </div>
          <div>
            <span className="text-[10px] font-black uppercase tracking-wider text-rose-600 bg-rose-50 border border-rose-200 px-2 py-0.5 rounded-lg">
              Exit Confirmation
            </span>
            <h2 className="text-xl font-black text-slate-800">
              Exit Group {itemType === 'folder' ? 'Folder' : 'Study Path'}?
            </h2>
          </div>
        </div>

        {/* Warning Banner */}
        <div className="bg-rose-50 border-2 border-rose-200 p-3.5 rounded-2xl flex items-start gap-3 text-rose-900 text-xs font-medium">
          <AlertTriangle className="w-5 h-5 text-rose-500 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Exiting will remove this group {itemType} from your library. You will lose access to updates unless the owner re-invites you.
          </p>
        </div>

        {/* Typing Instructions */}
        <form onSubmit={handleSubmit} className="space-y-3 pt-1">
          <div>
            <label className="block text-xs font-black uppercase text-slate-600 mb-1.5">
              To confirm, type <span className="font-mono text-rose-600 bg-rose-50 px-2 py-0.5 rounded-md border border-rose-200 select-all font-bold">{itemTitle}</span> below:
            </label>
            <input
              type="text"
              value={typedInput}
              onChange={(e) => setTypedInput(e.target.value)}
              placeholder={`Type "${itemTitle}" to exit`}
              className="w-full px-4 py-2.5 border-2 border-slate-300 rounded-2xl font-bold text-slate-800 focus:outline-none focus:border-rose-500 text-sm bg-white"
              autoFocus
            />
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-3 bg-slate-100 hover:bg-slate-200 text-slate-700 font-extrabold rounded-2xl text-xs transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isMatch}
              className={`flex-1 py-3 font-black text-xs text-white rounded-2xl border-b-4 transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-md ${
                isMatch
                  ? 'bg-rose-500 hover:bg-rose-400 border-rose-700 active:border-b-0 active:translate-y-0.5'
                  : 'bg-slate-300 border-slate-400 cursor-not-allowed opacity-60'
              }`}
            >
              <LogOut className="w-4 h-4" />
              <span>Confirm Exit</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
