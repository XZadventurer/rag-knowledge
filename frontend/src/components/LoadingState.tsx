import React from 'react';
import { Loader2 } from 'lucide-react';

interface LoadingStateProps {
  text?: string;
  size?: 'sm' | 'md' | 'lg';
}

const sizeMap = {
  sm: { icon: 20, text: 'text-xs' },
  md: { icon: 28, text: 'text-sm' },
  lg: { icon: 36, text: 'text-base' },
};

export const LoadingState: React.FC<LoadingStateProps> = ({ text = '加载中...', size = 'md' }) => {
  const s = sizeMap[size];
  return (
    <div className="flex flex-col items-center justify-center py-20 px-6 text-center animate-fade-in">
      <Loader2 size={s.icon} className="text-primary-500 animate-spin-slow mb-3" />
      <p className={`${s.text} text-slate-500`}>{text}</p>
    </div>
  );
};
