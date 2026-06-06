import React from 'react';

interface TabItem {
  key: string;
  label: string;
  icon?: React.ReactNode;
}

interface TabsProps {
  tabs: TabItem[];
  activeKey: string;
  onChange: (key: string) => void;
  orientation?: 'horizontal' | 'vertical';
  className?: string;
}

export const Tabs: React.FC<TabsProps> = ({ tabs, activeKey, onChange, orientation = 'horizontal', className = '' }) => {
  const isVertical = orientation === 'vertical';
  return (
    <div className={`${isVertical ? 'flex flex-col gap-0.5' : 'flex items-center gap-0 border-b border-slate-200'} ${className}`}>
      {tabs.map((tab) => {
        const active = activeKey === tab.key;
        if (isVertical) {
          return (
            <button
              key={tab.key}
              onClick={() => onChange(tab.key)}
              className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 cursor-pointer text-left ${
                active
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-slate-500 hover:bg-slate-50 hover:text-slate-700'
              }`}
            >
              {tab.icon && <span className={active ? 'text-primary-500' : 'text-slate-400'}>{tab.icon}</span>}
              {tab.label}
            </button>
          );
        }
        return (
          <button
            key={tab.key}
            onClick={() => onChange(tab.key)}
            className={`relative px-4 py-3 text-sm font-medium transition-colors duration-150 cursor-pointer border-b-2 -mb-px ${
              active
                ? 'text-primary-600 border-primary-600'
                : 'text-slate-500 border-transparent hover:text-slate-700'
            }`}
          >
            <span className="flex items-center gap-1.5">
              {tab.icon && <span className={active ? 'text-primary-500' : 'text-slate-400'}>{tab.icon}</span>}
              {tab.label}
            </span>
          </button>
        );
      })}
    </div>
  );
};
