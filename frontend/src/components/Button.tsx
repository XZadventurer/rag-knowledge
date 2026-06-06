import React from 'react';
import { Loader2 } from 'lucide-react';

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'sm' | 'md' | 'lg';
  loading?: boolean;
  icon?: React.ReactNode;
}

const variantStyles = {
  primary: 'bg-primary-600 text-white border-primary-600 hover:bg-primary-700 hover:border-primary-700 shadow-sm',
  secondary: 'bg-white text-slate-700 border-slate-200 hover:border-primary-300 hover:text-primary-600 shadow-sm',
  ghost: 'bg-transparent text-slate-600 border-transparent hover:bg-slate-100 hover:text-slate-800',
  danger: 'bg-danger-500 text-white border-danger-500 hover:bg-danger-600 hover:border-danger-600 shadow-sm',
};

const sizeStyles = {
  sm: 'px-3 py-1.5 text-xs gap-1.5',
  md: 'px-4 py-2 text-sm gap-2',
  lg: 'px-5 py-2.5 text-base gap-2.5',
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ variant = 'secondary', size = 'md', loading = false, icon, children, className = '', disabled, ...props }, ref) => {
    const base = 'inline-flex items-center justify-center rounded-lg border font-medium transition-all duration-150 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100 active:scale-[0.98]';
    const classes = `${base} ${variantStyles[variant]} ${sizeStyles[size]} ${className}`;
    return (
      <button ref={ref} className={classes} disabled={disabled || loading} {...props}>
        {loading ? <Loader2 size={size === 'sm' ? 14 : size === 'lg' ? 18 : 16} className="animate-spin-slow" /> : icon}
        {children}
      </button>
    );
  }
);
Button.displayName = 'Button';
