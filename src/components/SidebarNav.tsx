import React from 'react';
import { Compass, BookOpen, BarChart3, User, Sparkles, UserPlus, Users } from 'lucide-react';

export type NavTab = 'path' | 'guides' | 'groups' | 'friends' | 'progress' | 'profile';

interface SidebarNavProps {
  activeTab: NavTab;
  onTabChange: (tab: NavTab) => void;
  onCreateGuideClick: () => void;
}

export const SidebarNav: React.FC<SidebarNavProps> = ({
  activeTab,
  onTabChange,
  onCreateGuideClick,
}) => {
  const navItems = [
    { id: 'path', label: 'LEARN PATH', icon: Compass },
    { id: 'guides', label: 'STUDY GUIDES', icon: BookOpen },
    { id: 'groups', label: 'STUDY GROUPS', icon: Users },
    { id: 'friends', label: 'FRIENDS', icon: UserPlus },
    { id: 'progress', label: 'PROGRESS', icon: BarChart3 },
    { id: 'profile', label: 'PROFILE', icon: User },
  ];

  return (
    <>
      {/* Desktop Left Sidebar */}
      <aside className="hidden md:flex flex-col w-64 border-r-2 border-slate-200 bg-white p-4 justify-between h-screen sticky top-0">
        <div className="space-y-6">
          {/* Logo / Mascot Title */}
          <div className="flex items-center gap-3 px-3 py-2">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500 border-b-4 border-emerald-700 flex items-center justify-center text-white font-black text-xl shadow-md transform hover:rotate-6 transition-transform">
              🎓
            </div>
            <div>
              <h1 className="text-2xl font-black tracking-tight text-emerald-600 font-sans">
                StudyPath
              </h1>
              <span className="text-[10px] font-black uppercase text-emerald-500 tracking-wider">
                Adaptive AI Learning
              </span>
            </div>
          </div>

          {/* Quick Create Button */}
          <button
            onClick={onCreateGuideClick}
            className="w-full py-3 px-4 bg-emerald-500 hover:bg-emerald-400 text-white font-extrabold rounded-2xl border-b-4 border-emerald-700 active:border-b-0 active:translate-y-1 transition-all flex items-center justify-center gap-2 cursor-pointer shadow-md text-sm uppercase tracking-wider"
          >
            <Sparkles className="w-5 h-5 fill-white" />
            + New Study Guide
          </button>

          {/* Navigation Items */}
          <nav className="space-y-2">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;

              return (
                <button
                  key={item.id}
                  onClick={() => onTabChange(item.id as NavTab)}
                  className={`w-full flex items-center gap-4 px-4 py-3 rounded-2xl font-black text-sm uppercase tracking-wider transition-all cursor-pointer border-2 ${
                    isActive
                      ? 'bg-sky-50 text-sky-600 border-sky-400 shadow-xs'
                      : 'text-slate-500 border-transparent hover:bg-slate-100 hover:text-slate-800'
                  }`}
                >
                  <Icon className={`w-6 h-6 ${isActive ? 'text-sky-500' : 'text-slate-400'}`} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Footer info badge */}
        <div className="p-3 bg-slate-50 rounded-2xl border-2 border-slate-200 text-center">
          <p className="text-xs font-bold text-slate-500">Duolingo-Style Learning</p>
          <p className="text-[11px] font-medium text-slate-400 mt-0.5">
            Powered by Gemini AI
          </p>
        </div>
      </aside>

      {/* Mobile Bottom Navigation */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t-2 border-slate-200 px-2 py-1.5 flex justify-around items-center z-40 shadow-lg">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;

          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id as NavTab)}
              className={`flex flex-col items-center py-1 px-3 rounded-xl transition-colors cursor-pointer ${
                isActive ? 'text-sky-500 font-extrabold' : 'text-slate-400 font-semibold'
              }`}
            >
              <Icon className={`w-6 h-6 ${isActive ? 'text-sky-500' : 'text-slate-400'}`} />
              <span className="text-[10px] mt-0.5 uppercase tracking-wide">
                {item.label.split(' ')[0]}
              </span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
