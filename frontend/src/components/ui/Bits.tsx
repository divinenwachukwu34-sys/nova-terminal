import React from 'react';
import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn, formatPercent, formatPrice } from '../../lib/utils';
import type { DataSource, MarketStatus } from '../../types';

export function Badge({
  children,
  tone = 'neutral',
  className,
  dot,
}: {
  children: React.ReactNode;
  tone?: 'neutral' | 'accent' | 'success' | 'danger' | 'warning' | 'cyan';
  className?: string;
  dot?: boolean;
}) {
  const tones: Record<string, string> = {
    neutral: 'border-nova-line bg-white/[0.03] text-nova-muted',
    accent: 'border-nova-violet/30 bg-nova-violet/10 text-[#c4b5fd]',
    success: 'border-nova-green/25 bg-nova-green/10 text-nova-green',
    danger: 'border-nova-red/25 bg-nova-red/10 text-nova-red',
    warning: 'border-amber-500/25 bg-amber-500/10 text-amber-400',
    cyan: 'border-nova-cyan/25 bg-nova-cyan/10 text-nova-cyan',
  };
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide',
        tones[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

export function StatusDot({ status }: { status: MarketStatus | DataSource }) {
  const live = status === 'LIVE' || status === 'live';
  const sim = status === 'SIMULATED' || status === 'simulated';
  const delayed = status === 'DELAYED' || status === 'delayed';
  return (
    <span
      className={cn(
        'inline-block h-1.5 w-1.5 rounded-full',
        live && 'bg-nova-green shadow-[0_0_8px_rgba(34,197,94,0.8)]',
        delayed && 'bg-nova-cyan',
        sim && 'bg-amber-400',
        !live && !sim && !delayed && 'bg-nova-muted',
      )}
    />
  );
}

export function SourceBadge({
  source,
  status,
  compact,
}: {
  source: DataSource;
  status?: MarketStatus;
  compact?: boolean;
}) {
  const label =
    status === 'MARKET CLOSED'
      ? 'MARKET CLOSED'
      : status === 'SIMULATED' || source === 'simulated'
        ? 'SIMULATED'
        : source === 'live'
          ? 'LIVE'
          : 'DELAYED';
  const tone =
    label === 'LIVE'
      ? 'success'
      : label === 'DELAYED'
        ? 'cyan'
        : label === 'SIMULATED'
          ? 'warning'
          : 'neutral';
  return (
    <Badge tone={tone} className={compact ? 'px-1 py-0.5' : undefined}>
      <StatusDot status={source === 'simulated' ? 'SIMULATED' : (status ?? source)} />
      {label}
    </Badge>
  );
}

export function ChangePill({
  value,
  showIcon = true,
  className,
  digits = 2,
}: {
  value: number | null | undefined;
  showIcon?: boolean;
  className?: string;
  digits?: number;
}) {
  if (value === null || value === undefined) {
    return <span className={cn('text-nova-muted', className)}>—</span>;
  }
  const up = value > 0;
  const down = value < 0;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-0.5 font-medium',
        up ? 'text-up' : down ? 'text-down' : 'text-nova-muted',
        className,
      )}
    >
      {showIcon &&
        (up ? <ArrowUpRight size={12} /> : down ? <ArrowDownRight size={12} /> : <Minus size={12} />)}
      {formatPercent(value, digits)}
    </span>
  );
}

export function Price({
  value,
  precision,
  className,
}: {
  value: number | null | undefined;
  precision?: number;
  className?: string;
}) {
  return <span className={cn('num', className)}>{formatPrice(value, precision)}</span>;
}

export function Stat({
  label,
  value,
  sub,
  tone,
  icon,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  tone?: 'up' | 'down' | 'neutral';
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('stat-tile', className)}>
      <div className="mb-2 flex items-center justify-between">
        <span className="label">{label}</span>
        {icon && <span className="text-nova-muted">{icon}</span>}
      </div>
      <div
        className={cn(
          'num text-[19px] font-semibold leading-none tracking-tight',
          tone === 'up' && 'text-up',
          tone === 'down' && 'text-down',
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-2 text-[11px] text-nova-muted">{sub}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex items-end justify-between gap-4', className)}>
      <div>
        <h2 className="text-[15px] font-semibold tracking-tight text-nova-text">{title}</h2>
        {description && <p className="mt-1 text-xs text-nova-muted">{description}</p>}
      </div>
      {action}
    </div>
  );
}

export function Segmented<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  className,
}: {
  options: { value: T; label: React.ReactNode; icon?: React.ReactNode }[];
  value: T;
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  className?: string;
}) {
  return (
    <div
      className={cn(
        'inline-flex items-center gap-0.5 rounded-lg border border-nova-line bg-[#0f1219] p-0.5',
        className,
      )}
    >
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          onClick={() => onChange(option.value)}
          className={cn(
            'inline-flex items-center justify-center gap-1.5 rounded-md font-medium transition-all',
            size === 'sm' ? 'h-6 px-2 text-[10.5px]' : 'h-7 px-2.5 text-[11.5px]',
            value === option.value
              ? 'bg-nova-panel text-nova-text shadow-[0_1px_0_rgba(255,255,255,0.04)_inset]'
              : 'text-nova-muted hover:text-nova-text',
          )}
        >
          {option.icon}
          {option.label}
        </button>
      ))}
    </div>
  );
}

export function Avatar({ name, size = 32 }: { name: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .map((part) => part[0])
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full border border-white/10 bg-gradient-to-br from-[var(--nova-accent)]/70 to-cyan-500/40 font-semibold text-white"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {initials || 'N'}
    </span>
  );
}
