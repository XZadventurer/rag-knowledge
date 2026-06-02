import React from 'react';

interface CardProps {
  children: React.ReactNode;
  className?: string;
  hover?: boolean;
  padding?: 'none' | 'sm' | 'md' | 'lg';
  onClick?: () => void;
}

const paddingStyles = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export const Card: React.FC<CardProps> = ({ children, className = '', hover = true, padding = 'md', onClick }) => {
  const base = 'bg-white rounded-xl border border-slate-200/80 shadow-sm transition-all duration-200';
  const hoverEffect = hover ? 'hover:shadow-md hover:border-slate-300 hover:-translate-y-0.5' : '';
  const cursor = onClick ? 'cursor-pointer' : '';
  return (
    <div className={`${base} ${hoverEffect} ${cursor} ${paddingStyles[padding]} ${className}`} onClick={onClick}>
      {children}
    </div>
  );
};
