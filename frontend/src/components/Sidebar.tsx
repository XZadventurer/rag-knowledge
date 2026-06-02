import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Database, Search, Settings, FileText } from 'lucide-react';

interface NavItem {
  key: string;
  label: string;
  icon: React.ReactNode;
  path: string;
}

const navItems: NavItem[] = [
  { key: 'knowledge', label: '知识库', icon: <Database size={18} />, path: '/knowledge' },
  { key: 'search', label: '知识检索', icon: <Search size={18} />, path: '/search' },
  { key: 'settings', label: '设置', icon: <Settings size={18} />, path: '/settings' },
];

export const Sidebar: React.FC = () => {
  const location = useLocation();
  const navigate = useNavigate();

  const isActive = (path: string) => {
    if (path === '/knowledge') return location.pathname.startsWith('/knowledge');
    return location.pathname === path || location.pathname.startsWith(path + '/');
  };

  return (
    <aside className="w-60 h-screen bg-white border-r border-slate-200 flex flex-col flex-shrink-0 sticky top-0">
      {/* Logo */}
      <div className="flex items-center gap-2.5 px-5 py-4 border-b border-slate-100">
        <div className="w-8 h-8 rounded-lg bg-primary-600 flex items-center justify-center">
          <FileText size={18} className="text-white" />
        </div>
        <div>
          <div className="text-sm font-bold text-slate-800 leading-tight">RAG 知识库</div>
          <div className="text-[11px] text-slate-400 leading-tight">管理系统</div>
        </div>
      </div>

      {/* Nav */}
      <nav className="flex-1 p-3 space-y-0.5">
        {navItems.map((item) => {
          const active = isActive(item.path);
          return (
            <button
              key={item.key}
              onClick={() => navigate(item.path)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-150 cursor-pointer ${
                active
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              <span className={active ? 'text-primary-500' : 'text-slate-400'}>{item.icon}</span>
              {item.label}
            </button>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="px-5 py-3 border-t border-slate-100">
        <p className="text-[11px] text-slate-400">RAG Knowledge Base</p>
      </div>
    </aside>
  );
};
