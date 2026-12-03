import React from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from '../../lib/utils';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'up' | 'down';
type Size = 'xs' | 'sm' | 'md' | 'lg';

const SIZES: Record<Size, string> = {
  xs: 'h-7 px-2.5 text-[11px] gap-1.5 rounded-md',
  sm: 'h-8 px-3 text-xs gap-1.5 rounded-lg',
  md: 'h-9 px-4 text-sm gap-2 rounded-lg',
  lg: 'h-11 px-5 text-sm gap-2 rounded-xl',
};

const VARIANTS: Record<Variant, string> = {
  primary: 'btn-primary',
  secondary: 'btn-secondary',
  ghost: 'btn-ghost',
  danger: 'btn-danger',
  up: 'text-white border border-white/10',
  down: 'text-white border border-white/10',
};

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  loading?: boolean;
  icon?: React.ReactNode;
  full?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant = 'secondary', size = 'md', loading, icon, children, full, disabled, ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      disabled={disabled || loading}
      className={cn('btn', SIZES[size], VARIANTS[variant], full && 'w-full', className)}
      style={
        variant === 'up'
          ? { backgroundColor: 'var(--nova-up)' }
          : variant === 'down'
            ? { backgroundColor: 'var(--nova-down)' }
            : undefined
      }
      {...rest}
    >
      {loading ? <Loader2 size={size === 'xs' ? 12 : 14} className="animate-spin" /> : icon}
      {children}
    </button>
  );
});

export interface IconButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  size?: 'sm' | 'md';
  label: string;
}

export const IconButton = React.forwardRef<HTMLButtonElement, IconButtonProps>(
  function IconButton({ className, active, size = 'md', label, children, ...rest }, ref) {
    return (
      <button
        ref={ref}
        title={label}
        aria-label={label}
        className={cn(
          'inline-flex items-center justify-center rounded-lg border border-transparent text-nova-muted transition-colors hover:bg-white/[0.05] hover:text-nova-text',
          size === 'sm' ? 'h-7 w-7' : 'h-8 w-8',
          active && 'border-nova-line bg-white/[0.06] text-nova-text',
          className,
        )}
        {...rest}
      >
        {children}
      </button>
    );
  },
);

export function Spinner({ size = 18, className }: { size?: number; className?: string }) {
  return <Loader2 size={size} className={cn('animate-spin text-nova-muted', className)} />;
}
