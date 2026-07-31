import React, { useState } from 'react';
import { Folder, StudyGuide } from '../types';
import { X, Check, Folder as FolderIcon, BookOpen, Link, Sparkles } from 'lucide-react';

interface LinkMaterialsModalProps {
  isOpen: boolean;
  onClose: () => void;
  groupName: string;
  availableFolders: Folder[];
  availableGuides: StudyGuide[];
  alreadyLinkedFolderIds: string[];
  alreadyLinkedGuideIds: string[];
  onLinkMaterials: (selectedFolderIds: string[], selectedGuideIds: string[]) => void;
}

export const LinkMaterialsModal: React.FC<LinkMaterialsModalProps> = ({
  isOpen,
  onClose,
  groupName,
  availableFolders,
  availableGuides,
  alreadyLinkedFolderIds,
  alreadyLinkedGuideIds,
  onLinkMaterials,
}) => {
  const [selectedFolderIds, setSelectedFolderIds] = useState<string[]>(alreadyLinkedFolderIds);
  const [selectedGuideIds, setSelectedGuideIds] = useState<string[]>(alreadyLinkedGuideIds);

  if (!isOpen) return null;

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
    onLinkMaterials(selectedFolderIds, selectedGuideIds);
    onClose();
  };

  const unlinkedFolders = availableFolders.filter((f) => !f.groupId || alreadyLinkedFolderIds.includes(f.id));
  const unlinkedGuides = availableGuides.filter((g) => !g.groupId || alreadyLinkedGuideIds.includes(g.id));

  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 animate-fade-in">
      <div className="bg-white rounded-3xl border-4 border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="bg-emerald-500 text-white p-5 border-b-4 border-emerald-700 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-400 rounded-xl border-2 border-emerald-200 flex items-center justify-center text-white font-black shadow-inner">
              <Link className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-black uppercase tracking-tight">Link Study Materials</h2>
              <p className="text-xs font-bold text-emerald-100">
                Group: {groupName}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg flex items-center justify-center font-bold border-b-2 border-emerald-800 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-5 flex-1">
          <p className="text-xs font-semibold text-slate-600">
            Selected folders and study paths will be automatically shared with all members in this study group and will be accessible strictly within this group’s interface.
          </p>

          {unlinkedFolders.length === 0 && unlinkedGuides.length === 0 ? (
            <div className="p-4 bg-slate-50 rounded-2xl border-2 border-slate-200 text-center text-slate-500 font-bold text-xs">
              No additional materials available to link.
            </div>
          ) : (
            <div className="space-y-3">
              {/* Folders */}
              {unlinkedFolders.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                    Folders ({unlinkedFolders.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {unlinkedFolders.map((folder) => {
                      const isSelected = selectedFolderIds.includes(folder.id);
                      return (
                        <div
                          key={folder.id}
                          onClick={() => handleToggleFolder(folder.id)}
                          className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-amber-50 border-amber-400 shadow-xs'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <FolderIcon className="w-5 h-5 text-amber-500 fill-amber-100" />
                            <span className="text-xs font-extrabold text-slate-800">{folder.name}</span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-amber-500 border-amber-600 text-white' : 'border-slate-300 bg-slate-50'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Guides */}
              {unlinkedGuides.length > 0 && (
                <div>
                  <h4 className="text-[11px] font-black uppercase tracking-wider text-slate-400 mb-2">
                    Study Paths ({unlinkedGuides.length})
                  </h4>
                  <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                    {unlinkedGuides.map((guide) => {
                      const isSelected = selectedGuideIds.includes(guide.id);
                      return (
                        <div
                          key={guide.id}
                          onClick={() => handleToggleGuide(guide.id)}
                          className={`flex items-center justify-between p-3 rounded-2xl border-2 cursor-pointer transition-all ${
                            isSelected
                              ? 'bg-emerald-50 border-emerald-400 shadow-xs'
                              : 'bg-white border-slate-200 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center gap-3">
                            <BookOpen className="w-5 h-5 text-emerald-500" />
                            <span className="text-xs font-extrabold text-slate-800 line-clamp-1">{guide.title}</span>
                          </div>
                          <div
                            className={`w-5 h-5 rounded-lg border-2 flex items-center justify-center transition-colors ${
                              isSelected ? 'bg-emerald-500 border-emerald-600 text-white' : 'border-slate-300 bg-slate-50'
                            }`}
                          >
                            {isSelected && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-white font-black rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer uppercase tracking-wider text-xs shadow-md"
            >
              <Sparkles className="w-4 h-4 fill-white" />
              Save Linked Materials
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
